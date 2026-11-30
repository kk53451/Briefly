import { z } from 'zod';

const configSchema = z.object({
  HOST: z.string().default('127.0.0.1'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  DATABASE_PATH: z.string().min(1).default('./data/briefly.sqlite'),
  BETTER_AUTH_URL: z.url(),
  BETTER_AUTH_SECRET: z.string().min(32).refine(v => !v.startsWith('replace-'), 'Set an independent random auth secret'),
  RUNNER_TOKEN: z.string().min(32).refine(v => !v.startsWith('replace-'), 'Set an independent random runner token'),
  TRUSTED_ORIGINS: z.string().default(''),
  AUDIO_ORIGINS: z.string().default(''),
  RADIO_CATALOG_PATH: z.string().min(1).optional(),
  YOUTUBE_DATA_API_KEY: z.string().trim().optional(),
  GOOGLE_CLIENT_ID: z.string().optional(), GOOGLE_CLIENT_SECRET: z.string().optional(),
  KAKAO_CLIENT_ID: z.string().optional(), KAKAO_CLIENT_SECRET: z.string().optional(),
});

export function readConfig(env: NodeJS.ProcessEnv = process.env) {
  const input = configSchema.parse(env);
  const base = new URL(input.BETTER_AUTH_URL);
  if (base.protocol !== 'https:' && !['localhost', '127.0.0.1', '[::1]'].includes(base.hostname)) {
    throw new Error('Public BETTER_AUTH_URL must use HTTPS');
  }
  if (input.RUNNER_TOKEN === input.BETTER_AUTH_SECRET) throw new Error('Use independent auth and runner secrets');
  return {
    ...input,
    trustedOrigins: [...new Set([base.origin, ...input.TRUSTED_ORIGINS.split(',').map(v => v.trim()).filter(Boolean)])],
    audioOrigins: input.AUDIO_ORIGINS.split(',').map(v => v.trim()).filter(Boolean).map(v => {
      const url = new URL(v);
      if (url.protocol !== 'https:') throw new Error('AUDIO_ORIGINS must use HTTPS');
      return url.origin;
    }),
  };
}
export type Config = ReturnType<typeof readConfig>;
