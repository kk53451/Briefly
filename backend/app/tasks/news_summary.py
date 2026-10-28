"""실제 뉴스 수집 → 기존 KURE/클러스터링 → 로컬 모델 요약. 결과는 파일에 저장.

python -X utf8 -m app.tasks.news_summary --categories economy --max-articles 120
메모리가 부족하면 --stage collect / analyze / summarize 로 프로세스를 나눠 실행.
"""

import argparse
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime
import json
import logging
from pathlib import Path
import time

import pytz
from dotenv import load_dotenv

from app.constants.category_map import CATEGORY_MAP
from app.services.naver_news_service import NaverNewsService

BACKEND = Path(__file__).resolve().parents[2]
KST = pytz.timezone("Asia/Seoul")
logger = logging.getLogger(__name__)
CATEGORIES = {config["api_name"]: ko for ko, config in CATEGORY_MAP.items()}


def now() -> str:
    return datetime.now(KST).isoformat()


def write_json(path: Path, value) -> None:
    # 중단돼도 이전 checkpoint가 남도록 같은 폴더에서 원자적으로 교체.
    temporary = path.with_suffix(".tmp")
    temporary.write_text(json.dumps(value, ensure_ascii=False, indent=2), encoding="utf-8")
    temporary.replace(path)


def read_json(path: Path):
    return json.loads(path.read_text(encoding="utf-8"))


def select_summary_sources(topic: dict, articles: list, embeddings, threshold: float = 0.75) -> dict:
    """넓은 클러스터의 다른 사건을 섞지 않도록 대표 기사에 가까운 원문만 선택."""
    import numpy as np

    representative = topic["representative_idx"]
    members = topic["member_indices"]
    vectors = embeddings[members]
    reference = embeddings[representative]
    scores = (vectors @ reference) / (
        np.linalg.norm(vectors, axis=1) * np.linalg.norm(reference) + 1e-9
    )
    relevant = [(members[int(i)], float(scores[i])) for i in np.argsort(-scores)
                if scores[i] >= threshold and members[int(i)] != representative]
    relevant.insert(0, (representative, 1.0))
    selected = []
    presses = set()
    for index, score in relevant:
        article = articles[index]
        # 출처가 없으면 같은 기사 링크만 중복 제거합니다.
        press = article.get("press") or article.get("link") or str(index)
        if press in presses:
            continue
        presses.add(press)
        selected.append((article, score))
        if len(selected) == 3:
            break
    return {
        **topic,
        "summary_articles": [a for a, _ in selected],
        "summary_member_titles": [articles[i].get("title", "") for i, _ in relevant[:8]],
        "summary_candidate_count": len(relevant),
        "summary_source_similarities": [round(score, 4) for _, score in selected],
        "summary_similarity_threshold": threshold,
    }


def collect(args, run_dir: Path) -> None:
    started = time.perf_counter()
    result = {"started_at": now(), "requested_date": args.date, "categories": {}}

    def fetch(category):
        t0 = time.perf_counter()
        articles = NaverNewsService().collect_category(
            CATEGORIES[category], date=args.date,
            max_pages=args.max_pages, max_articles=args.max_articles,
        )
        return category, {
            "category_ko": CATEGORIES[category], "articles": articles,
            "collected": len(articles), "seconds": round(time.perf_counter() - t0, 2),
        }

    # 각 워커는 기존 수집기의 요청 간격(0.2초)을 유지합니다.
    with ThreadPoolExecutor(max_workers=3) as pool:
        for category, data in pool.map(fetch, args.categories):
            result["categories"][category] = data
            write_json(run_dir / "articles.json", result)
    result.update(completed_at=now(), seconds=round(time.perf_counter() - started, 2))
    write_json(run_dir / "articles.json", result)
    missing = [key for key, value in result["categories"].items() if value["collected"] < 20]
    if missing:
        raise RuntimeError(f"클러스터링에 필요한 기사 부족 (20건 미만): {missing}")


