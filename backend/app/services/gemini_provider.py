"""Backend Gemini transport for explicitly approved synthetic graph requests."""
import asyncio
import json
import os
import re
from uuid import uuid4

import httpx

from backend.app.exceptions.handlers import ApiError

DEFAULT_MODEL = "gemini-3.8-flash"


def selected():
    return (os.getenv("KG_GRAPH_AI_PROVIDER", "").strip().lower() or "gemini") == "gemini"


SAFE_WORDS = frozenset("""
a an the of to from on in into for by with without between via as at is are was were
how what which who do does did can could would should i we you me my our please there
show list find get give return retrieve tell explain describe summarize count many number total
entity entities node nodes relationship relationships edge edges type types graph schema available
connected connect connects connection connections related link links linking linked source target
shortest path paths hop hops multi filter where whose having contains containing includes named
name equals matching match exactly multiple more than less each per all any overview insights
distinct unique group grouped grouping sum average mean minimum maximum smallest largest
highest lowest top bottom rank ranked ranking sort sorted ascending descending richest biggest most least
have has belong belongs own owns held hold across through among using value values greater exceeds
data review validate validation check keys import build stage results next steps
""".split())
TOKEN = re.compile(r'"[^"\r\n]+"|[A-Za-z][A-Za-z0-9_]*|[0-9]+|[?.!,]|\s+|.', re.S)
SENSITIVE_NAME = re.compile(r"password|secret|token|credential|email|phone|address|ssn|birth|api.?key|account.?number", re.I)


def privacy_error():
    return ApiError(422, "gemini_question_local",
                    "Some question details must stay local. Try naming a graph type and asking to list or count it.")


def safe_question(question, substitutions=None):
    """Render fixed vocabulary and opaque aliases, never arbitrary user text."""
    substitutions = substitutions or {}
    tokens = [token for token in TOKEN.findall(question) if not token.isspace() and token not in "?.!,"]
    words = []
    max_words = max((len(name.split()) for name in substitutions if not name.startswith('"')), default=1)
    index = 0
    while index < len(tokens):
        width = min(max_words, len(tokens) - index)
        while width > 1 and " ".join(tokens[index:index + width]).casefold() not in substitutions:
            width -= 1
        word = " ".join(tokens[index:index + width]).casefold()
        index += width
        if word in substitutions:
            words.append(substitutions[word])
        elif word in SAFE_WORDS:
            words.append(word)
        elif re.fullmatch(r"[1-9]|[1-3][0-9]|40", word) and words and words[-1] in {"top", "bottom"}:
            words.append(word)
        else:
            raise privacy_error()
    return " ".join(words)


