export const CREATE_TABLE_STATEMENTS = [
  `
  CREATE TABLE IF NOT EXISTS songs (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    artist TEXT,
    duration_sec INTEGER,
    created_at TEXT NOT NULL
  )
  `,
  `
  CREATE TABLE IF NOT EXISTS recordings (
    id TEXT PRIMARY KEY,
    file_uri TEXT NOT NULL,
    duration_sec INTEGER NOT NULL,
    recorded_at TEXT NOT NULL,
    status TEXT NOT NULL
  )
  `,
  `
  CREATE TABLE IF NOT EXISTS recording_features (
    recording_id TEXT PRIMARY KEY,
    feature_json TEXT NOT NULL,
    feature_version TEXT NOT NULL,
    FOREIGN KEY(recording_id) REFERENCES recordings(id) ON DELETE CASCADE
  )
  `,
  `
  CREATE TABLE IF NOT EXISTS similarity_suggestions (
    recording_id TEXT NOT NULL,
    song_id TEXT NOT NULL,
    score REAL NOT NULL,
    rank INTEGER NOT NULL,
    feature_version TEXT NOT NULL,
    PRIMARY KEY(recording_id, song_id, feature_version),
    FOREIGN KEY(recording_id) REFERENCES recordings(id) ON DELETE CASCADE,
    FOREIGN KEY(song_id) REFERENCES songs(id) ON DELETE CASCADE
  )
  `,
  `
  CREATE TABLE IF NOT EXISTS recording_links (
    recording_id TEXT PRIMARY KEY,
    song_id TEXT NOT NULL,
    confidence REAL NOT NULL,
    decided_by TEXT NOT NULL,
    decided_at TEXT NOT NULL,
    FOREIGN KEY(recording_id) REFERENCES recordings(id) ON DELETE CASCADE,
    FOREIGN KEY(song_id) REFERENCES songs(id) ON DELETE CASCADE
  )
  `,
] as const;

export const CREATE_INDEX_STATEMENTS = [
  'CREATE INDEX IF NOT EXISTS idx_songs_title ON songs(title)',
  'CREATE INDEX IF NOT EXISTS idx_recordings_recorded_at ON recordings(recorded_at)',
  'CREATE INDEX IF NOT EXISTS idx_similarity_recording_rank ON similarity_suggestions(recording_id, rank)',
] as const;

export const SQLITE_SCHEMA_STATEMENTS = [
  ...CREATE_TABLE_STATEMENTS,
  ...CREATE_INDEX_STATEMENTS,
] as const;
