"""Source-based candidate generation; semantic approval is a separate editor step."""
import copy
import json
import re
import unicodedata
from pathlib import Path

PROMPTS = Path(__file__).with_name('news_summary_prompts')
HEADLINE_PROMPT = (PROMPTS / 'headline.txt').read_text(encoding='utf-8')
COMPOSE_PROMPT = (PROMPTS / 'compose.txt').read_text(encoding='utf-8')
SENTENCE_SCHEMA = {'type': 'object', 'properties': {
    'sentence_1': {'type': 'string'}, 'sentence_2': {'type': 'string'}},
    'required': ['sentence_1', 'sentence_2'], 'additionalProperties': False}
SUMMARY_SCHEMA = {'type': 'object', 'properties': {'summary': {'type': 'string'}},
                  'required': ['summary'], 'additionalProperties': False}
HEADLINE_SCHEMA = {'type': 'object', 'properties': {'headlines': {
    'type': 'array', 'items': {'type': 'string'}, 'minItems': 3, 'maxItems': 3}},
    'required': ['headlines'], 'additionalProperties': False}


def normalize_summary(text: str) -> str:
    """Orthographic normalization only; never slice or remove factual clauses."""
    text = re.sub(r'\s+', ' ', unicodedata.normalize('NFC', text)).strip()
    return text.replace('되었', '됐').replace('되어', '돼').replace('하였', '했')


def summary_errors(text) -> list[str]:
    errors = []
    if not isinstance(text, str) or not 80 <= len(text) <= 120:
        errors.append('요약은 80~120자, 약 90~100자로 다시 작성')
    if not isinstance(text, str) or not text.rstrip().endswith(('요.', '요!', '요')):
        errors.append('완결된 ~요 문장으로 마무리')
    return errors


def title_errors(text) -> list[str]:
    errors = []
    if not isinstance(text, str) or not 15 <= len(text) <= 25:
        errors.append('15~25자')
    if isinstance(text, str) and (re.search(r'[0-9?？]', text)
                                or text.endswith(('은', '는')) or '미만' in text):
        errors.append('숫자·의문형·불명확한 축약 금지')
    return errors


def _object(raw, fields: set[str]) -> dict:
    if not isinstance(raw, str) or not raw.strip():
        raise ValueError('빈 모델 응답')
    value = json.loads(raw)
    if not isinstance(value, dict) or set(value) != fields:
        raise ValueError('모델 응답 JSON 필드 오류')
    return value


def revise_headline(summary: str, feedback: str, call_model, *, title_rules=None) -> tuple[dict, dict]:
    """Repair only a headline after the editor has checked its summary."""
    if summary_errors(summary) or not feedback.strip():
        raise ValueError('검증된 분량의 요약과 제목 검토 의견이 필요합니다')
    attempts = []
    choices = []
    rules = title_rules or {}
    required = rules.get('required_any_groups', [])
    forbidden = rules.get('forbidden_terms', [])
    if (not isinstance(required, list) or any(not isinstance(group, list) or not group
            or any(not isinstance(x, str) or not x for x in group) for group in required)
            or not isinstance(forbidden, list) or any(not isinstance(x, str) or not x for x in forbidden)):
        raise ValueError('제목 검증 규칙 형식 오류')
    def errors(text):
        return (title_errors(text)
                + [f'필수 표현 중 하나 포함: {group}' for group in required if not any(x in text for x in group)]
                + [f'사용하지 않을 표현: {x}' for x in forbidden if x in text])
    for attempt in range(1, 4):
        prompt = HEADLINE_PROMPT.replace('{summary}', summary)
        prompt += '\n검토자 교정 지침(요약을 넘어서는 사실을 추가하지 말 것):\n' + feedback
        if rules:
            prompt += '\n자동 검증할 제목 조건: ' + json.dumps(rules, ensure_ascii=False)
        if attempt > 1:
            prompt += '\n이전 후보와 검증 오류: ' + json.dumps(
                [{'text': x, 'characters': len(x), 'errors': errors(x)} for x in choices], ensure_ascii=False)
        out = _object(call_model(prompt, schema=HEADLINE_SCHEMA), {'headlines'})
        choices = out['headlines']
        if not isinstance(choices, list) or len(choices) != 3 or any(not isinstance(x, str) for x in choices):
            raise ValueError('제목 후보는 문자열 세 개여야 합니다')
        attempts.append({'attempt': attempt, 'choices': choices, 'errors': [errors(x) for x in choices]})
        for index, title in enumerate(choices):
            if not errors(title):
                return {'headline': title, 'summary': summary}, {
                    'workflow': 'coverage_review_v10_headline_repair', 'review_status': 'pending',
                    'model_calls': len(attempts), 'title_attempts': attempts,
                    'selected_headline_index': index, 'summary_unchanged': True,
                    'lengths': {'headline': len(title), 'summary': len(summary)}, 'title_rules': rules}
    raise ValueError('교정 제목 길이·문체 검증 실패')