class GraphProjection:
    """Reversible aliases scoped to one authorized schema and one request."""

    def __init__(self, schema, question, binding=None):
        # Keep generated aliases from matching the outbound numeric identifier check.
        self.prefix = uuid4().hex[:16].translate(str.maketrans("0123456789", "ghijklmnop"))
        self.reverse = {}
        substitutions = {}
        ambiguous = set()

        def alias(kind, name):
            key = f"{kind}_{self.prefix}_{len(self.reverse)}"
            self.reverse[key] = (kind, name)
            phrase = " ".join(re.split(r"_+|(?<=[a-z0-9])(?=[A-Z])", name)).casefold()
            singulars = {name.casefold(), phrase}
            terms = singulars | {term + "s" for term in singulars}
            if kind == "label":
                terms |= {term[:-1] + "ies" for term in singulars if term.endswith("y")}
            for term in terms:
                previous = substitutions.get(term)
                if previous is not None and self.reverse[previous][1] != name:
                    ambiguous.add(term)
                elif previous is None or kind == "label":
                    substitutions[term] = key
            return key

        labels = {name: alias("label", name) for name in schema["labels"]}
        relationships = {kind: alias("relationship", kind) for kind in sorted({kind for _, kind, _ in schema["relationships"]})}
        properties = {name: alias("property", name) for name in sorted({
            name for fields in schema["labels"].values() for name in fields if not SENSITIVE_NAME.search(name)
        })}
        self.schema = {
            "labels": {key: [properties[p] for p in schema["labels"][name] if p in properties]
                       for name, key in labels.items()},
            "relationships": [(labels[left], relationships[kind], labels[right])
                              for left, kind, right in schema["relationships"] if left in labels and right in labels],
        }
        for term in ambiguous:
            substitutions.pop(term, None)
        # Possessive count questions can supply an unquoted name. Replace the
        # entire span locally before the strict outbound vocabulary check.
        implicit = re.search(r"\bdoes\s+([^?\r\n\"]{1,150}?)\s+have\s*[?.!]*$", question, re.I)
        if implicit is None:
            implicit = re.search(r"\b(?:equals|named|contains|exceeds|greater than|less than)\s+"
                                 r"(-?\d+(?:\.\d+)?|[^?\r\n\"]{1,150}?)\s*[?.!]*$", question, re.I)
        if implicit and SENSITIVE_NAME.search(implicit[1]):
            raise privacy_error()
        literals = {token for token in TOKEN.findall(question) if token.startswith('"') and len(token) > 2}
        if len(literals) > 1:
            raise privacy_error()
        explicit = next(iter(literals), None)
        self.literal = binding[0] if binding else explicit[1:-1] if explicit else implicit[1].strip() if implicit else None
        self.literal_alias = f"literal_{self.prefix}"
        if binding:
            value, owner_type, field, span = binding
            if explicit and explicit[1:-1].casefold() != value.casefold():
                raise privacy_error()
            if explicit:
                substitutions[explicit.casefold()] = self.literal_alias
            else:
                substitutions[f'"{value.casefold()}"'] = self.literal_alias
                question = question[:span[0]] + f'"{value}"' + question[span[1]:]
        elif explicit:
            substitutions[explicit.casefold()] = self.literal_alias
        elif implicit:
            substitutions['"' + self.literal.casefold() + '"'] = self.literal_alias
            question = question[:implicit.start(1)] + '"' + self.literal + '"' + question[implicit.end(1):]
        self.schema["literal"] = self.literal_alias if self.literal else None
        # A type name at the end of the user-supplied phrase can guide the
        # planner without sending the phrase or looking up any graph values.
        suffix = self.literal.rsplit(maxsplit=1)[-1].casefold() if self.literal else ""
        owner = substitutions.get(suffix)
        self.schema["literal_label"] = owner if owner in labels.values() else None
        self.schema["display_properties"] = {
            labels[label]: [properties[p] for p in fields
                            if p in properties and re.search(r"name|title|label|description", p, re.I)]
            for label, fields in schema["labels"].items()
        }
        if binding:
            self.schema["literal_label"] = labels[owner_type]
            self.bound_property = properties[field]
        else:
            self.bound_property = None
        self.question = safe_question(question, substitutions)
        requested = re.fullmatch(
            rf"(?:how many|count) (\w+) (?:(?:does|do) )?{self.literal_alias} (?:have|has|own|owns|hold|holds)",
            self.question,
        ) or re.fullmatch(
            rf"(?:how many|count) (\w+) (?:are )?(?:for|of|linked to|connected to|belong to|belongs to|held by) {self.literal_alias}",
            self.question,
        )
        self.count_label = (self.identifier("label", requested[1]) if requested and requested[1] in labels.values()
                            else None)
        if self.count_label:
            self.schema["owner_count_routes"] = self.count_routes(requested[1])

    def count_routes(self, target):
        """Suggest the shortest mapped paths from eligible name fields."""
        names = self.schema["display_properties"]
        hint = self.schema["literal_label"]
        owners = [hint] if hint in names and names[hint] else [label for label, fields in names.items()
                                                              if fields and label != target]
        neighbors = {}
        for left, relationship, right in self.schema["relationships"]:
            neighbors.setdefault(left, []).append((relationship, right, "out"))
            neighbors.setdefault(right, []).append((relationship, left, "in"))
        routes = []
        frontier = [(owner, (owner,), []) for owner in owners]
        for _ in range(4):
            next_frontier = []
            for owner, labels, steps in frontier:
                for relationship, label, direction in neighbors.get(labels[-1], ()):
                    if label in labels:
                        continue
                    path = [*steps, {"relationship": relationship, "label": label, "direction": direction}]
                    if label == target:
                        routes.append({"label": owner, "properties": [self.bound_property]
                                       if self.bound_property else names[owner], "steps": path})
                        if len(routes) == 8:
                            return routes
                    elif len(next_frontier) < 1000:
                        next_frontier.append((owner, (*labels, label), path))
            if routes:
                return routes
            frontier = next_frontier
        return routes

    def identifier(self, kind, value):
        entry = self.reverse.get(value) if isinstance(value, str) else None
        if entry is None or entry[0] != kind:
            raise ApiError(422, "gemini_invalid_alias", "Gemini referenced an identifier outside this graph request.")
        return entry[1]

    def decode_literal(self, value):
        if not self.literal or value != self.literal_alias:
            raise ApiError(422, "gemini_invalid_alias", "Gemini referenced an unknown filter value.")
        return self.literal

    def decode(self, plan):
        result = dict(plan)
        for field, kind in (("label", "label"), ("target_label", "label"),
                            ("relationship", "relationship"), ("property", "property")):
            value = plan.get(field)
            if value is None:
                continue
            result[field] = self.identifier(kind, value)
        if plan.get("contains") is not None:
            result["contains"] = self.decode_literal(plan["contains"])
        if analytics := result.get("analytics"):
            for step in analytics["steps"]:
                step["label"] = self.identifier("label", step["label"])
                step["relationship"] = self.identifier("relationship", step["relationship"])
            for field in [analytics, analytics["group_by"], *analytics["filters"]]:
                if field and field["property"] is not None:
                    field["property"] = self.identifier("property", field["property"])
            for item in analytics["filters"]:
                item["literal"] = self.decode_literal(item["literal"])
        return result


