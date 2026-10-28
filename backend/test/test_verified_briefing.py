import copy
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

from app.services import verified_briefing as service
from app.tasks import news_summary_review as task

SUMMARY = '골드만삭스는 AI 투자 수익성 우려로 코스피 12개월 목표치를 기존 1만 2000에서 9000으로 25% 하향 조정했어요. 하지만 골드만삭스는 현재 한국 증시가 위험 대비 보상 매력이 높다고 평가하고 있어요.'
TITLE = '골드만삭스 코스피 목표치 하향 조정'
FIRST, SECOND = SUMMARY.split('. ', 1)
FIRST += '.'
SENTENCES = {'sentence_1': FIRST, 'sentence_2': SECOND}
DATA = {'titles': ['코스피 목표치 하향'],
        'articles': [{'article_id': 'S1', 'title': '코스피 목표치 하향',
                      'body': '목표치를 25% 낮췄다. 다만 한국 증시의 위험 대비 보상은 여전히 매력적이다.'}],
        'draft': {'headline': '초안', 'summary': '목표치를 낮췄어요.'},
        'feedback': '목표치 하향과 여전히 매력적이라는 반대 판단을 모두 보존.'}


class VerifiedBriefingTests(unittest.TestCase):
    def run_actor(self, outputs):
        requests = []
        answers = iter(outputs)
        def actor(prompt, *, schema=None):
            requests.append((prompt, schema))
            return json.dumps(next(answers), ensure_ascii=False)
        out, meta = service.revise_briefing(DATA['titles'], DATA['articles'], DATA['draft'], DATA['feedback'], actor)
        return out, meta, requests

    def test_source_feedback_schema_and_fixed_selection(self):
        out, meta, calls = self.run_actor([
            SENTENCES, {'headlines': ['코스피 9000 목표치 하향 조정', TITLE, '골드만삭스 한국 증시 평가 조정']}])
        self.assertEqual(out, {'headline': TITLE, 'summary': SUMMARY})
        self.assertEqual(meta['selected_headline_index'], 1)
        self.assertEqual(meta['review_status'], 'pending')
        self.assertIn(DATA['articles'][0]['body'], calls[0][0])
        self.assertIn(DATA['feedback'], calls[0][0])
        self.assertIn(SUMMARY, calls[1][0])
        self.assertEqual(calls[0][1], service.SENTENCE_SCHEMA)
        self.assertEqual(calls[1][1], service.HEADLINE_SCHEMA)

    def test_rewrite_retries_without_slicing(self):
        out, meta, calls = self.run_actor([
            {'sentence_1': FIRST, 'sentence_2': SECOND + ' 덧붙일 말도 아주 많이 있어요.'},
            SENTENCES, {'headlines': [TITLE, TITLE, TITLE]}])
        self.assertEqual(out['summary'], SUMMARY)
        self.assertEqual(meta['model_calls'], 3)
        self.assertIn('80~120자', calls[1][0])

    def test_exhausted_summary_does_not_create_fake_success(self):
        with self.assertRaisesRegex(ValueError, '길이'):
            self.run_actor([{'sentence_1': SUMMARY, 'sentence_2': SUMMARY}] * 4)

    def test_malformed_json_fields_and_types_fail_closed(self):
        for output in ({'sentence_1': None, 'sentence_2': SECOND}, {'sentence_1': FIRST, 'sentence_2': SECOND, 'approved': True},
                       {'headline': TITLE}, ['not an object']):
            with self.subTest(output=output), self.assertRaises(ValueError):
                self.run_actor([output])
        with self.assertRaises(ValueError):
            self.run_actor([SENTENCES, {'headlines': TITLE}])

    def test_exhausted_titles_fail(self):
        with self.assertRaisesRegex(ValueError, '제목'):
            self.run_actor([SENTENCES] + [{'headlines': ['짧음', '짧음', '짧음']}] * 3)

    def test_normalization_preserves_clauses(self):
        self.assertEqual(service.normalize_summary('  예약되어  있었으며 발표하였다.\n확인되었다. '),
                         '예약돼 있었으며 발표했다. 확인됐다.')

    def test_placeholder_like_article_text_is_not_rewritten(self):
        data = copy.deepcopy(DATA)
        data['articles'][0]['body'] += ' 원문에 {feedback}라는 문자열이 있다.'
        calls = []
        responses = iter([SENTENCES, {'headlines': [TITLE, TITLE, TITLE]}])
        def actor(prompt, *, schema=None):
            calls.append(prompt)
            return json.dumps(next(responses), ensure_ascii=False)
        service.revise_briefing(data['titles'], data['articles'], data['draft'], data['feedback'], actor)
        self.assertIn(data['articles'][0]['body'], calls[0])
        self.assertEqual(calls[0].count(data['feedback']), 1)

    def test_approval_bound_to_inputs_outputs_and_exact_evidence(self):
        result = {'headline': TITLE, 'summary': SUMMARY}
        packet = {'status': 'pending_review', 'input_sha256': task.digest(DATA),
                  'result_sha256': task.digest(result), 'result': result, 'metadata': {}}
        review = {'reviewer': 'editor', 'decision': 'approve',
                  'input_sha256': packet['input_sha256'], 'result_sha256': packet['result_sha256'],
                  'checks': dict.fromkeys(('factuality', 'core_coverage', 'qualifications', 'readability'), True),
                  'evidence': [{'article_id': 'S1', 'quote': '위험 대비 보상은 여전히 매력적이다.'}]}
        self.assertEqual(task.approve(DATA, packet, review)['review_status'], 'approved')
        for mutate in ('output', 'source', 'quote', 'decision', 'coverage'):
            data, candidate, attestation = copy.deepcopy((DATA, packet, review))
            if mutate == 'output': candidate['result']['summary'] += ' 변경'
            if mutate == 'source': data['articles'][0]['body'] += ' 변경'
            if mutate == 'quote': attestation['evidence'][0]['quote'] = '없는 근거'
            if mutate == 'decision': attestation['decision'] = 'reject'
            if mutate == 'coverage': attestation['checks']['core_coverage'] = False
            with self.subTest(mutate=mutate), self.assertRaises(ValueError):
                task.approve(data, candidate, attestation)

    def test_existing_run_is_never_overwritten(self):
        with tempfile.TemporaryDirectory() as root:
            path = Path(root) / 'input.json'
            task.write_new(path, DATA)
            with self.assertRaises(FileExistsError):
                task.revise(path, Path(root))

    def test_http_schema_override_keeps_default_model_contract(self):
        from app.services import headline_service
        import httpx
        response = httpx.Response(200, request=httpx.Request('POST', 'http://localhost'),
            json={'choices': [{'finish_reason': 'stop', 'message': {'content': '{"summary":"ok"}'}}]})
        with patch.object(headline_service.httpx, 'post', return_value=response) as post:
            headline_service._call_llama_cpp('prompt', schema=service.SUMMARY_SCHEMA)
        payload = post.call_args.kwargs['json']
        self.assertEqual(payload['response_format']['json_schema']['schema'], service.SUMMARY_SCHEMA)
        self.assertEqual(payload['max_tokens'], 512)
        self.assertFalse(payload['chat_template_kwargs']['enable_thinking'])

    def test_headline_rules_keep_uncertainty_and_fixed_selection(self):
        outputs = {'headlines': ['횡성 오토바이 역주행 사망 사고',
                                '횡성 오토바이 역주행 추정 사망 사고', '오토바이 역주행 의심 사고 발생']}
        out, meta = service.revise_headline(SUMMARY, '추정 보존',
            lambda *a, **k: json.dumps(outputs, ensure_ascii=False),
            title_rules={'required_any_groups': [['추정', '의심']]})
        self.assertEqual(out['headline'], outputs['headlines'][1])
        self.assertEqual(out['summary'], SUMMARY)
        self.assertEqual(meta['selected_headline_index'], 1)

    def test_source_anchor_and_polite_endings_are_explicit_schema_constraints(self):
        calls = []
        data = copy.deepcopy(DATA)
        data['articles'][0]['body'] += ' 골드만삭스는 목표치를 낮췄다.'
        responses = iter([SENTENCES, {'headlines': [TITLE, TITLE, TITLE]}])
        def actor(prompt, *, schema=None):
            calls.append((prompt, schema))
            return json.dumps(next(responses), ensure_ascii=False)
        out, meta = service.revise_briefing(data['titles'], data['articles'], data['draft'], data['feedback'], actor,
            sentence_prefixes={'sentence_1': '골드만삭스'}, constrain_sentence_endings=True)
        self.assertEqual(calls[0][1]['properties']['sentence_1']['pattern'], '^골드만삭스.*요[.!]$')
        self.assertEqual(out['summary'], SUMMARY)
        with self.assertRaisesRegex(ValueError, '원문'):
            service.revise_briefing(DATA['titles'], DATA['articles'], DATA['draft'], DATA['feedback'], actor,
                                   sentence_prefixes={'sentence_1': '존재하지 않는 매체'})

    def test_export_rejects_missing_topics_and_preserves_source_files(self):
        with tempfile.TemporaryDirectory() as root:
            root = Path(root)
            source, review_dir, target = root / 'source', root / 'review', root / 'export'
            source.mkdir(); review_dir.mkdir()
            topic = {'topic_id': 0, 'member_titles': DATA['titles'],
                     'representative_article': {'title': DATA['articles'][0]['title'], 'content': DATA['articles'][0]['body']}}
            task.write_new(source / 'articles.json', {'categories': {}})
            task.write_new(source / 'topics.json', {'completed_at': 'saved', 'categories': {'economy': {'topics': [topic]}}})
            task.write_new(source / 'summaries.json', {'status': 'complete', 'categories': {'economy': {'summaries': [
                {'topic_id': 0, 'headline': 'old', 'summary': 'old', 'seconds': 99}]}}})
            result = {'headline': TITLE, 'summary': SUMMARY}
            packet = {'status': 'pending_review', 'input_sha256': task.digest(DATA),
                      'result_sha256': task.digest(result), 'result': result, 'metadata': {}}
            review = {'reviewer': 'editor', 'decision': 'approve',
                      'input_sha256': packet['input_sha256'], 'result_sha256': packet['result_sha256'],
                      'checks': dict.fromkeys(('factuality', 'core_coverage', 'qualifications', 'readability'), True),
                      'evidence': [{'article_id': 'S1', 'quote': '목표치를 25% 낮췄다.'}]}
            for name, value in [('input.json', DATA), ('candidate.json', packet)]:
                task.write_new(review_dir / name, value)
            external_review = root / 'editor_review.json'
            task.write_new(external_review, review)
            self.assertEqual(task.main(['approve', '--run-dir', str(review_dir), '--review', str(external_review)]), 0)
            self.assertEqual(task.read(review_dir / 'review.json'), review)
            with self.assertRaises(ValueError): task.export_run(source, [], target)
            self.assertFalse(target.exists())
            exported = task.export_run(source, [{'category': 'economy', 'topic_id': 0, 'run_dir': str(review_dir)}], target)
            self.assertEqual(exported['categories']['economy']['summaries'][0]['summary'], SUMMARY)
            self.assertNotIn('seconds', exported['categories']['economy']['summaries'][0])
            self.assertEqual((source / 'articles.json').read_bytes(), (target / 'articles.json').read_bytes())
            self.assertEqual(task.read(source / 'summaries.json')['categories']['economy']['summaries'][0]['headline'], 'old')
            with self.assertRaises(FileExistsError): task.export_run(source, [], target)


if __name__ == '__main__':
    unittest.main()
