import Database from 'better-sqlite3';
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname } from 'node:path';

export function openDatabase(path: string) {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
  const db = new Database(path);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  db.pragma('busy_timeout = 5000');
  return db;
}

export function migrateApp(db: Database.Database) {
  db.exec(readFileSync(new URL('../migrations/001-pilot.sql', import.meta.url), 'utf8'));
  db.exec(readFileSync(new URL('../migrations/002-radio.sql', import.meta.url), 'utf8'));
}
export type Db = Database.Database;