def analyze(args, run_dir: Path) -> None:
    from app.services.embedding_service import embed_articles, unload_model
    from app.services.clustering_service import remove_near_duplicates, cluster_articles, rank_topics

    raw = read_json(run_dir / "articles.json")
    if not raw.get("completed_at") or not raw.get("categories"):
        raise RuntimeError("수집이 완료되지 않았습니다")
    result = {"started_at": now(), "categories": {}}
    write_json(run_dir / "topics.json", result)
    for category, data in raw["categories"].items():
        t0 = time.perf_counter()
        articles = data["articles"]
        if len(articles) < 20:
            raise RuntimeError(f"{category}: 기사 부족 ({len(articles)})")
        try:
            embeddings = embed_articles(articles, batch_size=args.embedding_batch_size)
        finally:
            unload_model()
        keep = remove_near_duplicates(embeddings, threshold=0.95)
        unique = [articles[i] for i in keep]
        if len(unique) < 20:
            raise RuntimeError(f"{category}: 중복 제거 후 기사 부족 ({len(unique)})")
        embeddings = embeddings[keep]
        _, clusters, info = cluster_articles(embeddings, n_articles=len(unique))
        topics = rank_topics(
            clusters, unique, embeddings, top_n=args.top_n, articles_per_topic=3,
            category_articles=articles, use_weighted_score=True,
        )
        if not topics:
            raise RuntimeError(f"{category}: 요약할 토픽이 없습니다")
        topics = [select_summary_sources(topic, unique, embeddings) for topic in topics]
        result["categories"][category] = {
            "category_ko": data["category_ko"], "collected": len(articles),
            "after_dedup": len(unique), "clustering": info, "topics": topics,
            "seconds": round(time.perf_counter() - t0, 2),
        }
        write_json(run_dir / "topics.json", result)
        logger.info("[%s] %s건 → %s건 → %s개 요약 대상", category, len(articles), len(unique), len(topics))
    result["completed_at"] = now()
    write_json(run_dir / "topics.json", result)


def write_report(run_dir: Path, result: dict) -> None:
    lines = ["Briefly 실제 뉴스 요약", f"시작: {result['started_at']}",
             f"모델: {result['model']['model']} ({result['model']['provider']})",
             f"상태: {result['status']}", ""]
    if result.get("publication_range"):
        lines.insert(4, "수집 기사 발행 시각(KST): " + " ~ ".join(result["publication_range"]))
    for category, data in result["categories"].items():
        lines.extend([f"[{data['category_ko']}] 수집 {data['collected']}건 / 중복 제거 후 {data['after_dedup']}건", ""])
        for item in data["summaries"]:
            lines.extend([item["headline"], item["summary"],
                          f"클러스터: {item['size']}건 / 관련 후보: {item['summary_candidate_count']}건 / 요약 원문: {len(item['sources'])}건 / 생성: {item['seconds']}초"])
            if item.get("editorial_corrections"):
                lines.append("검토: 모델 생성 후 제목 표현을 편집 보정했습니다.")
            for article in item["sources"]:
                lines.append(f"- {article['title']} ({article['press']}) {article['link']}")
            lines.append("")
    if result.get("error"):
        lines.append("실패: " + result["error"])
    (run_dir / "summary.txt").write_text("\n".join(lines), encoding="utf-8")


