import json
import os
from pathlib import Path
import tempfile
from types import SimpleNamespace
import unittest
from unittest.mock import patch

import httpx

from app.services.engines.llama_cpp_engine import LlamaCppScriptEngine
from app.tasks import podcast_from_summary as task


class PodcastResumeTests(unittest.TestCase):
    def test_llama_preserves_script_roles_and_plain_text(self):
        response = httpx.Response(200, request=httpx.Request("POST", "http://localhost/v1/chat/completions"), json={
            "choices": [{"finish_reason": "stop", "message": {"content": "앵커: 사실입니다. [S1]"}}],
            "usage": {"prompt_tokens": 10, "completion_tokens": 5, "total_tokens": 15},
        })
        with patch.dict(os.environ, {"LLAMA_CPP_BASE_URL": "http://localhost/v1", "LLAMA_CPP_MODEL": "gemma4-e4b"}), patch("app.services.engines.llama_cpp_engine.httpx.post", return_value=response) as post:
            text, usage = LlamaCppScriptEngine().generate("system rules", "sources and task")
        payload = post.call_args.kwargs["json"]
        self.assertEqual([m["role"] for m in payload["messages"]], ["system", "user"])
        self.assertNotIn("response_format", payload)
        self.assertIn("[S1]", text)
        self.assertEqual(usage["total_tokens"], 15)

    def test_truncated_script_fails_instead_of_becoming_audio(self):
        response = httpx.Response(200, request=httpx.Request("POST", "http://localhost/v1/chat/completions"), json={
            "choices": [{"finish_reason": "length", "message": {"content": "partial script"}}],
        })
        with patch("app.services.engines.llama_cpp_engine.httpx.post", return_value=response):
            with self.assertRaisesRegex(RuntimeError, "truncated"):
                LlamaCppScriptEngine().generate("rules", "sources")

    def test_invalid_script_does_not_request_notebooklm(self):
        with tempfile.TemporaryDirectory() as directory:
            folder = Path(directory)
            (folder / "input.json").write_text("{}", encoding="utf-8")
            (folder / "script_validation.json").write_text(json.dumps({"characters": 100, "opening_present": False}), encoding="utf-8")
            with patch("app.services.notebooklm_service.ensure_auth") as auth, patch("app.services.notebooklm_service.generate_podcast") as generate:
                with self.assertRaisesRegex(RuntimeError, "validation"):
                    task.audio(SimpleNamespace(), folder)
                auth.assert_not_called()
                generate.assert_not_called()

    def test_existing_audio_is_not_generated_again(self):
        with tempfile.TemporaryDirectory() as directory:
            folder = Path(directory)
            (folder / "input.json").write_text("{}", encoding="utf-8")
            (folder / "audio.json").write_text("{}", encoding="utf-8")
            with patch("app.services.notebooklm_service.generate_podcast") as generate:
                with self.assertRaisesRegex(RuntimeError, "already exists"):
                    task.audio(SimpleNamespace(), folder)
                generate.assert_not_called()


if __name__ == "__main__":
    unittest.main()
