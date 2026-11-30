"""Generate, check and optionally publish one Korean radio channel corner."""
import argparse
import asyncio
from contextlib import closing
from datetime import datetime
import hashlib
from pathlib import Path
import sqlite3
import subprocess

from dotenv import load_dotenv

from app.constants.category_map import API_TO_KO
from app.services.notebooklm_service import _generate_podcast_async, ensure_auth
from app.services.oracle_publish_service import OraclePublishClient, R2AudioStore
from app.services.podcast_eval_service import evaluate_podcast_transcript
from app.services.podcast_transcription import transcribe
from app.tasks.news_summary import BACKEND, read_json, write_json
from app.tasks.podcast_from_summary import probe


def program_input(run_dir, channel, kind):
    summaries = read_json(run_dir / "summaries.json")
    analysis = read_json(run_dir / "topics.json")
    if summaries.get("status") != "complete" or not analysis.get("completed_at"):
        raise ValueError("The source news run must be complete")
    date = datetime.strptime(summaries["requested_list_date"], "%Y%m%d").date().isoformat()
    items = summaries["categories"][channel]["summaries"]
    topic_map = {topic["topic_id"]: topic for topic in analysis["categories"][channel]["topics"]}
    sources = {}
    for item in items:
        for article in topic_map[item["topic_id"]]["summary_articles"]:
            if not article.get("link") or not article.get("title") or not article.get("content", "").strip():
                raise ValueError("Radio sources require an article link, title and original text")
            sources[article["link"]] = {key: article.get(key, "") for key in ("link", "title", "press", "content")}
    if not sources:
        raise ValueError("No original articles for the selected radio channel")
    label = "뉴스" if kind == "news" else "오피니언"
    return {"channel": channel, "format": kind, "date": date,
            "title": f"{API_TO_KO[channel]} {label} · {items[0]['headline']}"[:160],
            "sources": list(sources.values())}


def generate(data):
    if not ensure_auth():
        raise RuntimeError("NotebookLM authentication unavailable")
    guidance = ("사실 위주의 뉴스로 구성하고 추측과 사견을 배제하세요." if data["format"] == "news" else
                "오피니언 코너임을 밝혀 주세요. 관점과 확인된 사실을 구분하고 주장은 출처에 귀속하세요.")
    instructions = (f"Briefly {API_TO_KO[data['channel']]} 라디오의 짧은 한국어 코너입니다. "
                    f"{data['date']}의 제공 자료만 사용하세요. {guidance} "
                    "음악, 효과음, 지어낸 인용, 다른 채널 홍보를 추가하지 마세요. 음악 전에 자연스럽게 마쳐 주세요.")
    sources = [{"title": article["title"], "content": article["content"][:800]} for article in data["sources"]]
    audio = asyncio.run(_generate_podcast_async(sources, method_label=f"radio_{data['channel']}_{data['format']}",
                                                briefing_date=data["date"], instructions=instructions))
    if not audio:
        raise RuntimeError("NotebookLM did not return audio")
    return Path(audio)


def check_recording(audio, data):
    streams = probe(audio)
    duration = round(float(streams["format"]["duration"]) * 1000)
    if not 1000 <= duration <= 86_400_000:
        raise ValueError("Radio recording duration must be between one second and 24 hours")
    subprocess.run(["ffmpeg", "-v", "error", "-xerror", "-i", str(audio), "-map", "0:a:0",
                    "-f", "null", "-"], check=True, timeout=300)
    transcript = transcribe(audio, model_size="large-v3")["text"]
    if not transcript.strip():
        raise ValueError("No speech was transcribed")
    evaluation = evaluate_podcast_transcript(transcript, data["sources"], max_sources=len(data["sources"]))
    fidelity = (evaluation or {}).get("source_fidelity", {}).get("score")
    passed = bool(evaluation and evaluation.get("broadcast_ready") is True and type(fidelity) is int and 4 <= fidelity <= 5)
    return {"status": "passed" if passed else "needs_review", "transcript": transcript, "evaluation": evaluation,
            "duration_ms": duration, "decoded": True,
            "source_fidelity": fidelity, "sha256": audio_digest(audio)}


