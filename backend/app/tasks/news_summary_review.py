"""Revise archived news with Gemma, then export only hash-bound editor approvals.

Run from backend: python -m app.tasks.news_summary_review --help
This task never collects articles, overwrites a previous run, or generates audio.
"""
import argparse
import copy
from datetime import datetime, timezone
import hashlib
import json
from pathlib import Path
import shutil
import time

from app.services import headline_service
from app.services.verified_briefing import revise_briefing, revise_headline, summary_errors, title_errors


def digest(value):
    return hashlib.sha256(json.dumps(value, ensure_ascii=False, sort_keys=True,
                                     separators=(',', ':')).encode('utf-8')).hexdigest()


def read(path):
    return json.loads(Path(path).read_text(encoding='utf-8'))


def write_new(path, value):
    with Path(path).open('x', encoding='utf-8') as stream:
        json.dump(value, stream, ensure_ascii=False, indent=2)


def revise(input_path, output_dir):
    data = read(input_path)
    if headline_service.model_config()['provider'] != 'llama_cpp':
        raise ValueError('검토 교정은 llama.cpp 서버를 사용해야 합니다')
    folder = Path(output_dir)
    folder.mkdir(parents=True, exist_ok=False)
    write_new(folder / 'input.json', data)
    calls = []

    def actor(prompt, *, schema=None):
        number = len(calls) + 1
        request = {'prompt': prompt, 'schema': schema, 'model': headline_service.model_config()}
        write_new(folder / f'call_{number}_request.json', request)
        started = time.perf_counter()
        raw = headline_service._call_model(prompt, schema=schema)
        elapsed = time.perf_counter() - started
        write_new(folder / f'call_{number}_response.json', {'content': raw, 'seconds': elapsed})
        calls.append({'call': number, 'seconds': elapsed})
        return raw

    try:
        if data.get('mode', 'summary') == 'headline':
            result, metadata = revise_headline(data['draft']['summary'], data['feedback'], actor,
                                               title_rules=data.get('title_rules'))
        elif data.get('mode', 'summary') == 'summary':
            result, metadata = revise_briefing(data['titles'], data['articles'],
                                              data['draft'], data['feedback'], actor,
                                              sentence_prefixes=data.get('sentence_prefixes'),
                                              constrain_sentence_endings=data.get('constrain_sentence_endings', False))
        else:
            raise ValueError('지원하지 않는 교정 모드')
        metadata['model_config'] = headline_service.model_config()
        packet = {'input_sha256': digest(data), 'result': result,
                  'result_sha256': digest(result), 'metadata': metadata,
                  'calls': calls, 'status': 'pending_review'}
        write_new(folder / 'candidate.json', packet)
        return packet
    except Exception as exc:
        write_new(folder / 'failure.json', {'status': 'failed', 'error': str(exc), 'calls': calls})
        raise


def approve(data, packet, review):
    """Validate an editor attestation; this function does not judge semantics."""
    if packet.get('status') != 'pending_review':
        raise ValueError('검토 대기 결과만 승인할 수 있습니다')
    if packet.get('input_sha256') != digest(data) or packet.get('result_sha256') != digest(packet['result']):
        raise ValueError('후보 입력 또는 출력 해시가 일치하지 않습니다')
    if (review.get('input_sha256') != packet['input_sha256']
            or review.get('result_sha256') != packet['result_sha256']):
        raise ValueError('검토 이후 입력 또는 출력이 변경됐습니다')
    checks = ('factuality', 'core_coverage', 'qualifications', 'readability')
    if (review.get('decision') != 'approve' or not isinstance(review.get('reviewer'), str)
            or not review['reviewer'].strip()
            or any(review.get('checks', {}).get(k) is not True for k in checks)):
        raise ValueError('검토자의 명시적인 승인과 모든 의미 검토 항목 통과가 필요합니다')
    result = packet['result']
    if set(result) != {'headline', 'summary'} or title_errors(result['headline']) or summary_errors(result['summary']):
        raise ValueError('승인 대상의 출력 형식·길이 검증 실패')
    evidence = review.get('evidence', [])
    if not evidence:
        raise ValueError('검토 근거가 필요합니다')
    sources = {a.get('article_id', f'S{i + 1}'): a['body'] for i, a in enumerate(data['articles'])}
    for item in evidence:
        if not item.get('quote') or item['quote'] not in sources.get(item.get('article_id'), ''):
            raise ValueError('검토 인용이 보존된 입력 원문에 없습니다')
    return {**result, 'generation_status': 'generated', 'review_status': 'approved',
            'generation_metadata': {**packet['metadata'], 'review_status': 'approved'}, 'review': review,
            'input_sha256': packet['input_sha256'], 'result_sha256': packet['result_sha256']}


