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
