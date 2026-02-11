import type { SimilaritySuggestion } from '../../domain';
import { runInTransaction, type SqliteDatabase } from '../db';
import { mapSimilaritySuggestionRow } from './helpers';

interface SimilaritySuggestionQueryRow {
  recording_id: string;
  song_id: string;
  score: number;
  rank: number;
  feature_version: string;
}

export interface SimilaritySuggestionsRepository {
  replaceForRecording(
    recordingId: string,
    suggestions: readonly SimilaritySuggestion[],
  ): Promise<void>;
  listByRecordingId(
    recordingId: string,
    limit?: number,
  ): Promise<readonly SimilaritySuggestion[]>;
  deleteByRecordingId(recordingId: string): Promise<void>;
}

const normalizeLimit = (
  limit: number | undefined,
  fallback: number,
): number => {
  const safeLimit = Math.floor(limit ?? fallback);
  return Math.max(1, safeLimit);
};

export class SqliteSimilaritySuggestionsRepository
  implements SimilaritySuggestionsRepository
{
  public constructor(private readonly database: SqliteDatabase) {}

  public async replaceForRecording(
    recordingId: string,
    suggestions: readonly SimilaritySuggestion[],
  ): Promise<void> {
    await runInTransaction(this.database, async () => {
      await this.database.runAsync(
        'DELETE FROM similarity_suggestions WHERE recording_id = ?',
        [recordingId],
      );

      for (const suggestion of suggestions) {
        await this.database.runAsync(
          `
          INSERT INTO similarity_suggestions (
            recording_id,
            song_id,
            score,
            rank,
            feature_version
          )
          VALUES (?, ?, ?, ?, ?)
          `,
          [
            suggestion.recordingId,
            suggestion.songId,
            suggestion.score,
            suggestion.rank,
            suggestion.featureVersion,
          ],
        );
      }
    });
  }

  public async listByRecordingId(
    recordingId: string,
    limit?: number,
  ): Promise<readonly SimilaritySuggestion[]> {
    const rows = await this.database.getAllAsync<SimilaritySuggestionQueryRow>(
      `
      SELECT recording_id, song_id, score, rank, feature_version
      FROM similarity_suggestions
      WHERE recording_id = ?
      ORDER BY rank ASC, score DESC, song_id ASC
      LIMIT ?
      `,
      [recordingId, normalizeLimit(limit, 5)],
    );

    return rows.map(mapSimilaritySuggestionRow);
  }

  public async deleteByRecordingId(recordingId: string): Promise<void> {
    await this.database.runAsync(
      'DELETE FROM similarity_suggestions WHERE recording_id = ?',
      [recordingId],
    );
  }
}
