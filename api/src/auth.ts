import { betterAuth } from 'better-auth';
import { getMigrations } from 'better-auth/db/migration';
import type { Config } from './config.js';
import type { Db } from './db.js';

export async function createAuth(db: Db, config: Config) {
  const auth = betterAuth({
    database: db,
    baseURL: config.BETTER_AUTH_URL,
    secret: config.BETTER_AUTH_SECRET,
    trustedOrigins: config.trustedOrigins,
    emailAndPassword: { enabled: false },
    socialProviders: {
      ...(config.GOOGLE_CLIENT_ID && config.GOOGLE_CLIENT_SECRET ? {
        google: { clientId: config.GOOGLE_CLIENT_ID, clientSecret: config.GOOGLE_CLIENT_SECRET },
      } : {}),
      ...(config.KAKAO_CLIENT_ID && config.KAKAO_CLIENT_SECRET ? {
        kakao: { clientId: config.KAKAO_CLIENT_ID, clientSecret: config.KAKAO_CLIENT_SECRET },
      } : {}),
    },
    session: { expiresIn: 86400, updateAge: 3600, cookieCache: { enabled: false } },
  });
  const migration = await getMigrations(auth.options);
  await migration.runMigrations();
  return auth;
}
export type Auth = Awaited<ReturnType<typeof createAuth>>;
