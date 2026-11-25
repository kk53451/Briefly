CREATE TABLE IF NOT EXISTS radio_programs (
  channel TEXT NOT NULL, date TEXT NOT NULL, slot TEXT NOT NULL, format TEXT NOT NULL,
  title TEXT NOT NULL, audio_url TEXT NOT NULL, duration_ms INTEGER NOT NULL,
  PRIMARY KEY(channel,date,slot,format)
);
PRAGMA user_version = 2;
