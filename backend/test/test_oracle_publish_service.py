import hashlib
from io import BytesIO
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import Mock, patch
from urllib.error import HTTPError

from app.services.oracle_publish_service import ApiError, OraclePublishClient, R2AudioStore, _NoRedirect, save_podcast, fetch_recent_covered_keywords


class OraclePublishTests(unittest.TestCase):
    def client(self):
        return OraclePublishClient("https://api.example.test", "x" * 40)

    def test_credentials_never_use_public_http(self):
        for url in ("http://api.example.test", "http://127.0.0.1:3000", "https://user:pass@api.example.test", "https://api.example.test?token=x"):
            with self.subTest(url=url), self.assertRaises(ValueError):
                OraclePublishClient(url, "x" * 40)
        local = OraclePublishClient("http://127.0.0.1:3000", "x" * 40, allow_local_http=True)
        self.assertEqual(local.base_url, "http://127.0.0.1:3000")
        with self.assertRaises(ValueError):
            OraclePublishClient("http://public.test", "x" * 40, allow_local_http=True)

    def test_api_json_and_bearer(self):
        client = self.client()
        client._open = Mock(return_value=BytesIO(b'{"job":null,"resumed":false}'))
        self.assertIsNone(client.request("POST", "/internal/jobs/claim", {"runner_id": "pc-main"})["job"])
        request = client._open.call_args.args[0]
        self.assertEqual(request.get_header("Authorization"), "Bearer " + "x" * 40)
        self.assertEqual(json.loads(request.data), {"runner_id": "pc-main"})
        self.assertIsNone(_NoRedirect().redirect_request(request, None, 302, "Found", {}, "https://other.test"))

    def test_published_podcast_read_sends_no_runner_credential(self):
        client = self.client()
        client._open = Mock(return_value=BytesIO(b'{"id":"2026-10-28:PM"}'))
        client.published_podcast("2026-10-28", "PM")
        request = client._open.call_args.args[0]
        self.assertTrue(request.full_url.endswith("/v1/podcasts/2026-10-28%3APM"))
        self.assertIsNone(request.get_header("Authorization"))

    def test_404_receipt_is_absent_other_errors_are_not(self):
        client = self.client()
        client._open = Mock(side_effect=HTTPError("https://api.test", 404, "", {}, BytesIO()))
        self.assertIsNone(client.publication_receipt("id"))
        client._open.side_effect = HTTPError("https://api.test", 403, "secret response", {}, BytesIO())
        with self.assertRaises(ApiError) as raised:
            client.publication_receipt("id")
        self.assertNotIn("secret", str(raised.exception))

    def test_feed_is_one_atomic_envelope(self):
        client = self.client()
        client.request = Mock(return_value={"publication_id": "feed-v1"})
        client.publish_feed(publication_id="feed-v1", category="economy", date="2026-10-28", slot="PM", version=1,
                            news=[{"news_id": "a", "title": "경제", "rank": 1, "cluster_size": 2}], headlines=[{"headline": "경제"}])
        self.assertEqual(client.request.call_args.args[:2], ("POST", "/internal/publications/feed"))
        self.assertEqual(client.request.call_args.args[2]["headlines"], [{"headline": "경제"}])

    def test_podcast_retry_checks_receipt_avoids_upload_but_verifies_payload(self):
        client = self.client()
        r2 = Mock(spec=R2AudioStore)
        r2.audio_key.return_value = "key"
        r2.public_url.return_value = "https://audio.test/key"
        client.publication_receipt = Mock(return_value={"publication_id": "podcast-v1"})
        client.request = Mock(return_value={"publication_id": "podcast-v1"})
        client.publish_podcast(publication_id="podcast-v1", date="2026-10-28", slot="PM", version=1, script="대본", audio_path="audio.mp3", r2=r2,
                               title="제목", covered_keywords=[["경제"]], duration_sec=180)
        r2.upload_audio.assert_not_called()
        payload = client.request.call_args.args[2]
        self.assertEqual(payload["covered_keywords"], [["경제"]])
        self.assertNotIn("category", payload)
        self.assertEqual(payload["audio_url"], "https://audio.test/key")

    def test_failed_upload_does_not_publish_metadata(self):
        client = self.client()
        client.publication_receipt = Mock(return_value=None)
        client.request = Mock()
        r2 = Mock(spec=R2AudioStore)
        r2.upload_audio.side_effect = TimeoutError
        with self.assertRaises(TimeoutError):
            client.publish_podcast(publication_id="p", date="2026-10-28", slot="PM", version=1, script="text", audio_path="a.mp3", r2=r2)
        client.request.assert_not_called()

    def test_recent_keywords_uses_lookback_contract(self):
        client = self.client()
        client.request = Mock(return_value={"items": [["경제", "정책"]]})
        self.assertEqual(client.recent_covered_keywords(24), [["경제", "정책"]])
        self.assertEqual(client.request.call_args.args[1], "/internal/recent-keywords?lookback_hours=24")
        client.request.return_value = {"items": ["wrong"]}
        with self.assertRaises(ValueError):
            client.recent_covered_keywords()

    def test_pipeline_topics_map_to_one_stable_atomic_feed(self):
        client = self.client()
        client.publish_feed = Mock(return_value={"publication_id": "receipt"})
        topics = [{"topic_id": 1, "size": 9, "keywords": [("경제", 4)], "headline": "오늘 경제",
                   "summary": "요약", "representative_article": {"title": "기사", "link": "https://n.news.naver.com/article/001/123",
                       "images": ["https://images.test/hero.jpg"], "thumbnail": "https://images.test/thumb.jpg", "press": "언론사",
                       "published_at": "invalid", "lede": "리드", "content": "본문"}}]
        with patch.dict("os.environ", {"BRIEFLY_RUN_ID": "run-123", "BRIEFLY_PUBLICATION_VERSION": "2"}):
            client.publish_topic_feed(topics, "economy", "2026-10-28", "PM", topics)
            first = client.publish_feed.call_args.kwargs
            client.publish_topic_feed(topics, "economy", "2026-10-28", "PM", topics)
        self.assertEqual(first, client.publish_feed.call_args.kwargs)
        self.assertEqual(first["publication_id"], "run-123:feed:economy:2026-10-28:PM")
        self.assertEqual(first["version"], 2)
        article = first["news"][0]
        self.assertEqual(article["news_id"], "naver_001_123")
        self.assertEqual(article["hero_image"], "https://images.test/hero.jpg")
        self.assertIsNone(article["published_at"])
        self.assertNotIn("collected_at", article)
        self.assertEqual(first["headlines"][0]["headline"], "오늘 경제")

    def test_legacy_podcast_wrapper_requires_audio_and_preserves_metadata(self):
        with self.assertRaisesRegex(ValueError, "completed audio"):
            save_podcast("2026-10-28", "PM", "대본")
        client, r2 = Mock(), Mock()
        client.publish_podcast.return_value = {"publication_id": "receipt"}
        r2.public_url.return_value = "https://audio.test/immutable.mp3"
        with patch.object(OraclePublishClient, "from_env", return_value=client), patch.object(R2AudioStore, "from_env", return_value=r2), \
                patch.dict("os.environ", {"BRIEFLY_RUN_ID": "run-123", "BRIEFLY_PUBLICATION_VERSION": "1"}):
            result = save_podcast("2026-10-28", "PM", "대본", audio_path="audio.mp3", title="제목", covered_keywords=[["경제"]], duration_sec=180)
            self.assertTrue(result["saved"])
            self.assertEqual(result["audio_path"], "https://audio.test/immutable.mp3")
            self.assertEqual(client.publish_podcast.call_args.kwargs["publication_id"], "run-123:podcast:2026-10-28:PM")
            self.assertEqual(client.publish_podcast.call_args.kwargs["duration_sec"], 180)
            fetch_recent_covered_keywords(48)
            client.recent_covered_keywords.assert_called_once_with(48)


