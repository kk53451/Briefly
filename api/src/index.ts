import { serve } from '@hono/node-server';
import { readConfig } from './config.js';
import { openDatabase, migrateApp } from './db.js';
import { createAuth } from './auth.js';
import { createApp } from './app.js';

const config = readConfig();
const db = openDatabase(config.DATABASE_PATH);
const auth = await createAuth(db, config);
migrateApp(db);
const app = createApp(db, auth, config);
const server = serve({ fetch: app.fetch, hostname: config.HOST, port: config.PORT }, () => {
  console.info(`Briefly API listening on ${config.HOST}:${config.PORT}`);
});
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => server.close(() => { db.close(); process.exit(0); }));
}