def revise_briefing(titles: list[str], articles: list[dict], draft: dict,
                    feedback: str, call_model, *, sentence_prefixes=None,
                    constrain_sentence_endings=False) -> tuple[dict, dict]:
    """Apply an editor's source-based feedback; output still needs final review.

    The actor cannot approve its own output. Callers must retain inputs, feedback,
    raw responses and a separate review bound to the final output hash.
    """
    if not isinstance(feedback, str) or not feedback.strip():
        raise ValueError('원문 대조 검토 의견이 필요합니다')
    if not articles or any(not a.get('body', '').strip() for a in articles):
        raise ValueError('보존된 기사 본문이 필요합니다')
    source_text = '\n\n'.join(f'[{i + 1}] {a["title"]}\n{a["body"]}' for i, a in enumerate(articles))
    sources = '기사 제목:\n' + '\n'.join('- ' + t for t in titles) + '\n<sources>\n' + source_text + '\n</sources>'
    schema = copy.deepcopy(SENTENCE_SCHEMA)
    prefixes = sentence_prefixes or {}
    if not isinstance(prefixes, dict):
        raise ValueError('문장 시작 규칙 형식 오류')
    for field, prefix in prefixes.items():
        if (field not in schema['properties'] or not isinstance(prefix, str) or not prefix
                or not any(prefix in a['body'] for a in articles)):
            raise ValueError('문장 시작 주체·출처가 입력 원문에 없습니다')
        schema['properties'][field]['pattern'] = '^' + re.escape(prefix) + '.*'
    if constrain_sentence_endings:
        for field in schema['properties']:
            schema['properties'][field]['pattern'] = '^' + re.escape(prefixes.get(field, '')) + '.*요[.!]$'
    # Preserve the draft in the caller's audit trail, but do not anchor the actor
    # to earlier errors. Both sentences are rebuilt from the archived sources.
    summary = ''
    attempts = []
    for attempt in range(1, 5):
        # Substitute only template placeholders, never placeholder-like text
        # inside an article or the editor's feedback.
        values = {'sources': sources, 'feedback': feedback}
        prompt = re.sub(r'\{(sources|feedback)\}', lambda match: values[match[1]], COMPOSE_PROMPT)
        if prefixes:
            prompt += '\n검토자가 원문에서 확인한 주체·출처로 해당 문장을 시작하세요: ' + json.dumps(prefixes, ensure_ascii=False)
        if attempt > 1:
            prompt += '\n이전 두 문장: ' + json.dumps(result, ensure_ascii=False)
            prompt += f'\n합계 {len(summary)}자. ' + '; '.join(errors) + '\n각 문장을 약 45자로 새로 구성하세요.'
        result = _object(call_model(prompt, schema=schema), {'sentence_1', 'sentence_2'})
        if any(not isinstance(x, str) or not x.strip() for x in result.values()):
            raise ValueError('두 문장은 비어 있지 않은 문자열이어야 합니다')
        raw_summary = result['sentence_1'] + ' ' + result['sentence_2']
        summary = normalize_summary(raw_summary)
        errors = summary_errors(summary)
        if any(not normalize_summary(x).endswith(('요.', '요!', '요')) for x in result.values()):
            errors.append('두 문장 모두 완결된 ~요 문장으로 마무리')
        errors.extend(f'{field}는 {prefix}로 시작' for field, prefix in prefixes.items() if not result[field].startswith(prefix))
        attempts.append({'attempt': attempt, 'raw_summary': raw_summary, 'errors': errors, 'length': len(summary)})
        if not errors:
            break
    if errors:
        raise ValueError('교정 요약 길이·완결성 검증 실패')
    title_attempts = []
    choices = []
    for attempt in range(1, 4):
        prompt = HEADLINE_PROMPT.replace('{summary}', summary)
        if attempt > 1:
            prompt += ('\n이전 후보는 길이/문체 조건을 충족하지 못했습니다: '
                       + json.dumps([{'text': x, 'characters': len(x), 'errors': title_errors(x)} for x in choices], ensure_ascii=False)
                       + '\n기관명은 명확한 범위에서 짧게 쓰고 부수 설명을 빼서 새로 작성하세요.')
        result = _object(call_model(prompt, schema=HEADLINE_SCHEMA), {'headlines'})
        choices = result['headlines']
        if not isinstance(choices, list) or len(choices) != 3 or any(not isinstance(x, str) for x in choices):
            raise ValueError('제목 후보는 문자열 세 개여야 합니다')
        title_attempts.append({'attempt': attempt, 'choices': choices, 'errors': [title_errors(x) for x in choices]})
        for index, headline in enumerate(choices):
            if not title_errors(headline):
                return {'headline': headline, 'summary': summary}, {
                    'workflow': 'coverage_review_v10', 'review_status': 'pending',
                    'model_calls': len(attempts) + len(title_attempts),
                    'summary_attempts': attempts, 'title_attempts': title_attempts,
                    'selected_headline_index': index,
                    'lengths': {'headline': len(headline), 'summary': len(summary)},
                    'sentence_prefixes': prefixes,
                    'constrain_sentence_endings': constrain_sentence_endings,
                }
    raise ValueError('교정 제목 길이·문체 검증 실패')
