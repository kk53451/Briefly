import { z } from 'zod';

export const day = z.iso.date();
export const slot = z.enum(['AM', 'PM']);
const short = z.string().min(1).max(160);
const nullableText = z.string().max(2000).nullable().default(null);
export const article = z.object({
  news_id: short, rank: z.number().int().min(1).max(1000),
  cluster_size: z.number().int().min(0).max(1000000), title: z.string().min(1).max(500),
  images: nullableText, hero_image: nullableText, provider_link_page: nullableText,
  provider: z.string().max(200).nullable().default(null), byline: nullableText,
  published_at: z.iso.datetime({ offset: true }).nullable().default(null),
  hilight: z.string().max(1000).nullable().default(null),
  content: z.string().max(20000).nullable().default(null),
  keywords: z.array(z.string().max(100)).max(30).default([]),
  collected_at: z.iso.datetime({ offset: true }).optional(),
});
export const headline = z.object({
  topic_id: z.union([z.string().max(160), z.number()]).default(0),
  headline: z.string().min(1).max(1000), summary: z.string().max(5000).default(''),
  cluster_size: z.number().int().min(0).default(0),
  representative_news_id: z.string().max(2000).default(''),
  representative_title: z.string().max(1000).default(''),
  representative_image: z.string().max(2000).default(''),
  representative_hero_image: z.string().max(2000).default(''),
  representative_press: z.string().max(200).default(''),
  keywords: z.array(z.string().max(100)).max(30).default([]),
});
const publication = z.object({
  publication_id: short, date: day, slot, version: z.number().int().min(1),
});
export const feedPublication = publication.extend({
  category: z.string().regex(/^[a-z][a-z_]{0,39}$/),
  news: z.array(article).min(1).max(100), headlines: z.array(headline).max(20),
}).refine(v => new Set(v.news.map(n => n.news_id)).size === v.news.length, 'Duplicate article IDs')
  .refine(v => new Set(v.news.map(n => n.rank)).size === v.news.length, 'Duplicate ranks');
export const podcastPublication = publication.extend({
  script: z.string().min(1).max(200000), audio_url: z.url(),
  title: z.string().max(1000).nullable().default(null),
  covered_keywords: z.array(z.array(z.string().min(1).max(100)).max(30)).max(100).default([]),
  duration_sec: z.number().int().min(1).max(86400).nullable().default(null),
});
const radioDuration = z.number().int().min(1000).max(86_400_000);
const radioText = z.string().refine(value => value.trim().length > 0);
const radioUri = z.string().refine(value => {
  if (/[\s\\]/u.test(value)) return false;
  try {
    const decoded = decodeURIComponent(value);
    if (value.startsWith('asset:///')) {
      return !/[?#\\]/u.test(decoded) &&
        decoded.slice('asset:///'.length).split('/').every(part => part && part !== '.' && part !== '..');
    }
    const url = new URL(value);
    return /^https:\/\/[^/]/.test(value) && Boolean(url.hostname) && !url.username && !url.password;
  } catch {
    return false;
  }
});
const radioClip = z.object({
  id: radioText, title: radioText, uri: radioUri, startMs: z.number().int().nonnegative().optional(),
  durationMs: radioDuration,
});
const radioChannel = z.object({
  id: radioText.refine(id => !id.includes(':')), title: radioText,
  programs: z.array(radioClip).min(1).refine(items => new Set(items.map(item => item.id)).size === items.length),
  defaultTrackIds: z.array(radioText).min(1),
});
const radioTrack = radioClip.extend({ artist: radioText, version: radioText, credit: radioText, sourceUrl: z.string(),
  licenseUrl: z.string(), requestAllowed: z.boolean(), youtubeIds: z.array(z.string().regex(/^[a-zA-Z0-9_-]{11}$/)) });
export const radioCatalog = z.object({ channels: z.array(radioChannel).min(1), tracks: z.array(radioTrack).min(1) })
  .refine(catalog => {
    const trackIds = new Set(catalog.tracks.map(track => track.id));
    const youtubeIds = catalog.tracks.flatMap(track => track.youtubeIds);
    return trackIds.size === catalog.tracks.length && new Set(youtubeIds).size === youtubeIds.length &&
      new Set(catalog.channels.map(channel => channel.id)).size === catalog.channels.length &&
      catalog.channels.every(channel => channel.defaultTrackIds.every(id => trackIds.has(id)));
  }, 'Radio channel, track or recording references are invalid');
export const radioPublication = publication.extend({
  channel: z.string().regex(/^[a-z][a-z0-9_-]{0,39}$/),
  format: z.enum(['news', 'opinion']),
  title: short.refine(value => value.trim().length > 0), audio_url: radioUri, duration_ms: radioDuration,
  qc: z.object({
    decoded: z.literal(true), broadcast_ready: z.literal(true),
    source_fidelity: z.number().int().min(4).max(5), sha256: z.string().regex(/^[0-9a-f]{64}$/),
  }),
});
export const enqueue = z.object({ kind: z.literal('scheduled_batch'), date: day, slot });
export const claim = z.object({ runner_id: short });
export const complete = claim.extend({
  status: z.enum(['succeeded', 'failed']), result: z.record(z.string(), z.unknown()).default({}),
});
export const listQuery = z.object({
  category: z.string().regex(/^[a-z][a-z_]{0,39}$/).optional(),
  date: day.optional(), slot: slot.optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  cursor: z.string().max(32).optional(),
});
