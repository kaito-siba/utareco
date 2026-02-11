import type { Song } from '../../domain';
import type { SqliteDatabase } from '../db';
import { mapSongRow, toNullable } from './helpers';

interface SongQueryRow {
  id: string;
  title: string;
  artist: string | null;
  duration_sec: number | null;
  created_at: string;
}

export interface SongsRepository {
  insert(song: Song): Promise<void>;
  upsert(song: Song): Promise<void>;
  findById(songId: string): Promise<Song | null>;
  listAll(): Promise<readonly Song[]>;
  searchByTitle(titleKeyword: string, limit?: number): Promise<readonly Song[]>;
  deleteById(songId: string): Promise<void>;
}

const normalizeLimit = (
  limit: number | undefined,
  fallback: number,
): number => {
  const safeLimit = Math.floor(limit ?? fallback);
  return Math.max(1, safeLimit);
};

export class SqliteSongsRepository implements SongsRepository {
  public constructor(private readonly database: SqliteDatabase) {}

  public async insert(song: Song): Promise<void> {
    await this.database.runAsync(
      `
      INSERT INTO songs (id, title, artist, duration_sec, created_at)
      VALUES (?, ?, ?, ?, ?)
      `,
      [
        song.id,
        song.title,
        toNullable(song.artist),
        toNullable(song.durationSec),
        song.createdAt,
      ],
    );
  }

  public async upsert(song: Song): Promise<void> {
    await this.database.runAsync(
      `
      INSERT INTO songs (id, title, artist, duration_sec, created_at)
      VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        title = excluded.title,
        artist = excluded.artist,
        duration_sec = excluded.duration_sec,
        created_at = excluded.created_at
      `,
      [
        song.id,
        song.title,
        toNullable(song.artist),
        toNullable(song.durationSec),
        song.createdAt,
      ],
    );
  }

  public async findById(songId: string): Promise<Song | null> {
    const row = await this.database.getFirstAsync<SongQueryRow>(
      `
      SELECT id, title, artist, duration_sec, created_at
      FROM songs
      WHERE id = ?
      `,
      [songId],
    );

    return row ? mapSongRow(row) : null;
  }

  public async listAll(): Promise<readonly Song[]> {
    const rows = await this.database.getAllAsync<SongQueryRow>(
      `
      SELECT id, title, artist, duration_sec, created_at
      FROM songs
      ORDER BY created_at DESC, id ASC
      `,
    );

    return rows.map(mapSongRow);
  }

  public async searchByTitle(
    titleKeyword: string,
    limit?: number,
  ): Promise<readonly Song[]> {
    const rows = await this.database.getAllAsync<SongQueryRow>(
      `
      SELECT id, title, artist, duration_sec, created_at
      FROM songs
      WHERE title LIKE ?
      ORDER BY title ASC, id ASC
      LIMIT ?
      `,
      [`%${titleKeyword}%`, normalizeLimit(limit, 20)],
    );

    return rows.map(mapSongRow);
  }

  public async deleteById(songId: string): Promise<void> {
    await this.database.runAsync('DELETE FROM songs WHERE id = ?', [songId]);
  }
}
