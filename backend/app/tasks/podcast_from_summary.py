"""Resume a saved news_summary run through the existing script/audio/storage services.

No news collection or embedding is performed. Stages can be resumed independently.
"""
import argparse
from datetime import datetime
import hashlib
import json
import logging
import os
from pathlib import Path
import shutil
import subprocess
import time

from dotenv import load_dotenv

from app.tasks.news_summary import BACKEND, read_json, write_json, now

logger = logging.getLogger(__name__)
HARD_NEWS = ("politics", "economy", "international")


def prepare(args, folder):
    target = folder / "input.json"
    if target.exists():
        raise RuntimeError("Prepared input already exists; resume with --stage script/audio/store")
    raw = read_json(args.run_dir / "articles.json")
    analysis = read_json(args.run_dir / "topics.json")
    summaries = read_json(args.run_dir / "summaries.json")
    if summaries.get("status") != "complete" or not analysis.get("completed_at"):
        raise RuntimeError("The saved news run is incomplete")
    categories = []
    references = []
    feeds = []
    source_map = []
    for category in HARD_NEWS:
        data = analysis["categories"][category]
        topics, pool, allocation = [], [], []
        for topic in data["topics"]:
            if f"{category}:{topic['topic_id']}" in args.exclude_topic:
                continue
            selected = topic["summary_articles"]
            if not selected or any(len(a.get("content", "")) < 200 for a in selected):
                raise RuntimeError(f"Insufficient original article text: {category}:{topic['topic_id']}")
            adjusted = {**topic, "selected_articles": selected, "size": topic["summary_candidate_count"]}
            topics.append(adjusted)
            pool.extend(selected)
            allocation.append({"topic_id": topic["topic_id"], "topic_size": adjusted["size"], "allocated": len(selected)})
            for article in selected:
                references.append({**article, "category_ko": data["category_ko"]})
                source_map.append({"tag": f"S{len(source_map) + 1}", "category": category,
                                   "topic_id": topic["topic_id"],
                                   **{key: article.get(key) for key in ("title", "press", "link", "published_at")}})
        if not topics:
            raise RuntimeError(f"No briefing topics in {category}")
        categories.append({"category_ko": data["category_ko"], "topics": topics,
                           "pool_articles": pool, "allocation_info": allocation})
        feeds.append({"category": data["category_ko"], "podcast_topics": topics,
                      "topics_with_headlines": summaries["categories"][category]["summaries"]})
    from app.tasks.scheduler import _build_briefing_title, _build_covered_keywords, BRIEFING_TARGET_LENGTH
    dates = sorted(a["published_at"] for category in HARD_NEWS for a in raw["categories"][category]["articles"] if a.get("published_at"))
    date = datetime.strptime(raw["requested_date"], "%Y%m%d").strftime("%Y-%m-%d")
    payload = {
        "prepared_at": now(), "news_run": str(args.run_dir), "date": date,
        "slot": "AM" if args.time_slot == "오전" else "PM", "time_slot": args.time_slot,
        "target_length": BRIEFING_TARGET_LENGTH, "categories_data": categories,
        "reference_articles": references, "title": _build_briefing_title(feeds),
        "covered_keywords": _build_covered_keywords(feeds), "excluded_topics": args.exclude_topic,
        "collected_hard_news": sum(len(raw["categories"][key]["articles"]) for key in HARD_NEWS),
        "publication_range": [dates[0], dates[-1]],
    }
    write_json(target, payload)
    write_json(folder / "sources.json", source_map)
    logger.info("Prepared %s topics, %s original reference articles", sum(len(c["topics"]) for c in categories), len(references))


