"""OpenAI-compatible transport for an explicitly approved synthetic workspace."""
import json
import os
import ssl
from http.client import HTTPException
from time import sleep
from urllib.error import HTTPError, URLError
from urllib.parse import urlsplit
from urllib.request import HTTPSHandler, ProxyHandler, Request, build_opener
from uuid import UUID

from backend.app.exceptions.handlers import ApiError
from backend.app.services.ollama_provider import NoRedirect

TRANSIENT = {408, 429, 500, 502, 503, 504}
MAX_RESPONSE = 262144


def settings():
    if os.getenv("KG_GRAPH_AI_ENTERPRISE_VERIFIED") != "true":
        raise ApiError(503, "enterprise_not_verified", "Enterprise inference requires successful compatibility verification.")
    try:
        workspace = UUID(os.getenv("KG_GRAPH_AI_SYNTHETIC_WORKSPACE_ID", ""))
    except ValueError:
        raise ApiError(503, "enterprise_workspace_required", "Configure an approved synthetic workspace for enterprise inference.") from None
    key = os.getenv("KG_GRAPH_AI_API_KEY", "").strip()
    base = os.getenv("KG_GRAPH_AI_BASE_URL", "").strip().rstrip("/")
    try:
        url = urlsplit(base)
        url.port
        timeout = float(os.getenv("KG_GRAPH_AI_TIMEOUT_SECONDS", "12"))
        retries = int(os.getenv("KG_GRAPH_AI_RETRIES", "1"))
        if (url.scheme != "https" or not url.hostname or url.username or url.password
                or url.query or url.fragment or not url.path.endswith("/v1")
                or any(char.isspace() for char in base)
                or not 1 <= timeout <= 25 or not 0 <= retries <= 2):
            raise ValueError
    except ValueError:
        raise ApiError(503, "enterprise_config_invalid", "Configure an HTTPS /v1 endpoint, a 1–25 second timeout, and 0–2 retries.") from None
    if not key or any(char.isspace() for char in key) or not key.isascii():
        raise ApiError(503, "enterprise_key_required", "Configure the enterprise API key in the backend environment.")
    return workspace, base, key, timeout, retries


def model_for(mode="auto"):
    if mode == "reasoning":
        return os.getenv("KG_GRAPH_AI_REASONING_MODEL", "").strip() or "qwen3.8-27b-think"
    return os.getenv("KG_GRAPH_AI_MODEL", "").strip() or "qwen3.8-27b"


def authorized(workspace_id):
    if settings()[0] != workspace_id:
        raise ApiError(503, "enterprise_workspace_restricted", "Enterprise inference is restricted to the approved synthetic workspace.")


def request(path, payload=None):
    _, base, key, timeout, retries = settings()
    body = None if payload is None else json.dumps(payload, ensure_ascii=False).encode()
    opener = build_opener(ProxyHandler({}), HTTPSHandler(context=ssl.create_default_context()), NoRedirect())
    for attempt in range(retries + 1):
        delay = 0
        try:
            req = Request(base + path, data=body, headers={
                "Authorization": f"Bearer {key}", "Content-Type": "application/json", "Accept": "application/json",
            })
            with opener.open(req, timeout=timeout) as response:
                raw = response.read(MAX_RESPONSE + 1)
            result = json.loads(raw) if len(raw) <= MAX_RESPONSE else None
            if not isinstance(result, dict):
                raise ValueError
            return result
        except HTTPError as error:
            status = error.code
            retry_after = (error.headers or {}).get("Retry-After", "")
            if retry_after.isascii() and retry_after.isdecimal() and len(retry_after) <= 6:
                delay = int(retry_after)
            error.close()
            if status in (401, 403):
                raise ApiError(503, "enterprise_auth_rejected", "The enterprise service rejected its credentials or access policy.") from None
            if status == 404:
                raise ApiError(503, "enterprise_model_or_endpoint_missing", "The enterprise endpoint or requested model was not found.") from None
            if status == 429:
                failure = ApiError(503, "enterprise_rate_limited", "The enterprise service is rate limited. Try again later.")
            else:
                failure = ApiError(503, "enterprise_request_failed", f"The enterprise service returned HTTP {status}.")
            if status not in TRANSIENT or delay > 3:
                raise failure from None
        except (URLError, OSError, HTTPException) as error:
            if isinstance(getattr(error, "reason", error), ssl.SSLError):
                raise ApiError(503, "enterprise_tls_failed", "TLS verification for the enterprise service failed.") from None
            failure = ApiError(503, "enterprise_unreachable", "The enterprise service could not be reached.")
        except (ValueError, UnicodeError):
            raise ApiError(502, "enterprise_response_invalid", "The enterprise service returned an invalid JSON response.") from None
        if attempt == retries:
            raise failure from None
        sleep(max(delay, attempt + 1))


def check():
    result = request("/models")
    items = result.get("data")
    if not isinstance(items, list):
        raise ApiError(502, "enterprise_response_invalid", "The enterprise model list has an unexpected format.")
    names = {item["id"] for item in items if isinstance(item, dict) and isinstance(item.get("id"), str)}
    return {mode: model for mode in ("standard", "reasoning") if (model := model_for(mode)) in names}


def complete(instruction, payload, *, model):
    response = request("/chat/completions", {
        "model": model, "stream": False, "max_tokens": 1024,
        "response_format": {"type": "json_object"},
        "messages": [{"role": "system", "content": instruction},
                     {"role": "user", "content": json.dumps(payload, ensure_ascii=False)}],
    })
    try:
        choice = response["choices"][0]
        message = choice["message"]
        if (message["role"] == "assistant" and choice.get("finish_reason") == "stop"
                and response.get("model") == model):
            result = json.loads(message["content"])
            if isinstance(result, dict):
                return result
    except (KeyError, IndexError, TypeError, ValueError, AttributeError):
        pass
    raise ApiError(502, "enterprise_response_invalid", "The enterprise model did not return a complete JSON query plan.")
