import json
from pathlib import Path
import shutil
from tempfile import TemporaryDirectory
from types import SimpleNamespace
import unittest
from unittest.mock import patch

from app.tasks import radio


class RadioTests(unittest.TestCase):
    def setUp(self):
        self.directory = TemporaryDirectory()
        self.addCleanup(self.directory.cleanup)
        self.root = Path(self.directory.name)
        self.args = SimpleNamespace(run_dir=self.root, channel="culture", format="news", slot="AM",
                                    version=1, recheck=False, publish=True)
        self.folder = self.root / "radio/culture/news/AM/1"
        self.article = {"title": "문화 소식", "link": "https://example.org/culture", "press": "출처", "content": "문화 기사 본문"}
        self.fixture = Path(__file__).resolve().parents[2] / "native-android/app/src/main/assets/audio/edition-024.mp3"
        (self.root / "summaries.json").write_text(json.dumps({
            "status": "complete", "requested_list_date": "20261126", "categories": {
                "culture": {"summaries": [{"topic_id": 1, "headline": "문화 소식"}]},
                "economy": {"summaries": [{"topic_id": 2, "headline": "경제 소식"}]},
            }}), encoding="utf-8")
        (self.root / "topics.json").write_text(json.dumps({"completed_at": "2026-11-26", "categories": {
            "culture": {"topics": [{"topic_id": 1, "summary_articles": [self.article]}]},
            "economy": {"topics": [{"topic_id": 2, "summary_articles": [{"title": "경제"}]}]},
        }}), encoding="utf-8")

    def test_reads_only_the_requested_category_and_labels_opinion(self):
        data = radio.program_input(self.root, "culture", "opinion")
        self.assertEqual(data["sources"], [self.article])
        self.assertEqual(data["date"], "2026-11-26")
        self.assertIn("오피니언", data["title"])

    def test_rejects_out_of_range_duration_before_transcription(self):
        for seconds in ("0.999", "86400.001"):
            with (self.subTest(seconds=seconds),
                  patch.object(radio, "probe", return_value={"format": {"duration": seconds}}),
                  patch.object(radio, "transcribe") as transcribe):
                with self.assertRaisesRegex(ValueError, "duration"):
                    radio.check_recording(self.fixture, {"sources": [self.article]})
                transcribe.assert_not_called()

    def test_saved_approval_with_unplayable_duration_never_uploads(self):
        self.folder.mkdir(parents=True)
        radio.write_json(self.folder / "qc.json", {"status": "passed", "duration_ms": 999})
        with patch.object(radio.R2AudioStore, "from_env") as store:
            with self.assertRaisesRegex(RuntimeError, "human review"):
                radio.run(self.args)
        store.assert_not_called()
        self.assertEqual(radio.read_json(self.folder / "qc.json")["status"], "needs_review")

    @unittest.skipUnless(shutil.which("ffmpeg") and shutil.which("ffprobe"), "requires FFmpeg")
    def test_rejected_recording_is_flagged_and_never_uploaded(self):
        with (patch.object(radio, "generate", return_value=self.fixture) as generate,
              patch.object(radio, "transcribe", return_value={"text": "다른 내용"}) as transcribe,
              patch.object(radio, "evaluate_podcast_transcript", return_value={
                  "broadcast_ready": True, "source_fidelity": {"score": 2}}) as evaluate,
              patch.object(radio.R2AudioStore, "from_env") as store):
            for _ in range(2):
                with self.assertRaisesRegex(RuntimeError, "human review"):
                    radio.run(self.args)
        generate.assert_called_once()
        transcribe.assert_called_once_with(self.folder / "audio.mp3", model_size="large-v3")
        evaluate.assert_called_once_with("다른 내용", [self.article], max_sources=1)
        store.assert_not_called()
        report = radio.read_json(self.folder / "qc.json")
        self.assertEqual(report["status"], "needs_review")
        self.assertTrue(report["decoded"])

    @unittest.skipUnless(shutil.which("ffmpeg") and shutil.which("ffprobe"), "requires FFmpeg")
    def test_publication_retry_reuses_approval_and_rejects_changed_audio(self):
        with (patch.object(radio, "generate", return_value=self.fixture) as generate,
              patch.object(radio, "transcribe", return_value={"text": "문화 기사 본문"}),
              patch.object(radio, "evaluate_podcast_transcript", return_value={
                  "broadcast_ready": True, "source_fidelity": {"score": 5}}) as judge,
              patch.object(radio.R2AudioStore, "from_env") as store,
              patch.object(radio.OraclePublishClient, "from_env") as api):
            api.return_value.publication_receipt.side_effect = [None, {"publication_id": "radio:culture:2026-11-26:AM:news:v1"}]
            api.return_value.request.return_value = {"publication_id": "radio:culture:2026-11-26:AM:news:v1"}
            store.return_value.public_url.return_value = "https://audio.example.org/audio.mp3"
            radio.run(self.args)
            radio.run(self.args)
            generate.assert_called_once()
            judge.assert_called_once()
            store.return_value.upload_audio.assert_called_once()
            self.assertEqual(api.return_value.request.call_args_list[0], api.return_value.request.call_args_list[1])
            with (self.folder / "audio.mp3").open("ab") as stream:
                stream.write(b"changed")
            with self.assertRaisesRegex(RuntimeError, "changed"):
                radio.run(self.args)
            self.assertEqual(api.return_value.request.call_count, 2)
            self.assertEqual(radio.read_json(self.folder / "qc.json")["status"], "needs_review")
