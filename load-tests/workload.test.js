import test from 'node:test';
import assert from 'node:assert/strict';
import {endpoints, requestFor, responseMatches, validateFixture} from './workload.js';

const fixture = {
  schema_version: 1, expires_at: new Date(Date.now() + 24 * 3600_000).toISOString(),
  users: Array.from({length: 101}, (_, index) => ({id: `user-${index}`, cookie: `test.session=synthetic-${index}`})),
  news: Array.from({length: 997}, (_, index) => ({news_id: `news-${index}`, category: 'economy', date: '2026-10-28', slot: 'AM'})),
  podcast_ids: ['episode-1'], search_queries: ['경제'],
};

test('every100 arrivals use exact workload weights and one request each', () => {
  const counts = Object.fromEntries(endpoints.map(endpoint => [endpoint, 0]));
  for (let iteration = 0; iteration < 100; iteration++) {
    const request = requestFor(iteration, fixture);
    counts[request.endpoint]++;
    assert.match(request.path, /^\/v1\//);
    assert.equal(typeof request.method, 'string');
  }
  assert.deepEqual(Object.values(counts), [40, 20, 5, 10, 5, 10, 5, 5]);
});

test('traffic spreads over accounts and hot/cold articles, writes include save/delete', () => {
  const requests = Array.from({length: 1000}, (_, iteration) => requestFor(iteration, fixture));
  assert.equal(new Set(requests.filter(request => request.cookie).map(request => request.user_id)).size, 101);
  assert.ok(new Set(requests.map(request => request.article.news_id)).size > 500);
  assert.deepEqual(new Set(requests.filter(request => request.endpoint === 'bookmark_write').map(request => request.method)), new Set(['PUT', 'DELETE']));
});

test('false200s, wrong identities, bad pagination and wrong article fail', () => {
  const me = {...requestFor(0, fixture), endpoint: 'me', user_id: 'user-1'};
  assert.equal(responseMatches(me, 200, {user: {id: 'user-2'}, session: {id: 'session'}}), false);
  assert.equal(responseMatches(me, 401, {user: {id: 'user-1'}, session: {id: 'session'}}), false);
  assert.equal(responseMatches(me, 200, {user: {id: 'user-1'}, session: {id: 'session'}}), true);
  const news = requestFor(0, fixture);
  assert.equal(responseMatches(news, 200, {items: [], next_cursor: null}), false);
  assert.equal(responseMatches(news, 200, {items: [{news_id: 'n', title: 't', ...news.article}], next_cursor: null}), true);
  const detail = {...news, endpoint: 'detail'};
  assert.equal(responseMatches(detail, 200, {news_id: 'other', title: 't', content: 'c'}), false);
  assert.equal(responseMatches({...news, endpoint: 'bookmark_write', method: 'PUT'}, 200, {saved: false}), false);
});

test('expired/near-expiry sessions, malformed IDs and header injection refused', () => {
  assert.equal(validateFixture(fixture), fixture);
  assert.throws(() => validateFixture({...fixture, expires_at: new Date(Date.now() + 5 * 3600_000).toISOString()}));
  assert.throws(() => validateFixture({...fixture, users: [{id: 'a', cookie: 'x\r\nHeader: injected'}]}));
  assert.throws(() => validateFixture({...fixture, news: [{news_id: 'a', category: 'c', date: 'yesterday', slot: 'AM'}]}));
});