def model_name():
    return os.getenv("KG_GRAPH_AI_MODEL", "").strip() or DEFAULT_MODEL


def _timeout_settings():
    try:
        connect, deadline, read, budget = (
            int(os.getenv(f"KG_GEMINI_{name}_SECONDS", default))
            for name, default in (("CONNECT_TIMEOUT", "10"), ("GENERATION_DEADLINE", "60"),
                                  ("READ_TIMEOUT", "75"), ("REQUEST_BUDGET", "90"))
        )
        if not (1 <= connect <= read and 10 <= deadline <= read <= budget <= 90):
            raise ValueError
    except ValueError:
        raise ApiError(503, "gemini_timeout_config_invalid",
                       "Set Gemini timeouts in whole seconds. Use a generation deadline of at least 10 seconds "
                       "and keep connect and generation within read, and read within a budget of at most 90 seconds.") from None
    return connect, deadline, read, budget


async def _request(action, *, generation):
    key = os.getenv("GEMINI_API_KEY", "").strip()
    if os.getenv("KG_GRAPH_AI_ENABLED") != "true" or not key:
        raise ApiError(503, "graph_ai_unconfigured", "Enable graph AI and set GEMINI_API_KEY in the backend environment.")
    try:
        from google import genai
        from google.genai import types
    except ImportError:
        raise ApiError(503, "gemini_sdk_missing", "Install the backend google-genai dependency.") from None

    connect, deadline, read, budget = _timeout_settings()
    if not generation:
        read = budget = min(read, 10)

    async def set_connect_timeout(request):
        # The SDK supplies a scalar timeout per request, which overrides HTTPX client defaults.
        request.extensions["timeout"]["connect"] = min(connect, read)

    async with asyncio.timeout(budget):
        async with httpx.AsyncClient(event_hooks={"request": [set_connect_timeout]}) as transport:
            with genai.Client(api_key=key, vertexai=False, http_options=types.HttpOptions(
                base_url="https://generativelanguage.googleapis.com",
                headers={"X-Server-Timeout": str(deadline)} if generation else None,
                timeout=read * 1000,
                retry_options=types.HttpRetryOptions(attempts=1),
                httpx_async_client=transport,
            )) as client:
                async with client.aio as api:
                    return await action(api)


