// Run the unmodified structural checks through the local route/port adapter.
// Usage: node tools/verify-mimikyu.cjs <iteration> [path/to/captures.json]
/* global __dirname */
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawnSync } = require('node:child_process');

const repo = path.resolve(__dirname, '../..');
const client = path.resolve(__dirname, '..');
const verifier = path.join(__dirname, 'mimikyu-verify.ts');
const sha256 = file => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');

function parseVerifierOutput(stdout) {
  const header = stdout.match(/Mimikyu Structural Verify\s*[—-]\s*(\d+)\s+text nodes,\s*(\d+)\s+matched,\s*(\d+)\s+mismatches,\s*(\d+)\s+unmatched/);
  const footer = stdout.match(/nodes:\s*(\d+)\/(\d+)\s+passed\s*·\s*checks:\s*(\d+)\/(\d+)\s+passed\s*·\s*overlaps:\s*(\d+)/);
  if (!header || !footer) return { parsed: false, parseError: 'Structural summary header or footer is missing.' };
  const [total, matched, mismatchChecks, unmatched] = header.slice(1).map(Number);
  const [reportedPassedNodes, reportedTotalNodes, passedChecks, totalChecks, overlaps] = footer.slice(1).map(Number);
  const consistent = total === reportedTotalNodes && matched + unmatched === total
    && passedChecks + mismatchChecks === totalChecks && reportedPassedNodes <= total;
  return {
    parsed: true, consistent, total, matched, unmatched,
    matchedRatio: total > 0 ? matched / total : 0,
    mismatchChecks, overlaps, passedChecks, totalChecks,
    // The original verifier includes unmatched nodes in this value. Retain its
    // wording explicitly; do not present it as validated-node coverage.
    verifierReportedPassedNodes: reportedPassedNodes,
    failedMatchedNodes: total - reportedPassedNodes,
    parseError: consistent ? null : 'Structural summary counts are inconsistent.',
  };
}

function screenGate(parsed, exitCode, runtimeError = null) {
  return !runtimeError && exitCode === 0 && parsed.parsed && parsed.consistent
    && parsed.total > 0 && parsed.matched > 0 && parsed.matched === parsed.total
    && parsed.unmatched === 0 && parsed.mismatchChecks === 0 && parsed.overlaps === 0;
}

function main() {
  const iteration = Number(process.argv[2] || 1);
  if (!Number.isSafeInteger(iteration) || iteration < 1) throw new Error('Iteration must be a positive integer.');
  const defaultCapture = path.join(repo, 'docs/qa/mimikyu/2026-10-27', `iteration-${iteration}`, 'captures.json');
  const capturesPath = path.resolve(process.argv[3] || defaultCapture);
  const capture = JSON.parse(fs.readFileSync(capturesPath, 'utf8'));
  if (capture.iteration !== iteration) throw new Error(`Requested iteration ${iteration} differs from captures.json iteration ${capture.iteration}.`);
  if (!Array.isArray(capture.results) || capture.results.length === 0) throw new Error('captures.json has no screen results.');
  const keys = new Set();
  for (const screen of capture.results) {
    if (!/^[a-z0-9-]+$/.test(screen.screen || '') || !/^\d+:\d+$/.test(screen.node_id || '')
      || typeof screen.route !== 'string' || !screen.route.startsWith('/') || screen.route.startsWith('//')) {
      throw new Error('Each capture needs a safe screen slug, Figma node_id, and local route.');
    }
    if (keys.has(screen.screen)) throw new Error(`Duplicate screen: ${screen.screen}`);
    keys.add(screen.screen);
  }
  const out = path.dirname(capturesPath);
  const textOut = path.join(out, 'structural');
  fs.mkdirSync(textOut, { recursive: true });
  const results = [];
  const startedAt = new Date().toISOString();
  const tsx = require.resolve('tsx/cli');
  const verifierHash = sha256(verifier);
  for (const screen of capture.results) {
    const data = path.join(repo, 'docs/design/mimikyu/raw', screen.node_id.replace(':', '-') + '.json');
    const args = [tsx, verifier, data, '--node-id', screen.node_id, '--path', screen.route,
      '--port', '8780', '--viewport-width', '375', '--viewport-height', '812'];
    const run = spawnSync(process.execPath, args, {
      cwd: client, encoding: 'utf8', windowsHide: true, timeout: 60000, maxBuffer: 12 * 1024 * 1024,
    });
    const stdout = run.stdout || '';
    const stderr = run.stderr || '';
    const stdoutFile = path.join(textOut, screen.screen + '.txt');
    fs.writeFileSync(stdoutFile, stdout);
    const stderrFile = path.join(textOut, screen.screen + '.stderr.txt');
    // Keep a separate stderr file even when empty, so rerunning never leaves a
    // stale error transcript next to new successful stdout.
    fs.writeFileSync(stderrFile, stderr);
    const parsed = parseVerifierOutput(stdout);
    const runtimeError = run.error?.message || (run.signal ? `Process ended with ${run.signal}` : null);
    const row = {
      screen: screen.screen, node_id: screen.node_id, route: screen.route,
      data: path.relative(repo, data).replaceAll('\\', '/'),
      dataSha256: fs.existsSync(data) ? sha256(data) : null,
      exitCode: run.status, runtimeError, ...parsed,
      stdout: path.relative(out, stdoutFile).replaceAll('\\', '/'),
      stderr: path.relative(out, stderrFile).replaceAll('\\', '/'),
      gate: screenGate(parsed, run.status, runtimeError), verifiedAt: new Date().toISOString(),
    };
    results.push(row);
    console.log(`${row.screen}: ${row.parsed ? `${row.matched}/${row.total} matched, ${row.mismatchChecks} mismatches, ${row.unmatched} unmatched, ${row.overlaps} overlaps` : row.parseError} — gate ${row.gate}`);
  }
  const parsedResults = results.filter(row => row.parsed);
  const sum = field => parsedResults.reduce((total, row) => total + row[field], 0);
  const summary = {
    iteration, startedAt, completedAt: new Date().toISOString(),
    captures: path.relative(repo, capturesPath).replaceAll('\\', '/'),
    verifier: path.relative(repo, verifier).replaceAll('\\', '/'), verifierSha256: verifierHash,
    viewport: { width: 375, height: 812 }, port: 8780,
    expectedScreenCount: 30, screenCount: results.length, parsedScreenCount: parsedResults.length,
    matched: sum('matched'), total: sum('total'), unmatched: sum('unmatched'),
    mismatchChecks: sum('mismatchChecks'), overlapPairs: sum('overlaps'),
    noMatchedScreens: parsedResults.filter(row => row.matched === 0).map(row => row.screen),
    passedScreens: results.filter(row => row.gate).length,
    gate: results.length === 30 && results.every(row => row.gate),
    gatePolicy: 'Every screen must parse, exit 0, match all of at least one source text node, and have zero mismatches, unmatched nodes, and overlaps. Unmatched Korean text is not a pass.',
    results,
  };
  fs.writeFileSync(path.join(out, 'structural-results.json'), JSON.stringify(summary, null, 2));
  console.log(`Structural coverage: ${summary.matched}/${summary.total}; ${summary.passedScreens}/${summary.screenCount} screens pass; gate ${summary.gate}`);
  if (!summary.gate) process.exitCode = 1;
}

module.exports = { parseVerifierOutput, screenGate };
if (require.main === module) {
  try { main(); } catch (error) { console.error(error.message); process.exitCode = 2; }
}
