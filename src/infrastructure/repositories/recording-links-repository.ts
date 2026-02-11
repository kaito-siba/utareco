import type { RecordingLink } from '../../domain';
import type { SqliteDatabase } from '../db';
import { mapRecordingLinkRow } from './helpers';

interface RecordingLinkQueryRow {
  recording_id: string;
  song_id: string;
  confidence: number;
  decided_by: string;
  decided_at: string;
}

export interface RecordingLinksRepository {
  upsert(link: RecordingLink): Promise<void>;
  findByRecordingId(recordingId: string): Promise<RecordingLink | null>;
  listBySongId(songId: string): Promise<readonly RecordingLink[]>;
  deleteByRecordingId(recordingId: string): Promise<void>;
}

export class SqliteRecordingLinksRepository
  implements RecordingLinksRepository
{
  public constructor(private readonly database: SqliteDatabase) {}

  public async upsert(link: RecordingLink): Promise<void> {
    await this.database.runAsync(
      `
      INSERT INTO recording_links (
        recording_id,
        song_id,
        confidence,
        decided_by,
        decided_at
      )
      VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(recording_id) DO UPDATE SET
        song_id = excluded.song_id,
        confidence = excluded.confidence,
        decided_by = excluded.decided_by,
        decided_at = excluded.decided_at
      `,
      [
        link.recordingId,
        link.songId,
        link.confidence,
        link.decidedBy,
        link.decidedAt,
      ],
    );
  }

  public async findByRecordingId(
    recordingId: string,
  ): Promise<RecordingLink | null> {
    const row = await this.database.getFirstAsync<RecordingLinkQueryRow>(
      `
      SELECT recording_id, song_id, confidence, decided_by, decided_at
      FROM recording_links
      WHERE recording_id = ?
      `,
      [recordingId],
    );

    return row ? mapRecordingLinkRow(row) : null;
  }

  public async listBySongId(songId: string): Promise<readonly RecordingLink[]> {
    const rows = await this.database.getAllAsync<RecordingLinkQueryRow>(
      `
      SELECT recording_id, song_id, confidence, decided_by, decided_at
      FROM recording_links
      WHERE song_id = ?
      ORDER BY decided_at DESC, recording_id ASC
      `,
      [songId],
    );

    return rows.map(mapRecordingLinkRow);
  }

  public async deleteByRecordingId(recordingId: string): Promise<void> {
    await this.database.runAsync(
      'DELETE FROM recording_links WHERE recording_id = ?',
      [recordingId],
    );
  }
}
