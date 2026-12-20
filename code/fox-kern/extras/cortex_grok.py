"""Opt-in Grok client; no automatic requests, retries or fallback."""
import json
import os
import urllib.request
import urllib.error

class GrokError(RuntimeError):
    pass

class GrokClient:
    def __init__(self, model, timeout=20):
        if not isinstance(model, str) or not model.strip():
            raise ValueError("Explicit model required")
        if type(timeout) not in (int, float) or not 0 < timeout <= 120:
            raise ValueError("Invalid timeout")
        self.model = model
        self.timeout = timeout

    def complete(self, messages):
        key = os.environ.get("XAI_API_KEY")
        if not key:
            raise GrokError("XAI_API_KEY missing")
        if not isinstance(messages, list) or not messages:
            raise ValueError("Messages required")
        body = json.dumps({"model": self.model, "messages": messages}).encode()
        request = urllib.request.Request(
            "https://api.x.ai/v1/chat/completions", data=body,
            headers={"Authorization": "Bearer " + key,
                     "Content-Type": "application/json"}, method="POST")
        try:
            with urllib.request.urlopen(request, timeout=self.timeout) as response:
                raw = response.read(2_000_001)
                if len(raw) > 2_000_000:
                    raise GrokError("Response too large")
                result = json.loads(raw)
            content = result["choices"][0]["message"]["content"]
            if not isinstance(content, str):
                raise ValueError("Invalid content")
            return content
        except urllib.error.HTTPError as exc:
            raise GrokError("Grok HTTP status " + str(exc.code)) from None
        except (OSError, ValueError, KeyError, IndexError, TypeError):
            raise GrokError("Grok request or response failed") from None