def audio_digest(path):
    with path.open("rb") as source:
        return hashlib.file_digest(source, "sha256").hexdigest()


def run(args):
    data = program_input(args.run_dir, args.channel, args.format)
    folder = args.run_dir / "radio" / args.channel / args.format / args.slot / str(args.version)
    folder.mkdir(exist_ok=True, parents=True)
    # One NotebookLM job per edition even if the scheduler overlaps a retry.
    with closing(sqlite3.connect(folder / "run.sqlite", timeout=0)) as lock:
        lock.execute("BEGIN IMMEDIATE")
        input_path = folder / "input.json"
        if input_path.exists() and read_json(input_path) != data:
            raise ValueError("Source input changed; choose a new version")
        write_json(input_path, data)
        audio = folder / "audio.mp3"
        qc_path = folder / "qc.json"
        qc = read_json(qc_path) if qc_path.exists() else {}
        if qc.get("status") == "passed" and not 1000 <= qc["duration_ms"] <= 86_400_000:
            qc = {**qc, "status": "needs_review", "error": "Saved duration is outside radio playback limits"}
            write_json(qc_path, qc)
        if not qc or args.recheck:
            try:
                if not audio.exists():
                    downloaded = generate(data)
                    pending = folder / "pending.mp3"
                    subprocess.run(["ffmpeg", "-v", "error", "-xerror", "-y", "-i", str(downloaded),
                                    "-map", "0:a:0", "-vn", "-codec:a", "libmp3lame", "-b:a", "128k",
                                    str(pending)], check=True, timeout=300)
                    pending.replace(audio)
                qc = check_recording(audio, data)
            except Exception as exc:
                write_json(qc_path, {"status": "needs_review", "error": f"{type(exc).__name__}: {exc}"})
                raise
            write_json(qc_path, qc)
        if qc.get("status") != "passed":
            raise RuntimeError(f"Recording requires human review: {qc_path}")
        if audio_digest(audio) != qc["sha256"]:
            write_json(qc_path, {"status": "needs_review", "error": "Audio changed after approval"})
            raise RuntimeError("Audio changed after approval")
        if args.publish:
            store = R2AudioStore.from_env()
            api = OraclePublishClient.from_env()
            key = store.audio_key(audio, data["date"], args.slot)
            publication_id = f"radio:{args.channel}:{data['date']}:{args.slot}:{args.format}:v{args.version}"
            payload = {"publication_id": publication_id, "date": data["date"], "slot": args.slot,
                       "version": args.version, "channel": args.channel, "format": args.format,
                       "title": data["title"], "duration_ms": qc["duration_ms"], "audio_url": store.public_url(key),
                       "qc": {"decoded": qc["decoded"], "broadcast_ready": True, "source_fidelity": qc["source_fidelity"],
                              "sha256": qc["sha256"]}}
            if not api.publication_receipt(publication_id):
                store.upload_audio(audio, key)
            receipt = api.request("POST", "/internal/publications/radio", payload)
            write_json(folder / "receipt.json", receipt)
        return folder


if __name__ == "__main__":
    load_dotenv(BACKEND / ".env")
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--run-dir", type=Path, required=True)
    parser.add_argument("--channel", choices=tuple(API_TO_KO), required=True)
    parser.add_argument("--format", choices=("news", "opinion"), required=True)
    parser.add_argument("--slot", choices=("AM", "PM"), required=True)
    parser.add_argument("--version", type=int, default=1)
    parser.add_argument("--recheck", action="store_true")
    parser.add_argument("--publish", action="store_true")
    args = parser.parse_args()
    if args.version < 1:
        parser.error("--version must be positive")
    print(run(args))