def script(args, folder):
    from app.services.engines import OpenAIScriptEngine
    from app.services.script_service import generate_script
    from app.services.notebooklm_service import _resolve_opening_closing
    import re

    data = read_json(folder / "input.json")
    path = folder / "script.txt"
    if path.exists():
        raise RuntimeError("script.txt already exists; resume with --stage audio")

    if args.script_engine == "llama_cpp":
        from app.services.engines.llama_cpp_engine import LlamaCppScriptEngine
        selected_engine = LlamaCppScriptEngine()
    else:
        selected_engine = OpenAIScriptEngine()

    class RecordingEngine:
        name = selected_engine.name
        model = selected_engine.model

        def generate(self, system_prompt, user_prompt, max_tokens=30000):
            write_json(folder / "script_prompts.json", {"system": system_prompt, "user": user_prompt, "model": self.model, "engine": self.name})
            text, usage = selected_engine.generate(system_prompt, user_prompt, max_tokens)
            (folder / "script_with_sources.txt").write_text(text, encoding="utf-8")
            write_json(folder / "script_usage.json", usage)
            return text, usage

    text = generate_script(data["categories_data"], data["time_slot"],
                           target_length=data["target_length"], briefing_date=data["date"], engine=RecordingEngine())
    if not text:
        raise RuntimeError("Script generation failed; inspect log (no audio was requested)")
    opening, closing = _resolve_opening_closing(data["time_slot"], data["date"])
    speakers = re.findall(r"^(앵커|해설):", text, re.M)
    validation = {"characters": len(text), "turns": len(speakers), "opening_present": opening in text,
                  "closing_present": closing in text, "strict_alternation": all(a != b for a, b in zip(speakers, speakers[1:])),
                  "source_tags_removed": re.search(r"\[S\d+\]", text) is None}
    path.write_text(text, encoding="utf-8")
    write_json(folder / "script_validation.json", validation)
    if len(text) < 2000 or not speakers or not all(validation[k] for k in ("opening_present", "closing_present", "strict_alternation", "source_tags_removed")):
        raise RuntimeError(f"Script requires review: {validation}")
    logger.info("Script saved: %s (%s chars, %s turns)", path, len(text), len(speakers))


def probe(path):
    result = subprocess.run(["ffprobe", "-v", "error", "-show_format", "-show_streams", "-of", "json", str(path)],
                            capture_output=True, text=True, check=True, timeout=30)
    payload = json.loads(result.stdout)
    if path.stat().st_size < 1024 or not any(s["codec_type"] == "audio" for s in payload["streams"]):
        raise RuntimeError("Downloaded file has no valid audio stream")
    if float(payload["format"].get("duration", 0)) <= 0:
        raise RuntimeError("Audio duration is not positive")
    return payload


def audio(args, folder):
    from app.services.notebooklm_service import ensure_auth, generate_podcast, _build_podcast_sources, _build_instructions, probe_audio_duration_seconds

    data = read_json(folder / "input.json")
    metadata_path = folder / "audio.json"
    if metadata_path.exists():
        raise RuntimeError("Audio metadata already exists; resume with --stage store")
    validation = read_json(folder / "script_validation.json")
    required = ("opening_present", "closing_present", "strict_alternation", "source_tags_removed")
    if validation.get("characters", 0) < 2000 or not all(validation.get(key) for key in required):
        raise RuntimeError("Script has not passed validation; no audio requested")
    if not ensure_auth():
        raise RuntimeError("NotebookLM authentication refresh failed; manual login required")
    text = (folder / "script.txt").read_text(encoding="utf-8")
    write_json(folder / "notebooklm_sources.json", _build_podcast_sources(text, data["time_slot"], data["reference_articles"]))
    (folder / "notebooklm_instructions.txt").write_text(
        _build_instructions(time_slot=data["time_slot"], briefing_date=data["date"]), encoding="utf-8")
    started = time.perf_counter()
    downloaded = generate_podcast(text, time_slot=data["time_slot"], reference_articles=data["reference_articles"],
                                  language="ko", briefing_date=data["date"])
    if not downloaded:
        raise RuntimeError("NotebookLM generation/download failed; inspect log")
    source = Path(downloaded).resolve()
    write_json(folder / "download.json", {"downloaded_at": now(), "path": str(source)})
    downloaded_probe = probe(source)
    destination = folder / f"briefing_{data['date']}_{data['slot']}.mp3"
    if destination.exists():
        raise RuntimeError("Refusing to overwrite existing normalized audio")
    if downloaded_probe["format"]["format_name"] == "mp3":
        shutil.copy2(source, destination)
    else:
        # NotebookLM sometimes returns AAC/MP4 with an .mp3 filename. Match the
        # pipeline's audio/mpeg Storage metadata with an actual MP3 container.
        subprocess.run(["ffmpeg", "-v", "error", "-n", "-i", str(source), "-vn", "-c:a", "libmp3lame",
                        "-b:a", "128k", str(destination)], check=True, timeout=300)
    final_probe = probe(destination)
    # Decode the complete file, not just its header/duration.
    subprocess.run(["ffmpeg", "-v", "error", "-xerror", "-i", str(destination), "-map", "0:a:0", "-f", "null", "-"],
                   check=True, timeout=300)
    duration = probe_audio_duration_seconds(str(destination))
    if not duration:
        raise RuntimeError("Pipeline duration probe failed")
    metadata = {"completed_at": now(), "path": str(destination), "downloaded_path": str(source),
                "bytes": destination.stat().st_size, "sha256": hashlib.sha256(destination.read_bytes()).hexdigest(),
                "duration_sec": duration, "duration_exact": float(final_probe["format"]["duration"]),
                "generation_and_validation_seconds": round(time.perf_counter() - started, 2),
                "decode_verified": True, "download_probe": downloaded_probe, "final_probe": final_probe}
    write_json(metadata_path, metadata)
    logger.info("Audio validated: %s (%s seconds, %s bytes)", destination, duration, metadata["bytes"])


