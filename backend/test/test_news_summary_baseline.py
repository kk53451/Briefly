import json
import unittest
from app.services import news_summary_baseline as baseline


class BaselineTests(unittest.TestCase):
    def test_source_is_literal_and_invalid_extraction_is_not_evidence(self):
        article = {'article_id': 'S1', 'title': '자료', 'body': '본문 {feedback}. 실제 근거.'}
        outputs = iter([
            {'event_quote': '실제 근거.', 'qualification_quote': '없는 근거', 'context_quote': ''},
            {'summary': '짧은 초안이에요.', 'headline': '제목'},
        ])
        calls = []

        def model(prompt, **kwargs):
            calls.append(prompt)
            return json.dumps(next(outputs), ensure_ascii=False)

        result = baseline.generate([], [article], model, repair_format=False)
        self.assertIn('본문 {feedback}. 실제 근거.', calls[1])
        self.assertNotIn('없는 근거', calls[1])
        self.assertEqual(result['generation_metadata']['discarded_nonverbatim_quote_fields'], ['qualification_quote'])
        self.assertEqual(result['generation_metadata']['semantic_review'], 'not_performed')

    def test_one_bounded_repair_does_not_clip_or_claim_success(self):
        article = {'article_id': 'S1', 'title': '자료', 'body': '실제 근거.'}
        outputs = iter([
            {'event_quote': '실제 근거.', 'qualification_quote': '', 'context_quote': ''},
            {'summary': '짧은 초안이에요.', 'headline': '제목'},
            {'sentence_1': '여전히 짧아요.', 'sentence_2': '두 번째예요.', 'headline': '짧은 제목'},
        ])
        calls = []

        def model(prompt, **kwargs):
            calls.append(prompt)
            return json.dumps(next(outputs), ensure_ascii=False)

        result = baseline.generate([], [article], model, repair_format=True)
        self.assertEqual(len(calls), 3)
        self.assertEqual(result['summary'], '여전히 짧아요. 두 번째예요.')
        self.assertFalse(result['generation_metadata']['final_format']['length_pass'])
        self.assertEqual(result['generation_metadata']['semantic_review'], 'not_performed')

    def test_invalid_stage_does_not_become_a_summary(self):
        with self.assertRaises(ValueError):
            baseline.generate([], [], lambda *args, **kwargs: '{"headline":"대체 결과","summary":"잘못된 단계예요."}')

    def test_format_checks_do_not_change_text(self):
        output = {'headline': '가' * 15, 'summary': '나' * 77 + '요.'}
        before = dict(output)
        self.assertFalse(baseline.format_status(output)['length_pass'])
        self.assertEqual(output, before)
        output['summary'] = '나' * 78 + '요.'
        self.assertTrue(baseline.format_status(output)['length_pass'])


if __name__ == '__main__':
    unittest.main()
