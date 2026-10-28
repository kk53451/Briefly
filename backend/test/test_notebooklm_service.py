"""NotebookLM 0.8.x 호환성 및 실패 경로 검증. 외부 호출과 오디오 생성 없음."""

import os
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import AsyncMock, create_autospec, patch

from notebooklm import AuthError, GenerationStatus, RateLimitError
from notebooklm._artifacts import ArtifactsAPI
from notebooklm._notebooks import NotebooksAPI
from notebooklm._sources import SourcesAPI

from app.services import notebooklm_service as service


def mock_client():
    # 실제 설치된 SDK 메서드 시그니처로 호출 인자 호환성을 검사한다.
    client = SimpleNamespace(
        notebooks=create_autospec(NotebooksAPI, instance=True),
        sources=create_autospec(SourcesAPI, instance=True),
        artifacts=create_autospec(ArtifactsAPI, instance=True),
    )
    client.notebooks.create.return_value = SimpleNamespace(id="notebook-test")
    client.sources.add_text.return_value = SimpleNamespace(id="source-test")
    client.artifacts.generate_audio.return_value = GenerationStatus(
        task_id="audio-test", status="pending"
    )
    client.artifacts.wait_for_completion.return_value = GenerationStatus(
        task_id="audio-test", status="completed"
    )
    context = AsyncMock()
    context.__aenter__.return_value = client
    return client, context


class AuthTest(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.storage = Path(directory.name) / "storage_state.json"
        storage_patch = patch("notebooklm.paths.get_storage_path", return_value=self.storage)
        storage_patch.start()
        self.addCleanup(storage_patch.stop)

    def test_missing_auth_does_not_call_google(self):
        with patch("notebooklm.NotebookLMClient.from_storage", new_callable=AsyncMock) as factory:
            self.assertFalse(service.check_auth())
            factory.assert_not_awaited()

    def test_valid_auth_requires_notebook_api_access(self):
        self.storage.touch()
        client, context = mock_client()
        with patch("notebooklm.NotebookLMClient.from_storage", return_value=context):
            self.assertTrue(service.check_auth())
        client.notebooks.list.assert_awaited_once_with()

    def test_expired_auth_returns_false(self):
        self.storage.touch()
        with patch("notebooklm.NotebookLMClient.from_storage", side_effect=AuthError("expired")):
            self.assertFalse(service.check_auth())

    def test_refresh_uses_active_python_without_interactive_login(self):
        with (
            patch("subprocess.run", return_value=SimpleNamespace(returncode=0)) as run,
            patch.object(service, "check_auth", return_value=True) as check,
        ):
            self.assertTrue(service.refresh_auth())
        run.assert_called_once_with(
            [sys.executable, "-m", "notebooklm", "auth", "refresh", "--verify", "--quiet"],
            stdin=subprocess.DEVNULL, capture_output=True, timeout=90, check=False,
        )
        check.assert_called_once_with()

    def test_failed_or_timed_out_refresh_does_not_claim_success(self):
        for outcome in [SimpleNamespace(returncode=1), subprocess.TimeoutExpired("refresh", 90)]:
            with self.subTest(outcome=type(outcome).__name__), patch.object(service, "check_auth") as check:
                options = {"side_effect": outcome} if isinstance(outcome, Exception) else {"return_value": outcome}
                with patch("subprocess.run", **options):
                    self.assertFalse(service.refresh_auth())
                check.assert_not_called()

    def test_refresh_success_still_requires_api_access(self):
        with (
            patch("subprocess.run", return_value=SimpleNamespace(returncode=0)),
            patch.object(service, "check_auth", return_value=False),
        ):
            self.assertFalse(service.refresh_auth())


class GenerationTest(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        original_cwd = Path.cwd()
        os.chdir(directory.name)
        self.addCleanup(os.chdir, original_cwd)
        storage = Path(directory.name) / "storage_state.json"
        storage.touch()
        self.client, context = mock_client()
        for target, kwargs in [
            ("notebooklm.paths.get_storage_path", {"return_value": storage}),
            ("notebooklm.NotebookLMClient.from_storage", {"return_value": context}),
            ("app.services.notebooklm_service._build_instructions", {"return_value": "test"}),
            ("app.services.notebooklm_service.logger", {}),
        ]:
            patcher = patch(target, **kwargs)
            patcher.start()
            self.addCleanup(patcher.stop)

    async def generate(self):
        return await service._generate_podcast_async(
            [{"title": "Test", "content": "Test source"}], time_slot="오전"
        )

    async def test_success_downloads_requested_artifact_and_cleans_up(self):
        output = await self.generate()
        self.assertIsNotNone(output)
        self.client.artifacts.download_audio.assert_awaited_once_with(
            "notebook-test", output, artifact_id="audio-test"
        )
        self.client.notebooks.delete.assert_awaited_once_with("notebook-test")

    async def test_server_refusal_stops_before_polling(self):
        self.client.artifacts.generate_audio.side_effect = RateLimitError("quota")
        self.assertIsNone(await self.generate())
        self.client.artifacts.wait_for_completion.assert_not_awaited()
        self.client.artifacts.download_audio.assert_not_awaited()
        self.client.notebooks.delete.assert_awaited_once_with("notebook-test")

    async def test_failed_generation_does_not_download(self):
        self.client.artifacts.wait_for_completion.return_value = GenerationStatus(
            task_id="audio-test", status="failed", error="generation failed"
        )
        self.assertIsNone(await self.generate())
        self.client.artifacts.download_audio.assert_not_awaited()
        self.client.notebooks.delete.assert_awaited_once_with("notebook-test")

    async def test_poll_timeout_does_not_download(self):
        self.client.artifacts.wait_for_completion.side_effect = TimeoutError("timeout")
        self.assertIsNone(await self.generate())
        self.client.artifacts.download_audio.assert_not_awaited()
        self.client.notebooks.delete.assert_awaited_once_with("notebook-test")


if __name__ == "__main__":
    unittest.main()