def _call(action, *, generation=False):
    try:
        return asyncio.run(_request(action, generation=generation))
    except httpx.ConnectTimeout:
        raise ApiError(503, "gemini_connection_timeout", "Connecting to Gemini timed out.") from None
    except (TimeoutError, httpx.TimeoutException):
        raise ApiError(503, "gemini_timeout", "Gemini timed out. Try again shortly.") from None
    except ApiError:
        raise
    except httpx.TransportError:
        raise ApiError(503, "gemini_connection_failed", "The backend could not reach Gemini over HTTPS.") from None
    except Exception as error:
        # SDK errors can include request details. Translate only the numeric status.
        code = getattr(error, "code", None)
        details = getattr(error, "details", None)
        payload = details.get("error", {}) if isinstance(details, dict) else {}
        entries = payload.get("details", ()) if isinstance(payload, dict) else ()
        if code == 400 and isinstance(entries, list) and any(
                isinstance(entry, dict) and entry.get("reason") == "API_KEY_INVALID" for entry in entries):
            code = 401
        status, name, message = {
            400: (503, "gemini_request_rejected", "Gemini rejected the request. Check the API key and model configuration."),
            401: (503, "gemini_auth_rejected", "Gemini rejected the backend credentials."),
            403: (503, "gemini_auth_rejected", "Gemini denied access. Check the key and its project permissions."),
            404: (503, "gemini_model_unavailable", "The Gemini model is unavailable for this API key."),
            408: (503, "gemini_timeout", "Gemini timed out. Try again shortly."),
            429: (503, "gemini_rate_limited", "Gemini quota or rate limit reached. Check usage or retry later."),
            500: (502, "gemini_service_failed", "Gemini did not complete the request. Try again shortly."),
            503: (503, "gemini_unavailable", "Gemini is temporarily unavailable."),
            504: (503, "gemini_timeout", "Gemini timed out. Try again shortly."),
        }.get(code, (502, "gemini_service_failed", "Gemini did not complete the request. Try again shortly."))
        raise ApiError(status, name, message) from None


def check():
    model = model_name()
    details = _call(lambda client: client.models.get(model=model))
    if "generateContent" not in (details.supported_actions or []):
        raise ApiError(503, "gemini_model_unsupported", "Choose a Gemini model that supports text generation.")
    return model


def complete(instruction, payload, *, schema):
    question = payload.get("question") or ""
    if re.search(r'(?i)\b(?:password|secret|api[_ -]?key|bearer)\s*[:=]|[^\s@]+@[^\s@]+\.[^\s@]+|(?:\d[ -]?){7,}', question):
        raise ApiError(422, "gemini_question_sensitive", "Remove credentials or personal identifiers from the question.")
    response = _call(lambda client: client.models.generate_content(
        model=model_name(), contents=json.dumps(payload, ensure_ascii=False),
        config={"system_instruction": instruction, "response_mime_type": "application/json",
                "response_json_schema": schema, "max_output_tokens": 2048},
    ), generation=True)
    blocked = {"SAFETY", "BLOCKLIST", "PROHIBITED_CONTENT", "SPII", "RECITATION", "IMAGE_SAFETY"}
    if (getattr(getattr(response, "prompt_feedback", None), "block_reason", None) not in
            (None, "BLOCKED_REASON_UNSPECIFIED") or
            any(getattr(item, "finish_reason", None) in blocked for item in response.candidates or [])):
        raise ApiError(422, "gemini_safety_blocked", "Gemini blocked this request. Rephrase it without sensitive details.")
    try:
        result = json.loads(response.text or "")
        if not isinstance(result, dict):
            raise ValueError
        return result
    except (ValueError, TypeError):
        raise ApiError(502, "gemini_response_invalid", "Gemini returned an incomplete or invalid JSON response.") from None
