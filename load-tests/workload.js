export const endpoints = ['news', 'detail', 'headlines', 'podcasts', 'search', 'me', 'bookmarks', 'bookmark_write'];

export function validateFixture(fixture, now = Date.now()) {
  if (fixture.schema_version !== 1 || !Number.isFinite(Date.parse(fixture.expires_at)) || Date.parse(fixture.expires_at) - now < 6 * 3600_000) {
    throw new Error('Fixture schema must be 1 and session validity must exceed six hours');
  }
  if (!fixture.users?.length || !fixture.news?.length || !fixture.podcast_ids?.length || !fixture.search_queries?.length) {
    throw new Error('Fixture requires users, news, podcasts and search queries');
  }
  if (!fixture.users.every(user => typeof user.id === 'string' && typeof user.cookie === 'string' && user.cookie.length > 0 && !/[\r\n]/.test(user.cookie))) {
    throw new Error('Fixture user IDs and signed Cookie headers are required');
  }
  if (!fixture.news.every(article => typeof article.news_id === 'string' && typeof article.category === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(article.date) && ['AM', 'PM'].includes(article.slot))) {
    throw new Error('Fixture news identifiers and filters are invalid');
  }
  return fixture;
}

export function requestFor(iteration, fixture) {
  // 37 is coprime with 100: every 100 arrivals have the exact fixed mix.
  const bucket = (iteration * 37) % 100;
  const endpoint = bucket < 40 ? 'news' : bucket < 60 ? 'detail' : bucket < 65 ? 'headlines' : bucket < 75 ? 'podcasts' : bucket < 80 ? 'search' : bucket < 90 ? 'me' : bucket < 95 ? 'bookmarks' : 'bookmark_write';
  const user = fixture.users[(iteration * 7919) % fixture.users.length];
  const hot = iteration % 4 === 0;
  const article = fixture.news[(iteration * 104729) % (hot ? Math.min(20, fixture.news.length) : fixture.news.length)];
  const filter = `category=${encodeURIComponent(article.category)}&date=${article.date}&slot=${article.slot}&limit=20`;
  const request = {endpoint, method: 'GET', path: '', user_id: user.id, cookie: null, article, hot};
  switch (endpoint) {
    case 'news': request.path = `/v1/news?${filter}`; break;
    case 'detail': request.path = `/v1/news/${encodeURIComponent(article.news_id)}`; break;
    case 'headlines': request.path = `/v1/headlines?${filter}`; break;
    case 'podcasts': request.path = `/v1/podcasts?date=${article.date}&slot=${article.slot}&limit=20`; break;
    case 'search': request.path = `/v1/search?q=${encodeURIComponent(fixture.search_queries[iteration % fixture.search_queries.length])}&limit=20`; break;
    case 'me': request.path = '/v1/me'; request.cookie = user.cookie; break;
    case 'bookmarks': request.path = '/v1/me/bookmarks?limit=20'; request.cookie = user.cookie; break;
    case 'bookmark_write':
      request.path = `/v1/me/bookmarks/${encodeURIComponent(article.news_id)}`;
      request.method = Math.floor(iteration / 100) % 2 === 0 ? 'PUT' : 'DELETE';
      request.cookie = user.cookie;
      break;
  }
  return request;
}

export function responseMatches(request, status, body) {
  if (status !== 200 || body === null || typeof body !== 'object') return false;
  if (request.endpoint === 'me') return body.user?.id === request.user_id && typeof body.session?.id === 'string';
  if (request.endpoint === 'bookmark_write') return body.saved === (request.method === 'PUT');
  if (request.endpoint === 'detail') return body.news_id === request.article.news_id && typeof body.title === 'string' && typeof body.content === 'string';
  if (!Array.isArray(body.items) || !(body.next_cursor === null || typeof body.next_cursor === 'string') || body.items.length > 20) return false;
  if (request.endpoint === 'bookmarks') return body.items.every(item => typeof item.news_id === 'string' && typeof item.title === 'string');
  if (body.items.length === 0) return false;
  switch (request.endpoint) {
    case 'news': return body.items.every(item => typeof item.news_id === 'string' && typeof item.title === 'string' && item.category === request.article.category && item.date === request.article.date && item.slot === request.article.slot);
    case 'headlines': return body.items.every(item => Array.isArray(item.items) && item.items.length > 0 && item.category === request.article.category && item.date === request.article.date && item.slot === request.article.slot && Number.isInteger(item.version));
    case 'podcasts': return body.items.every(item => typeof item.id === 'string' && typeof item.script === 'string' && /^https:\/\//.test(item.audio_url) && item.date === request.article.date && item.slot === request.article.slot && Number.isInteger(item.version));
    case 'search': return body.items.every(item => typeof item.news_id === 'string' && typeof item.title === 'string');
    default: return false;
  }
}