def summarize(args, run_dir: Path) -> None:
    from app.services.headline_service import check_model_ready, generate_topic_headline

    analysis = read_json(run_dir / "topics.json")
    if not analysis.get("completed_at") or not analysis.get("categories"):
        raise RuntimeError("분석이 완료되지 않았습니다. --stage analyze 를 먼저 실행하세요")
    if any("summary_articles" not in topic for data in analysis["categories"].values() for topic in data["topics"]):
        raise RuntimeError("요약용 원문 선별이 필요합니다. --stage analyze 를 다시 실행하세요")
    result = {"started_at": now(), "model": check_model_ready(), "status": "running", "categories": {}}
    raw_path = run_dir / "articles.json"
    if raw_path.exists():
        raw = read_json(raw_path)
        dates = sorted(a["published_at"] for data in raw["categories"].values()
                       for a in data["articles"] if a.get("published_at"))
        result["collection_started_at"] = raw["started_at"]
        result["requested_list_date"] = raw["requested_date"]
        result["publication_range"] = [dates[0], dates[-1]] if dates else []
    try:
        for category, data in analysis["categories"].items():
            output = {key: data[key] for key in ("category_ko", "collected", "after_dedup", "clustering")}
            output["summaries"] = []
            result["categories"][category] = output
            for topic in data["topics"]:
                t0 = time.perf_counter()
                generated = generate_topic_headline(topic, strict=True)
                sources = topic["summary_articles"]
                output["summaries"].append({
                    **generated, "topic_id": topic["topic_id"], "size": topic["size"],
                    "keywords": topic["keywords"], "seconds": round(time.perf_counter() - t0, 2),
                    "summary_candidate_count": topic["summary_candidate_count"],
                    "source_similarities": topic["summary_source_similarities"],
                    "source_similarity_threshold": topic["summary_similarity_threshold"],
                    "sources": [{key: article.get(key, "") for key in ("title", "press", "link", "published_at")} for article in sources],
                })
                write_json(run_dir / "summaries.json", result)
                write_report(run_dir, result)
                logger.info("[%s] %s (%s초)", category, generated["headline"], output["summaries"][-1]["seconds"])
        result.update(status="complete", completed_at=now())
    except Exception as exc:
        result.update(status="failed", error=str(exc))
        raise
    finally:
        write_json(run_dir / "summaries.json", result)
        write_report(run_dir, result)


def positive_int(value: str) -> int:
    parsed = int(value)
    if parsed < 1:
        raise argparse.ArgumentTypeError("1 이상이어야 합니다")
    return parsed


def date_key(value: str) -> str:
    try:
        datetime.strptime(value, "%Y%m%d")
        if len(value) != 8:
            raise ValueError()
    except ValueError as exc:
        raise argparse.ArgumentTypeError("날짜는 YYYYMMDD 형식입니다") from exc
    return value


def main(argv=None) -> int:
    load_dotenv(BACKEND / ".env")
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--stage", choices=["all", "collect", "analyze", "summarize"], default="all")
    parser.add_argument("--categories", nargs="+", choices=list(CATEGORIES), default=list(CATEGORIES))
    parser.add_argument("--date", type=date_key, default=datetime.now(KST).strftime("%Y%m%d"))
    parser.add_argument("--max-articles", type=positive_int, default=120)
    parser.add_argument("--max-pages", type=positive_int, default=10)
    parser.add_argument("--top-n", type=positive_int, default=3)
    parser.add_argument("--embedding-batch-size", type=positive_int, default=8)
    parser.add_argument("--run-dir", type=Path, help="새 수집 폴더 또는 분석/요약을 재개할 기존 폴더")
    args = parser.parse_args(argv)
    logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
    logging.getLogger("httpx").setLevel(logging.WARNING)
    if args.stage in {"analyze", "summarize"} and args.run_dir is None:
        parser.error("analyze/summarize 는 --run-dir 이 필요합니다")
    run_dir = (args.run_dir or BACKEND / "outputs" / f"news_summary_{datetime.now(KST):%Y%m%d_%H%M%S}").resolve()
    try:
        if args.stage in {"all", "collect"}:
            # 기존 수집 자료를 실수로 덮어쓰지 않습니다.
            run_dir.mkdir(parents=True, exist_ok=False)
            write_json(run_dir / "run.json", {**vars(args), "run_dir": str(run_dir), "created_at": now()})
        elif not run_dir.is_dir():
            raise FileNotFoundError(run_dir)
        for stage in ("collect", "analyze", "summarize"):
            if args.stage in {"all", stage}:
                {"collect": collect, "analyze": analyze, "summarize": summarize}[stage](args, run_dir)
        logger.info("완료: %s", run_dir)
        return 0
    except Exception as exc:
        logger.exception("실패 (%s): %s", run_dir, exc)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
