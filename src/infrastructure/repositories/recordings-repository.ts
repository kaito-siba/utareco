import type { Recording } from '../../domain';
import type { RecordingStatus } from '../../shared';
import type { SqliteDatabase } from '../db';
import { mapRecordingRow } from './helpers';

interface RecordingQueryRow {
  id: string;
  file_uri: string;
  duration_sec: number;
  recorded_at: string;
  status: string;
}

export interface RecordingsRepository {
  insert(recording: Recording): Promise<void>;
  findById(recordingId: string): Promise<Recording | null>;
  listRecent(limit?: number): Promise<readonly Recording[]>;
  listBySongId(songId: string): Promise<readonly Recording[]>;
  updateStatus(recordingId: string, status: RecordingStatus): Promise<void>;
  deleteById(recordingId: string): Promise<void>;
}

const normalizeLimit = (
  limit: number | undefined,
  fallback: number,
): number => {
  const safeLimit = Math.floor(limit ?? fallback);
  return Math.max(1, safeLimit);
};

export class SqliteRecordingsRepository implements RecordingsRepository {
  public constructor(private readonly database: SqliteDatabase) {}

  public async insert(recording: Recording): Promise<void> {
    await this.database.runAsync(
      `
      INSERT INTO recordings (id, file_uri, duration_sec, recorded_at, status)
      VALUES (?, ?, ?, ?, ?)
      `,
      [
        recording.id,
        recording.fileUri,
        recording.durationSec,
        recording.recordedAt,
        recording.status,
      ],
    );
  }

  public async findById(recordingId: string): Promise<Recording | null> {
    const row = await this.database.getFirstAsync<RecordingQueryRow>(
      `
      SELECT id, file_uri, duration_sec, recorded_at, status
      FROM recordings
      WHERE id = ?
      `,
      [recordingId],
    );

    return row ? mapRecordingRow(row) : null;
  }

  public async listRecent(limit?: number): Promise<readonly Recording[]> {
    const rows = await this.database.getAllAsync<RecordingQueryRow>(
      `
      SELECT id, file_uri, duration_sec, recorded_at, status
      FROM recordings
      ORDER BY recorded_at DESC, id ASC
      LIMIT ?
      `,
      [normalizeLimit(limit, 50)],
    );

    return rows.map(mapRecordingRow);
  }

  public async listBySongId(songId: string): Promise<readonly Recording[]> {
    const rows = await this.database.getAllAsync<RecordingQueryRow>(
      `
      SELECT r.id, r.file_uri, r.duration_sec, r.recorded_at, r.status
      FROM recordings AS r
      INNER JOIN recording_links AS l
        ON l.recording_id = r.id
      WHERE l.song_id = ?
      ORDER BY r.recorded_at DESC, r.id ASC
      `,
      [songId],
    );

    return rows.map(mapRecordingRow);
  }

  public async updateStatus(
    recordingId: string,
    status: RecordingStatus,
  ): Promise<void> {
    await this.database.runAsync(
      'UPDATE recordings SET status = ? WHERE id = ?',
      [status, recordingId],
    );
  }

  public async deleteById(recordingId: string): Promise<void> {
    await this.database.runAsync('DELETE FROM recordings WHERE id = ?', [
      recordingId,
    ]);
  }
}
