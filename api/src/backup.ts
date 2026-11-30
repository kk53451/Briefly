import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import Database from 'better-sqlite3';
import { openDatabase, type Db } from './db.js';

function counts(db: Db) {
  const tables = ['user', 'session', 'news_cards', 'headlines', 'podcasts', 'bookmarks', 'jobs', 'publications'];
  if (Number(db.pragma('user_version', { simple: true })) >= 2) tables.push('radio_programs');
  return Object.fromEntries(tables.map(table => [table, (db.prepare(`SELECT count(*) AS n FROM "${table}"`).get() as { n: number }).n]));
}

export async function backupAndVerify(db: Db, output: string) {
  if (existsSync(output)) throw new Error('Backup destination must be a new path');
  db.exec('BEGIN');
  try {
    const originalCounts = counts(db);
    const articles = db.prepare('SELECT news_id,title FROM news_cards ORDER BY news_id LIMIT 20').all();
    await db.backup(output);
    const restored = new Database(output, { readonly: true });
    try {
      const integrity = restored.pragma('integrity_check', { simple: true });
      if (integrity !== 'ok' || JSON.stringify(counts(restored)) !== JSON.stringify(originalCounts)
        || JSON.stringify(restored.prepare('SELECT news_id,title FROM news_cards ORDER BY news_id LIMIT 20').all()) !== JSON.stringify(articles)) {
        throw new Error('Backup restoration verification failed');
      }
      return { integrity, counts: originalCounts, restored_query_match: true };
    } finally { restored.close(); }
  } finally { db.exec('ROLLBACK'); }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const source = process.env.DATABASE_PATH ?? './data/briefly.sqlite';
  const output = process.argv[2];
  if (!output) throw new Error('Usage: npm run backup -- <new-backup-path>');
  const db = openDatabase(source);
  try { console.info(JSON.stringify(await backupAndVerify(db, output))); }
  finally { db.close(); }
}