def topic_input(topic):
    """Reconstruct the service's original title/body selection, without fetching."""
    rep = topic.get('representative_article', {})
    titles = topic.get('summary_member_titles', topic.get('member_titles', []))[:8]
    if not titles and rep.get('title'):
        titles = [rep['title']]
    articles, seen = [], set()
    for article in [rep, *topic.get('summary_articles', topic.get('selected_articles', []))]:
        key = article.get('link') or article.get('title')
        if not key or key in seen:
            continue
        seen.add(key)
        articles.append({'title': article.get('title', ''),
                         'body': (article.get('content') or article.get('lede') or '')[:1800]})
        if len(articles) == 3:
            break
    return titles, articles


def export_run(source_dir, approvals, output_dir):
    """Create a complete, compatible news run only after all topics are reviewed."""
    source_dir, output_dir = Path(source_dir), Path(output_dir)
    if output_dir.exists():
        raise FileExistsError(output_dir)
    analysis = read(source_dir / 'topics.json')
    summaries = read(source_dir / 'summaries.json')
    if not analysis.get('completed_at') or summaries.get('status') != 'complete':
        raise ValueError('완료된 기존 수집·분석·요약이 필요합니다')
    expected = {(category, topic['topic_id']): topic
                for category, data in analysis['categories'].items() for topic in data['topics']}
    approved = {}
    for item in approvals:
        key = item['category'], item['topic_id']
        if key not in expected or key in approved:
            raise ValueError('승인 토픽이 원본과 다르거나 중복됐습니다')
        folder = Path(item['run_dir'])
        data, packet, review = read(folder / 'input.json'), read(folder / 'candidate.json'), read(folder / 'review.json')
        result = approve(data, packet, review)
        titles, articles = topic_input(expected[key])
        if titles != data['titles'] or articles != [{'title': a['title'], 'body': a['body']} for a in data['articles']]:
            raise ValueError('검토한 원문·기사 순서가 기존 파이프라인 입력과 다릅니다')
        approved[key] = result
    if set(approved) != set(expected):
        raise ValueError('모든 토픽에 대한 승인이 필요합니다')
    result = copy.deepcopy(summaries)
    seen = set()
    for category, data in result['categories'].items():
        for index, old in enumerate(data['summaries']):
            key = category, old['topic_id']
            if key not in approved or key in seen:
                raise ValueError('기존 요약 토픽과 승인 토픽이 일치하지 않습니다')
            seen.add(key)
            clean = {k: v for k, v in old.items() if k not in {
                'headline', 'summary', 'seconds', 'reviewed', 'editorial_corrections',
                'generation_status', 'generation_metadata', 'review_status', 'review'}}
            data['summaries'][index] = {**clean, **approved[key]}
    if seen != set(expected):
        raise ValueError('기존 요약의 토픽이 누락됐습니다')
    configs = [value['generation_metadata'].get('model_config') for value in approved.values()]
    result['source_model'] = result.get('model')
    result['model'] = (configs[0] if configs and all(config and config == configs[0] for config in configs)
                       else {'provider': 'llama_cpp', 'details': 'See per-topic generation_metadata'})
    result.update(reviewed_at=datetime.now(timezone.utc).isoformat(), review_workflow='coverage_review_v10',
                  source_run=str(source_dir.resolve()), status='complete')
    output_dir.mkdir(parents=True, exist_ok=False)
    for filename in ('articles.json', 'topics.json'):
        shutil.copy2(source_dir / filename, output_dir / filename)
    write_new(output_dir / 'summaries.json', result)
    write_new(output_dir / 'review_export.json', {'source_run': str(source_dir.resolve()),
                                               'approved_topics': len(approved), 'approvals': approvals})
    return result


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest='stage', required=True)
    generate = sub.add_parser('revise')
    generate.add_argument('--input', type=Path, required=True)
    generate.add_argument('--output-dir', type=Path, required=True)
    publish = sub.add_parser('approve')
    publish.add_argument('--run-dir', type=Path, required=True)
    publish.add_argument('--review', type=Path, required=True)
    export = sub.add_parser('export')
    export.add_argument('--source-dir', type=Path, required=True)
    export.add_argument('--approvals', type=Path, required=True)
    export.add_argument('--output-dir', type=Path, required=True)
    args = parser.parse_args(argv)
    if args.stage == 'revise':
        from dotenv import load_dotenv
        load_dotenv(Path(__file__).resolve().parents[2] / '.env')
        revise(args.input, args.output_dir)
    elif args.stage == 'approve':
        review = read(args.review)
        result = approve(read(args.run_dir / 'input.json'), read(args.run_dir / 'candidate.json'), review)
        saved_review = args.run_dir / 'review.json'
        if saved_review.exists():
            if read(saved_review) != review:
                raise ValueError('기존 검토 기록을 덮어쓸 수 없습니다')
        else:
            write_new(saved_review, review)
        write_new(args.run_dir / 'approved.json', result)
    else:
        export_run(args.source_dir, read(args.approvals), args.output_dir)
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