def store(args, folder):
    oracle = os.getenv("BRIEFLY_STORAGE_BACKEND", "supabase") == "oracle"
    if oracle:
        from app.services.oracle_publish_service import save_podcast, OraclePublishClient
    else:
        from app.services.supabase_storage_service import save_podcast
        from app.utils.supabase_client import get_supabase, get_audio_bucket

    data, sound = read_json(folder / "input.json"), read_json(folder / "audio.json")
    text = (folder / "script.txt").read_text(encoding="utf-8")
    if not sound.get("decode_verified") or hashlib.sha256(Path(sound["path"]).read_bytes()).hexdigest() != sound["sha256"]:
        raise RuntimeError("Local audio changed or was not decode-verified; no upload attempted")
    result = {"attempted_at": now(), "saved": False, "local_audio": sound["path"]}
    try:
        if oracle:
            result.update(save_podcast(data["date"], data["slot"], text, audio_path=sound["path"],
                                       title=data["title"], covered_keywords=data["covered_keywords"], duration_sec=sound["duration_sec"]))
            row = OraclePublishClient.from_env().published_podcast(data["date"], data["slot"])
            if not result["saved"] or row["script"] != text or row["duration_sec"] != sound["duration_sec"] or row["audio_url"] != result["audio_path"] or row["title"] != data["title"] or row["covered_keywords"] != data["covered_keywords"]:
                raise RuntimeError("Oracle published podcast metadata mismatch")
            result.update(verified_metadata=True, audio_download_hash_verified=False, row=row)
            return
        client = get_supabase()
        existing = client.table("podcasts").select("*").eq("date", data["date"]).eq("slot", data["slot"]).execute().data
        if existing and not (folder / "previous_podcast.json").exists():
            write_json(folder / "previous_podcast.json", existing)
            previous_key = existing[0].get("audio_path")
            if previous_key:
                (folder / "previous_audio.mp3").write_bytes(client.storage.from_(get_audio_bucket()).download(previous_key))
        result.update(save_podcast(data["date"], data["slot"], text, audio_path=sound["path"],
                                   title=data["title"], covered_keywords=data["covered_keywords"], duration_sec=sound["duration_sec"]))
        if not result["saved"] or not result["audio_path"]:
            raise RuntimeError("Podcast row or audio upload failed")
        row = client.table("podcasts").select("*").eq("date", data["date"]).eq("slot", data["slot"]).single().execute().data
        uploaded = client.storage.from_(get_audio_bucket()).download(result["audio_path"])
        if hashlib.sha256(uploaded).hexdigest() != sound["sha256"]:
            raise RuntimeError("Stored audio hash does not match local MP3")
        if row["script"] != text or row["duration_sec"] != sound["duration_sec"]:
            raise RuntimeError("Stored script/duration mismatch")
        result.update(verified=True, bucket=get_audio_bucket(), row=row)
    except Exception as exc:
        result.update(saved=False, error=f"{type(exc).__name__}: {exc}")
        raise
    finally:
        write_json(folder / "storage.json", result)


def main():
    load_dotenv(BACKEND / ".env")
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--run-dir", type=Path, required=True)
    parser.add_argument("--stage", choices=["prepare", "script", "audio", "store"], required=True)
    parser.add_argument("--time-slot", choices=["오전", "오후"], default="오전")
    parser.add_argument("--script-engine", choices=["openai", "llama_cpp"], default="openai")
    parser.add_argument("--exclude-topic", action="append", default=[])
    args = parser.parse_args()
    args.run_dir = args.run_dir.resolve()
    folder = args.run_dir / "podcast"
    folder.mkdir(exist_ok=True)
    logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
    logging.getLogger("httpx").setLevel(logging.WARNING)
    try:
        {"prepare": prepare, "script": script, "audio": audio, "store": store}[args.stage](args, folder)
        return 0
    except Exception:
        logger.exception("Stage %s failed; artifacts retained in %s", args.stage, folder)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
