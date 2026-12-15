"""Local, bounded parsers used by the document worker subprocess."""
import io
import json
import os
import re
import sys
from zipfile import ZipFile

MAX_BYTES = int(os.environ.get("KG_DOCUMENT_MAX_MB", "20")) * 1024 * 1024
MAX_TEXT = 300_000
MAX_BLOCKS = 1000
FORMATS = frozenset({"pdf", "docx", "txt", "md", "json"})
SENSITIVE = re.compile(
    r"(?i)\b[\w.+-]+@[\w.-]+\.[a-z]{2,}\b|"
    r"\b(?:password|secret|api[_ -]?key|token)\s*[:=]\s*\S+|\b\d{7,}\b"
)
FACT = re.compile(r"Asset ([A-Za-z][A-Za-z0-9-]{0,31}) belongs to Team ([A-Za-z][A-Za-z0-9-]{0,31})\.?")
IDENTIFIER = re.compile(r"[A-Za-z][A-Za-z0-9-]{0,31}")


class DocumentError(ValueError):
    pass


def parse(data, kind):
    blocks = []
    length = 0

    def add(text, locator, table=False):
        nonlocal length
        if not text.strip():
            return
        length += len(text) + sum(len(value) for value in locator.values() if isinstance(value, str))
        if len(blocks) >= MAX_BLOCKS or length > MAX_TEXT:
            raise DocumentError("content_limit")
        blocks.append({"text": text, "locator": locator, "table": table})

    if len(data) > MAX_BYTES:
        raise DocumentError("file_too_large")
    if kind == "pdf":
        from pypdf import PdfReader
        if not data.startswith(b"%PDF-"):
            raise DocumentError("format_mismatch")
        reader = PdfReader(io.BytesIO(data))
        if reader.is_encrypted:
            raise DocumentError("encrypted_document")
        if len(reader.pages) > 100:
            raise DocumentError("page_limit")
        for i, page in enumerate(reader.pages, 1):
            add(page.extract_text() or "", {"page": i})
        if not blocks:
            raise DocumentError("needs_ocr")
    elif kind == "docx":
        if not data.startswith(b"PK\x03\x04"):
            raise DocumentError("format_mismatch")
        with ZipFile(io.BytesIO(data)) as archive:
            members = archive.infolist()
            if len(members) > 500 or sum(m.file_size for m in members) > 12 * MAX_BYTES:
                raise DocumentError("archive_limit")
            if "word/document.xml" not in archive.namelist():
                raise DocumentError("format_mismatch")
            if any(m.flag_bits & 1 for m in members):
                raise DocumentError("encrypted_document")
        from docx import Document
        from docx.table import Table
        document = Document(io.BytesIO(data))
        section = "Document"
        for i, item in enumerate(document.iter_inner_content(), 1):
            if isinstance(item, Table):
                for row, value in enumerate(item.rows, 1):
                    for column, cell in enumerate(value.cells, 1):
                        add(cell.text, {"block": i, "row": row, "column": column, "section": section}, True)
            else:
                if item.style and item.style.name.startswith("Heading"):
                    section = item.text[:100]
                add(item.text, {"block": i, "section": section})
    else:
        if b"\x00" in data:
            raise DocumentError("format_mismatch")
        text = data.decode("utf-8-sig")
        if kind == "json":
            def invalid_constant(_value):
                raise DocumentError("invalid_json")

            def visit(value, pointer="", depth=0):
                if depth > 20:
                    raise DocumentError("nesting_limit")
                if isinstance(value, dict):
                    if set(value) == {"asset", "team"} and all(isinstance(v, str) for v in value.values()):
                        add(json.dumps(value, ensure_ascii=False), {"pointer": pointer})
                    else:
                        for key, child in value.items():
                            escaped = key.replace("~", "~0").replace("/", "~1")
                            visit(child, f"{pointer}/{escaped}", depth + 1)
                elif isinstance(value, list):
                    for i, child in enumerate(value):
                        visit(child, f"{pointer}/{i}", depth + 1)
                else:
                    add(json.dumps(value, ensure_ascii=False), {"pointer": pointer})
            visit(json.loads(text, parse_constant=invalid_constant))
        else:
            section = "Document"
            for i, line in enumerate(text.splitlines(), 1):
                if kind == "md" and re.match(r"^#{1,6} ", line):
                    section = line.lstrip("# ").strip()[:100]
                add(line, {"line": i, "section": section}, kind == "md" and line.strip().startswith("|"))
    return blocks


def redact(text):
    return SENSITIVE.sub(lambda match: "*" * len(match[0]), text)


def extract(blocks):
    """Recognize the pilot grammar. Evidence offsets refer to immutable parsed blocks."""
    claims = []
    for index, block in enumerate(blocks):
        text = block["text"]
        for match in re.finditer(r"[^\r\n]+", text):
            line = match[0].strip()
            start = match.start() + len(match[0]) - len(match[0].lstrip())
            if redact(line) != line:
                continue
            fact = FACT.fullmatch(line)
            if fact:
                asset, team = fact.groups()
            elif "pointer" in block["locator"] and line.startswith("{"):
                row = json.loads(line)
                asset, team = row["asset"], row["team"]
                if not (IDENTIFIER.fullmatch(asset) and IDENTIFIER.fullmatch(team)):
                    continue
            else:
                continue
            claims.append({"asset": asset, "team": team, "block": index, "start": start, "end": start + len(line),
                           "confidence": 1.0, "negated": False, "uncertain": False})
    return claims


if __name__ == "__main__":
    try:
        if sys.platform.startswith("linux"):
            import resource
            memory = 512 * 1024 * 1024
            resource.setrlimit(resource.RLIMIT_AS, (memory, memory))
        blocks = parse(sys.stdin.buffer.read(MAX_BYTES + 1), sys.argv[1])
        print(json.dumps({"blocks": blocks, "claims": extract(blocks)}, ensure_ascii=True))
    except DocumentError as error:
        print(json.dumps({"error": str(error)}))
    except ImportError:
        print('{"error":"parser_unavailable"}')
    except Exception:
        print('{"error":"invalid_document"}')
