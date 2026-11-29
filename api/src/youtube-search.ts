import type { Handler } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { z } from 'zod';

const search = z.strictObject({
  q: z.string().trim().min(1).max(160),
  license: z.enum(['any', 'creativeCommon']).default('any'),
});
const thumbnail = z.object({ url: z.url({ protocol: /^https$/ }) });
const response = z.object({ items: z.array(z.object({
  id: z.object({ videoId: z.string().regex(/^[\w-]{11}$/) }),
  snippet: z.object({
    title: z.string(), channelTitle: z.string(),
    thumbnails: z.object({ medium: thumbnail.optional(), default: thumbnail }),
  }),
})) });
type Item = { videoId: string; title: string; channelTitle: string; thumbnailUrl: string };

export function youtubeSearch(apiKey: string | undefined, fetchYoutube: typeof fetch): Handler {
  const cached = new Map<string, { items: Item[]; expires: number }>();
  const pending = new Map<string, Promise<Item[]>>();

  async function load(params: URLSearchParams, key: string): Promise<Item[]> {
    const signal = AbortSignal.timeout(6000);
    try {
      const result = await fetchYoutube('https://www.googleapis.com/youtube/v3/search?' + params, {
        headers: { 'X-Goog-Api-Key': key }, signal, redirect: 'error',
      });
      if (!result.ok) {
        const body = result.status === 403 ? await result.json() : undefined;
        const quota = result.status === 429 || z.object({ error: z.object({ errors: z.array(
          z.object({ reason: z.string() }),
        ) }) }).safeParse(body).data?.error.errors.some(e =>
          ['quotaExceeded', 'dailyLimitExceeded', 'rateLimitExceeded', 'userRateLimitExceeded'].includes(e.reason));
        if (quota) throw new HTTPException(429, { message: 'youtube_search_quota' });
        throw new HTTPException(502, { message: 'youtube_search_failed' });
      }
      return response.parse(await result.json()).items.map(({ id, snippet }) => ({
        videoId: id.videoId, title: snippet.title, channelTitle: snippet.channelTitle,
        thumbnailUrl: (snippet.thumbnails.medium ?? snippet.thumbnails.default).url,
      }));
    } catch (error) {
      if (error instanceof HTTPException) throw error;
      throw new HTTPException(signal.aborted ? 504 : 502, { message: 'youtube_search_failed' });
    }
  }

  return async c => {
    const { q, license } = search.parse(c.req.query());
    if (!apiKey) throw new HTTPException(503, { message: 'youtube_search_unavailable' });
    const params = new URLSearchParams({ q, videoLicense: license, part: 'snippet', type: 'video',
      regionCode: 'KR', relevanceLanguage: 'ko', order: 'relevance', maxResults: '10',
      fields: 'items(id/videoId,snippet(title,channelTitle,thumbnails(default/url,medium/url)))',
    });
    const key = params.toString();
    const hit = cached.get(key);
    if (hit && hit.expires > Date.now()) return c.json({ items: hit.items });
    let lookup = pending.get(key);
    if (!lookup) {
      if (pending.size >= 16) throw new HTTPException(429, { message: 'youtube_search_quota' });
      lookup = load(params, apiKey).then(items => {
        cached.delete(key);
        if (cached.size >= 128) cached.delete(cached.keys().next().value!);
        cached.set(key, { items, expires: Date.now() + 5 * 60_000 });
        setTimeout(() => {
          const entry = cached.get(key);
          if (entry && entry.expires <= Date.now()) cached.delete(key);
        }, 5 * 60_000).unref();
        return items;
      }).finally(() => pending.delete(key));
      pending.set(key, lookup);
    }
    return c.json({ items: await lookup });
  };
}
