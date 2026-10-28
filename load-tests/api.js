import http from 'k6/http';
import {check} from 'k6';
import exec from 'k6/execution';
import {SharedArray} from 'k6/data';
import {endpoints, requestFor, responseMatches, validateFixture} from './workload.js';

const target = __ENV.TARGET_URL;
const rate = Number(__ENV.RATE);
const duration = Number(__ENV.DURATION_SECONDS);
const stage = __ENV.STAGE;
if (__ENV.BUDGET_APPROVED !== '1' || !/^https:\/\/[^/?#@]+$/.test(target || '') && !(__ENV.ALLOW_LOCAL === '1' && /^http:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(target || ''))) {
  throw new Error('Use run.py with an explicit verified HTTPS deployment (localhost requires --allow-local)');
}
if (!Number.isInteger(rate) || rate < 1 || rate > 800 || !Number.isInteger(duration) || duration < 1 || duration > 3600) throw new Error('Invalid bounded load configuration');
const fixturePath = __ENV.FIXTURE_PATH;
const metadata = new SharedArray('fixture metadata', () => {
  const fixture = validateFixture(JSON.parse(open(fixturePath)));
  return [{schema_version: fixture.schema_version, seed: fixture.seed, created_at: fixture.created_at, expires_at: fixture.expires_at, counts: fixture.counts}];
});
const fixture = {
  users: new SharedArray('users', () => JSON.parse(open(fixturePath)).users),
  news: new SharedArray('news', () => JSON.parse(open(fixturePath)).news),
  podcast_ids: new SharedArray('podcasts', () => JSON.parse(open(fixturePath)).podcast_ids),
  search_queries: new SharedArray('searches', () => JSON.parse(open(fixturePath)).search_queries),
};
const preAllocatedVUs = Number(__ENV.PREALLOCATED_VUS || Math.max(20, Math.ceil(rate * 1.5)));
const maxVUs = Number(__ENV.MAX_VUS || Math.max(50, rate * 3));
function scenario(rps, seconds, startTime = '0s') {
  return {executor: 'constant-arrival-rate', rate: rps, timeUnit: '1s', duration: `${seconds}s`, startTime, preAllocatedVUs, maxVUs, gracefulStop: '5s'};
}
const scenarios = stage === 'spike' ? {
  spike: scenario(rate * 2, 60),
  recovery: scenario(rate, 60, '60s'),
  recovered: scenario(rate, 60, '120s'),
} : {mixed: scenario(rate, duration)};
const thresholds = {
  http_req_failed: ['rate<0.01', {threshold: 'rate<0.05', abortOnFail: true, delayAbortEval: '30s'}],
  http_req_duration: [{threshold: 'p(99)<5000', abortOnFail: true, delayAbortEval: '30s'}],
  checks: ['rate==1'],
  dropped_iterations: [{threshold: 'count==0', abortOnFail: true}],
};
for (const endpoint of endpoints) {
  const selector = stage === 'spike' ? `endpoint:${endpoint},scenario:recovered` : `endpoint:${endpoint}`;
  thresholds[`http_req_duration{${selector}}`] = ['p(95)<500', 'p(99)<1000'];
  thresholds[`http_reqs{endpoint:${endpoint}}`] = ['count>0'];
}
export const options = {
  scenarios, thresholds, maxRedirects: 0, insecureSkipTLSVerify: false,
  summaryTrendStats: ['avg', 'min', 'med', 'max', 'p(50)', 'p(95)', 'p(99)'],
  systemTags: ['status', 'method', 'name', 'scenario', 'check', 'expected_response', 'proto', 'tls_version'],
  tags: {stage},
};
http.setResponseCallback(http.expectedStatuses(200));

export default function () {
  const request = requestFor(exec.scenario.iterationInTest, fixture);
  // Clear any response-set cookies before selecting another synthetic account.
  http.cookieJar().clear(target);
  const headers = {Accept: 'application/json', Origin: target};
  if (request.cookie) headers.Cookie = request.cookie;
  const response = http.request(request.method, target + request.path, null, {
    headers, redirects: 0, timeout: '10s',
    tags: {endpoint: request.endpoint, name: request.endpoint, data_temperature: request.hot ? 'hot' : 'cold'},
  });
  let body = null;
  try {body = response.json();} catch { /* Content checks record malformed/non-JSON responses. */ }
  const correct = responseMatches(request, response.status, body);
  check(response, {'expected status and response contract': () => correct}, {endpoint: request.endpoint});
  if (response.status === 200 && !correct) exec.test.abort(`Response integrity failed for ${request.endpoint}; body and credentials suppressed`);
}

export function handleSummary(data) {
  // Do not serialize fixture users, cookies, request headers, bodies or arbitrary environment values.
  const summary = {schema_version: 1, stage, target, configured_rate: rate, configured_duration_seconds: duration,
    fixture: metadata[0], state: data.state, metrics: data.metrics};
  const count = data.metrics.http_reqs?.values.count || 0;
  return { [__ENV.SUMMARY_PATH]: JSON.stringify(summary, null, 2), stdout: `Completed ${stage}: ${count} HTTP requests. Sanitized metrics saved.\n`};
}
