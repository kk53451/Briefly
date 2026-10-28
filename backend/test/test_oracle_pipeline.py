from contextlib import chdir
from datetime import datetime, timezone
import hashlib
import json
import os
from pathlib import Path
from tempfile import TemporaryDirectory
from types import SimpleNamespace
import unittest
from unittest.mock import Mock, patch

import numpy as np

from app.tasks import scheduler, podcast_from_summary

NOW = datetime(2026, 10, 28, 8, tzinfo=timezone.utc)


class OraclePipelineTests(unittest.TestCase):
    def setUp(self):
        self.temp = TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.folder = Path(self.temp.name)
        self.env = patch.dict(os.environ, {"BRIEFLY_STORAGE_BACKEND": "oracle", "BRIEFLY_RUN_ID": "test-run",
                                          "BRIEFLY_JOB_DATE": "2026-10-28", "BRIEFLY_JOB_SLOT": "PM",
                                          "BRIEFLY_ENABLE_PILOT_NOTIFICATIONS": "0"})
        self.env.start()
        self.addCleanup(self.env.stop)

    def feed(self, oracle=True, publication_error=None):
        topics = [{"size": 1, "representative_article": {"title": "합성 기사"}, "headline": "합성 헤드라인"}]
        info = {"n_clusters": 1, "noise_ratio": 0, "max_cluster_size": 1, "mcs": 1, "umap_dim": 1}
        stats = {"window_start": NOW.isoformat(), "window_end": NOW.isoformat()}
        pilot = Mock()
        pilot.publish_topic_feed.return_value = {"publication_id": "feed-receipt"}
        pilot.publish_topic_feed.side_effect = publication_error
        legacy = SimpleNamespace(save_news_cards=Mock(return_value=1), save_headlines=Mock(return_value=True))
        with patch.dict(os.environ, {"BRIEFLY_STORAGE_BACKEND": "oracle" if oracle else "supabase"}), \
                patch.dict("sys.modules", {"app.services.supabase_storage_service": None if oracle else legacy}), \
                patch.object(scheduler, "WINDOW_MIN_ARTICLES", 1), \
                patch.object(scheduler, "embed_articles", return_value=np.array([[1.0, 0.0]])), \
                patch.object(scheduler, "remove_near_duplicates", return_value=[0]), \
                patch.object(scheduler, "cluster_articles", return_value=([], [], info)), \
                patch.object(scheduler, "rank_topics", return_value=topics), \
                patch("app.services.embedding_service.unload_model"), \
                patch("app.services.headline_service.generate_all_headlines", return_value=topics), \
                patch("app.services.notify_service.log_step"), patch("app.services.notify_service.notify_pipeline_error"), \
                patch("app.services.oracle_publish_service.OraclePublishClient.from_env", return_value=pilot):
            result = scheduler.process_category_feed("사회", {"api_name": "society"}, Mock(), "2026-10-28", "PM", NOW, NOW,
                                                     prefetched=([{"title": "합성 기사"}], stats, False))
        return result, pilot, legacy

    def test_oracle_feed_publishes_news_and_headlines_together_without_supabase(self):
        result, pilot, _ = self.feed()
        self.assertEqual(result["status"], "success")
        self.assertEqual(result["feed_publication"], "feed-receipt")
        pilot.publish_topic_feed.assert_called_once()
        self.assertEqual(pilot.publish_topic_feed.call_args.args[0], pilot.publish_topic_feed.call_args.args[4])

    def test_failed_oracle_publication_fails_feed(self):
        result, _, _ = self.feed(publication_error=RuntimeError("publication rejected"))
        self.assertEqual(result["status"], "failed")
        self.assertNotIn("feed_publication", result)

    def test_default_storage_keeps_separate_supabase_calls(self):
        result, pilot, legacy = self.feed(oracle=False)
        self.assertEqual(result["status"], "success")
        legacy.save_news_cards.assert_called_once()
        legacy.save_headlines.assert_called_once()
        pilot.publish_topic_feed.assert_not_called()

    def pipeline(self, feed_success=True, audio=True):
        receipt = self.folder / "receipt.json"
        feed = {"category": "정치", "category_en": "politics", "status": "success" if feed_success else "failed",
                "feed_publication": "feed-receipt" if feed_success else None,
                "collected": 1, "pool_articles": [], "podcast_topics": [], "elapsed_sec": 0}
        briefing = {"status": "success", "storage": {"saved": True, "audio_path": "https://audio.test/a.mp3" if audio else None,
                                                      "publication_id": "podcast-receipt"}}
        with chdir(self.folder), patch.dict(os.environ, {"BRIEFLY_RUN_RECEIPT_PATH": str(receipt),
                "DISCORD_WEBHOOK_URL": "must-not-send", "DISCORD_PIPELINE_WEBHOOK_URL": "must-not-send", "GRAFANA_LOKI_URL": "must-not-send"}), \
                patch.dict("sys.modules", {"app.services.supabase_storage_service": None}), \
                patch.object(scheduler, "get_today_kst", return_value="2026-10-28"), patch.object(scheduler, "get_now_kst", return_value=NOW), \
                patch.object(scheduler, "CATEGORY_MAP", {"정치": {"api_name": "politics", "naver_sid": "100"}}), \
                patch.object(scheduler, "NaverNewsService"), patch.object(scheduler, "_collect_with_window_fallback", return_value=([], {}, False)), \
                patch.object(scheduler, "process_category_feed", return_value=feed), \
                patch.object(scheduler, "generate_integrated_briefing", return_value=briefing), \
                patch("app.services.oracle_publish_service.fetch_recent_covered_keywords", return_value=[]) as keywords, \
                patch("app.services.notify_service.log_step"), patch("app.services.notify_service.notify_pipeline_success"):
            scheduler.run_pipeline("오후", skip_podcast=True)
            self.assertEqual(os.environ["DISCORD_WEBHOOK_URL"], "")
            self.assertEqual(os.environ["GRAFANA_LOKI_URL"], "")
            keywords.assert_called_once()
        return json.loads(receipt.read_text(encoding="utf-8"))

    def test_receipt_requires_all_feeds_and_playable_podcast(self):
        self.assertEqual(self.pipeline()["status"], "succeeded")
        self.assertEqual(self.pipeline(feed_success=False)["status"], "failed")
        self.assertEqual(self.pipeline(audio=False)["status"], "failed")

    def test_stale_job_stops_before_collection(self):
        with patch.dict(os.environ, {"BRIEFLY_JOB_DATE": "2026-10-27"}), \
                patch.object(scheduler, "get_today_kst", return_value="2026-10-28"), \
                patch.object(scheduler, "NaverNewsService") as collect:
            with self.assertRaisesRegex(ValueError, "date/slot"):
                scheduler.run_pipeline("오후", skip_podcast=True)
            collect.assert_not_called()

    def test_oracle_briefing_routes_storage_and_failed_audio_cannot_publish(self):
        feed = [{"category": "정치", "status": "success", "podcast_topics": [{"selected_articles": []}],
                 "pool_articles": [], "allocation_info": []}]
        with chdir(self.folder), patch.dict("sys.modules", {"app.services.supabase_storage_service": None}), \
                patch.object(scheduler, "_build_briefing_title", return_value="제목"), \
                patch.object(scheduler, "_build_covered_keywords", return_value=[["경제"]]), \
                patch.object(scheduler, "generate_script", return_value="합성 대본"), \
                patch("app.services.notebooklm_service.generate_podcast", return_value="synthetic.mp3") as generate, \
                patch("app.services.notebooklm_service.probe_audio_duration_seconds", return_value=120), \
                patch("app.services.notify_service.log_step"), patch("app.services.notify_service.notify_pipeline_error"), \
                patch("app.services.oracle_publish_service.save_podcast", return_value={"saved": True, "audio_path": "https://audio.test/a.mp3", "podcast_id": "id"}) as save:
            result = scheduler.generate_integrated_briefing(feed, "2026-10-28", "오후", "PM")
            self.assertEqual(result["status"], "success")
            self.assertEqual(save.call_args.kwargs["covered_keywords"], [["경제"]])
            generate.return_value = None
            save.side_effect = ValueError("Oracle podcast publication requires completed audio")
            result = scheduler.generate_integrated_briefing(feed, "2026-10-28", "오후", "PM")
            self.assertEqual(result["status"], "storage_failed")

    def test_manual_podcast_store_verifies_oracle_metadata_without_supabase(self):
        audio = self.folder / "audio.mp3"
        audio.write_bytes(b"ID3synthetic")
        data = {"date": "2026-10-28", "slot": "PM", "title": "제목", "covered_keywords": [["경제"]]}
        sound = {"path": str(audio), "decode_verified": True, "sha256": hashlib.sha256(audio.read_bytes()).hexdigest(), "duration_sec": 120}
        (self.folder / "input.json").write_text(json.dumps(data), encoding="utf-8")
        (self.folder / "audio.json").write_text(json.dumps(sound), encoding="utf-8")
        (self.folder / "script.txt").write_text("대본", encoding="utf-8")
        row = {**data, "script": "대본", "duration_sec": 120, "audio_url": "https://audio.test/a.mp3"}
        pilot = Mock()
        pilot.published_podcast.return_value = row
        with patch.dict("sys.modules", {"app.services.supabase_storage_service": None, "app.utils.supabase_client": None}), \
                patch("app.services.oracle_publish_service.save_podcast", return_value={"saved": True, "audio_path": row["audio_url"]}) as save, \
                patch("app.services.oracle_publish_service.OraclePublishClient.from_env", return_value=pilot):
            podcast_from_summary.store(SimpleNamespace(), self.folder)
            result = json.loads((self.folder / "storage.json").read_text(encoding="utf-8"))
            self.assertTrue(result["verified_metadata"])
            self.assertFalse(result["audio_download_hash_verified"])
            save.assert_called_once()
            pilot.published_podcast.return_value = {**row, "script": "wrong"}
            with self.assertRaisesRegex(RuntimeError, "metadata mismatch"):
                podcast_from_summary.store(SimpleNamespace(), self.folder)
            self.assertFalse(json.loads((self.folder / "storage.json").read_text(encoding="utf-8"))["saved"])


if __name__ == "__main__":
    unittest.main()
