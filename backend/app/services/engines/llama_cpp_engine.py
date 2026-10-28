"""Plain-text script generation through the existing local llama.cpp server."""
import os

import httpx

from .base import ScriptEngine


class LlamaCppScriptEngine(ScriptEngine):
    name = "llama_cpp"

    def __init__(self):
        self.model = os.getenv("LLAMA_CPP_MODEL") or "gemma4-e4b"
        self.base_url = (os.getenv("LLAMA_CPP_BASE_URL") or "http://127.0.0.1:8080/v1").rstrip("/")

    def generate(self, system_prompt, user_prompt, max_tokens=30000):
        response = httpx.post(
            self.base_url + "/chat/completions",
            json={"model": self.model, "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ], "temperature": 0.2, "max_tokens": min(max_tokens, 12000),
                  "chat_template_kwargs": {"enable_thinking": False}, "stream": False},
            timeout=1800,
        )
        response.raise_for_status()
        result = response.json()
        choice = result["choices"][0]
        if choice.get("finish_reason") == "length":
            raise RuntimeError("llama.cpp script was truncated at the token limit")
        text = (choice["message"].get("content") or "").strip()
        if not text:
            raise RuntimeError("llama.cpp returned an empty script")
        if text.startswith("```") and text.endswith("```"):
            text = "\n".join(text.splitlines()[1:-1]).strip()
        usage = result.get("usage", {})
        return text, {"engine": self.name, "model": self.model,
                      "input_tokens": usage.get("prompt_tokens"), "output_tokens": usage.get("completion_tokens"),
                      "total_tokens": usage.get("total_tokens")}
