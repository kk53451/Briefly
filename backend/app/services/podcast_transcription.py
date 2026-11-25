"""Korean transcription used by podcast evaluation and the radio publication gate."""
import logging
from pathlib import Path
import time
from typing import Dict

logger = logging.getLogger(__name__)


def transcribe(path: Path, model_size: str = "turbo") -> Dict:
    """faster-whisper 로 MP3 → 한국어 전사. GPU 우선, 실패 시 CPU fallback."""
    try:
        from faster_whisper import WhisperModel
    except ImportError as exc:
        raise RuntimeError("Install requirements-eval.txt for Korean audio transcription") from exc

    logger.info(f"🎙️ 전사 시작: {path.name} (model={model_size})")
    t0 = time.time()

    try:
        model = WhisperModel(model_size, device="cuda", compute_type="float16")
        device_used = "cuda/float16"
    except Exception as e_cuda:
        logger.warning(f"  CUDA 로딩 실패({e_cuda.__class__.__name__}) → CPU fallback")
        model = WhisperModel(model_size, device="cpu", compute_type="int8")
        device_used = "cpu/int8"
    load_time = time.time() - t0
    logger.info(f"  모델 로드: {load_time:.1f}초 ({device_used})")

    t0 = time.time()
    segments, info = model.transcribe(
        str(path),
        language="ko",
        beam_size=5,
        word_timestamps=False,
    )
    full = [seg.text.strip() for seg in segments]
    text = "\n".join(full)
    transcribe_time = time.time() - t0

    logger.info(
        f"  전사 완료: {len(text)}자, 오디오 {info.duration:.1f}초 "
        f"({info.duration/60:.1f}분), 전사 소요 {transcribe_time:.1f}초"
    )

    return {
        "file": str(path),
        "text": text,
        "duration_sec": round(info.duration, 1),
        "char_count": len(text),
        "transcribe_sec": round(transcribe_time, 1),
        "device": device_used,
    }
