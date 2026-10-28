"""로컬 요약의 HTTP 계약, 원문 전달, 실패 표시를 외부 호출 없이 검증."""

import json
import os
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

import httpx

from app.services import headline_service as headline
from app.tasks import news_summary as runner


TOPIC = {
    "topic_id": 0, "size": 3, "keywords": ["수출"],
    "member_titles": ["수출 증가"],
    "representative_article": {"title": "수출 증가", "content": "지난달 수출은 10% 증가했다.", "link": "https://example.com/1"},
    "selected_articles": [{"title": "수출 증가", "content": "지난달 수출은 10% 증가했다.", "link": "https://example.com/1"}],
    "summary_articles": [{"title": "수출 증가", "content": "지난달 수출은 10% 증가했다.", "link": "https://example.com/1"}],
    "summary_candidate_count": 1, "summary_source_similarities": [1.0], "summary_similarity_threshold": 0.75,
}


class NewsSummaryTests(unittest.TestCase):
    def setUp(self):
        self.env = patch.dict(os.environ, {
            "HEADLINE_PROVIDER": "llama_cpp", "LLAMA_CPP_BASE_URL": "http://localhost:8080/v1/", "LLAMA_CPP_MODEL": "gemma4-e4b",
        })
        self.env.start()
        self.addCleanup(self.env.stop)

    def response(self, payload):
        return httpx.Response(200, json=payload, request=httpx.Request("POST", "http://localhost:8080/v1/chat/completions"))

    def test_llama_contract_and_source_body(self):
        extracted = self.response({"choices": [{"finish_reason": "stop", "message": {"content": json.dumps({"event_quote": "지난달 수출은 10% 증가했다.", "qualification_quote": "", "context_quote": ""}, ensure_ascii=False)}}]})
        summary = "지난달 수출이 10% 증가했다고 기사에서 전했어요. 제공된 자료의 수출 수치를 그대로 정리한 결과이며, 다른 기간이나 산업의 수치로 확대해 해석하지 않았어요."
        response = self.response({"choices": [{"finish_reason": "stop", "message": {"content": json.dumps({"headline": "지난달 수출 10% 증가 기록", "summary": summary}, ensure_ascii=False)}}]})
        with patch.object(headline.httpx, "post", side_effect=[extracted, response]) as post:
            result = headline.generate_topic_headline(TOPIC, strict=True)
        url = post.call_args.args[0]
        payload = post.call_args.kwargs["json"]
        self.assertEqual(url, "http://localhost:8080/v1/chat/completions")
        self.assertFalse(payload["chat_template_kwargs"]["enable_thinking"])
        self.assertEqual(payload["temperature"], 0)
        self.assertEqual(payload["seed"], 41001)
        self.assertEqual(payload["response_format"]["type"], "json_schema")
        self.assertIn("지난달 수출은 10% 증가했다.", payload["messages"][0]["content"])
        self.assertEqual(post.call_args_list[0].kwargs["json"]["messages"][0]["content"].count("지난달 수출은 10% 증가했다."), 1)
        self.assertEqual(result["generation_status"], "generated")
        self.assertEqual(result["review_status"], "pending")
        self.assertEqual(result["generation_metadata"]["model_stages"], ["extract", "compose"])

    def test_strict_failure_does_not_masquerade_as_summary(self):
        for value in (None, '{"headline":"제목","summary":""}', '{"headline":123,"summary":"요약"}', '{"headline":"제목","summary":null}'):
            with self.subTest(value=value), patch.object(headline, "_call_model", return_value=value):
                with self.assertRaises(RuntimeError):
                    headline.generate_topic_headline(TOPIC, strict=True)
                self.assertEqual(headline.generate_topic_headline(TOPIC)["generation_status"], "fallback")

    def test_truncation_rejected_even_if_json_is_complete(self):
        response = self.response({"choices": [{"finish_reason": "length", "message": {"content": '{"headline":"제목","summary":"요약"}'}}]})
        with patch.object(headline.httpx, "post", return_value=response):
            self.assertIsNone(headline._call_llama_cpp("prompt", max_retries=0))

    def test_wrong_server_model_rejected(self):
        with patch.object(headline.httpx, "get", return_value=self.response({"data": [{"id": "different-model"}]})):
            with self.assertRaises(RuntimeError):
                headline.check_model_ready()

    def test_ollama_opt_in(self):
        with patch.dict(os.environ, {"HEADLINE_PROVIDER": "ollama"}), patch.object(headline, "_call_ollama", return_value="ok") as call:
            self.assertEqual(headline._call_model("prompt"), "ok")
            call.assert_called_once_with("prompt")

    def test_unrelated_cluster_members_excluded_from_summary(self):
        import numpy as np

        articles = [
            {"title": "법무장관 후보", "press": "A"},
            {"title": "같은 후보 검토", "press": "B"},
            {"title": "관계없는 과로사", "press": "C"},
            {"title": "후보 관련 후속", "press": "A"},
        ]
        vectors = np.array([[1, 0], [.85, .52], [.3, .95], [.8, .6]])
        topic = {"representative_idx": 0, "member_indices": [0, 1, 2, 3]}
        selected = runner.select_summary_sources(topic, articles, vectors)
        self.assertEqual([a["title"] for a in selected["summary_articles"]], ["법무장관 후보", "같은 후보 검토"])
        self.assertNotIn("관계없는 과로사", selected["summary_member_titles"])
        self.assertEqual(selected["summary_candidate_count"], 3)

    def test_markdown_json_and_braces_in_string(self):
        self.assertEqual(headline._parse_headline_json('```json\n{"headline":"{수출}","summary":"요약"}\n```')["headline"], "{수출}")

    def test_runner_failure_persists_and_returns_nonzero(self):
        with tempfile.TemporaryDirectory() as directory:
            folder = Path(directory)
            runner.write_json(folder / "topics.json", {"completed_at": "now", "categories": {"economy": {
                "category_ko": "경제", "collected": 30, "after_dedup": 25, "clustering": {}, "topics": [TOPIC],
            }}})
            with patch.object(headline, "check_model_ready", return_value=headline.model_config()), patch.object(headline, "generate_topic_headline", side_effect=RuntimeError("generation failed")):
                code = runner.main(["--stage", "summarize", "--run-dir", directory])
            self.assertEqual(code, 1)
            self.assertEqual(json.loads((folder / "summaries.json").read_text(encoding="utf-8"))["status"], "failed")

    def test_incomplete_analysis_is_not_summarized(self):
        with tempfile.TemporaryDirectory() as directory:
            runner.write_json(Path(directory) / "topics.json", {"categories": {}})
            with patch.object(headline, "check_model_ready") as ready:
                self.assertEqual(runner.main(["--stage", "summarize", "--run-dir", directory]), 1)
                ready.assert_not_called()

    def test_existing_collection_is_not_overwritten(self):
        with tempfile.TemporaryDirectory() as directory, patch.object(runner, "collect") as collect:
            self.assertEqual(runner.main(["--stage", "collect", "--run-dir", directory]), 1)
            collect.assert_not_called()


if __name__ == "__main__":
    unittest.main()
