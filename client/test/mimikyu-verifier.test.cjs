const { test } = require('node:test');
const assert = require('node:assert/strict');
const { parseVerifierOutput, screenGate } = require('../tools/verify-mimikyu.cjs');

function output({ total = 4, matched = 4, mismatches = 0, unmatched = 0, overlaps = 0, passedNodes = 4, passedChecks = 28, totalChecks = 28 } = {}) {
  return `Mimikyu Structural Verify — ${total} text nodes, ${matched} matched, ${mismatches} mismatches, ${unmatched} unmatched\n  nodes: ${passedNodes}/${total} passed · checks: ${passedChecks}/${totalChecks} passed · overlaps: ${overlaps}`;
}
test('unmatched source text never becomes a passing gate even if the original exits 0', () => {
  const none = parseVerifierOutput(output({ matched: 0, unmatched: 4, passedChecks: 0, totalChecks: 0 }));
  assert.equal(none.verifierReportedPassedNodes, 4);
  assert.equal(none.matched, 0);
  assert.equal(screenGate(none, 0), false);
  const partial = parseVerifierOutput(output({ matched: 3, unmatched: 1, passedChecks: 21, totalChecks: 21 }));
  assert.equal(screenGate(partial, 0), false);
});
test('mismatch checks and overlap pairs are independent failure signals', () => {
  const mismatch = parseVerifierOutput(output({ mismatches: 2, passedNodes: 3, passedChecks: 26 }));
  assert.equal(mismatch.mismatchChecks, 2);
  assert.equal(mismatch.failedMatchedNodes, 1);
  assert.equal(mismatch.overlaps, 0);
  assert.equal(screenGate(mismatch, 1), false);
  const overlap = parseVerifierOutput(output({ overlaps: 1 }));
  assert.equal(overlap.mismatchChecks, 0);
  assert.equal(screenGate(overlap, 1), false);
});
test('only complete nonempty coverage with consistent summaries and successful execution passes', () => {
  const complete = parseVerifierOutput(output());
  assert.equal(screenGate(complete, 0), true);
  assert.equal(screenGate(complete, 1), false);
  assert.equal(screenGate(complete, 0, 'timeout'), false);
  assert.equal(screenGate(parseVerifierOutput('Verify failed: connection refused'), 1), false);
  assert.equal(screenGate(parseVerifierOutput(output({ total: 0, matched: 0, passedNodes: 0, passedChecks: 0, totalChecks: 0 })), 0), false);
  assert.equal(screenGate(parseVerifierOutput(output({ total: 5 })), 0), false);
});