class R2AudioTests(unittest.TestCase):
    def store(self):
        return R2AudioStore("https://" + "a" * 32 + ".r2.cloudflarestorage.com", "briefly-pilot", "test-access", "test-secret", "https://pub-test.r2.dev")

    def test_immutable_key_and_signed_streaming_put(self):
        store = self.store()
        with TemporaryDirectory() as folder:
            source = Path(folder) / "audio.mp3"
            source.write_bytes(b"ID3synthetic-audio")
            key = store.audio_key(source, "2026-10-28", "PM")
            digest = hashlib.sha256(source.read_bytes()).hexdigest()
            self.assertEqual(key, f"briefings/2026-10-28/PM/{digest}.mp3")
            seen = []
            def upload(request, timeout):
                seen.append(request)
                self.assertEqual(request.data.read(), source.read_bytes())
                return BytesIO(b"")
            store._open = upload
            self.assertEqual(store.upload_audio(source, key), f"https://pub-test.r2.dev/{key}")
            self.assertEqual(seen[0].get_header("Content-type"), "audio/mpeg")
            self.assertEqual(seen[0].get_header("Content-length"), str(source.stat().st_size))
            self.assertEqual(seen[0].get_header("X-amz-content-sha256"), digest)
            self.assertIn("/auto/s3/aws4_request", seen[0].get_header("Authorization"))

    def test_changed_file_does_not_overwrite_immutable_key(self):
        store = self.store()
        store._open = Mock()
        with TemporaryDirectory() as folder:
            source = Path(folder) / "audio.mp3"
            source.write_bytes(b"first")
            key = store.audio_key(source, "2026-10-28", "AM")
            source.write_bytes(b"changed")
            with self.assertRaisesRegex(ValueError, "changed"):
                store.upload_audio(source, key)
            store._open.assert_not_called()

    def test_r2_credentials_require_official_https_endpoint(self):
        for endpoint in ("http://" + "a" * 32 + ".r2.cloudflarestorage.com", "https://evil.test", "https://" + "a" * 32 + ".r2.cloudflarestorage.com/path"):
            with self.subTest(endpoint=endpoint), self.assertRaises(ValueError):
                R2AudioStore(endpoint, "briefly-pilot", "key", "secret", "https://pub-test.r2.dev")


if __name__ == "__main__":
    unittest.main()
