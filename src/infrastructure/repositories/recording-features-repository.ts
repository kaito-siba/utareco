import type { RecordingFeature } from '../../domain';
import type { SqliteDatabase } from '../db';
import { mapRecordingFeatureRow, serializeFeatureVector } from './helpers';

interface RecordingFeatureQueryRow {
  recording_id: string;
  feature_json: string;
  feature_version: string;
}

export interface RecordingFeaturesRepository {
  upsert(feature: RecordingFeature): Promise<void>;
  findByRecordingId(recordingId: string): Promise<RecordingFeature | null>;
  deleteByRecordingId(recordingId: string): Promise<void>;
}

export class SqliteRecordingFeaturesRepository
  implements RecordingFeaturesRepository
{
  public constructor(private readonly database: SqliteDatabase) {}

  public async upsert(feature: RecordingFeature): Promise<void> {
    await this.database.runAsync(
      `
      INSERT INTO recording_features (recording_id, feature_json, feature_version)
      VALUES (?, ?, ?)
      ON CONFLICT(recording_id) DO UPDATE SET
        feature_json = excluded.feature_json,
        feature_version = excluded.feature_version
      `,
      [
        feature.recordingId,
        serializeFeatureVector(feature.feature),
        feature.featureVersion,
      ],
    );
  }

  public async findByRecordingId(
    recordingId: string,
  ): Promise<RecordingFeature | null> {
    const row = await this.database.getFirstAsync<RecordingFeatureQueryRow>(
      `
      SELECT recording_id, feature_json, feature_version
      FROM recording_features
      WHERE recording_id = ?
      `,
      [recordingId],
    );

    return row ? mapRecordingFeatureRow(row) : null;
  }

  public async deleteByRecordingId(recordingId: string): Promise<void> {
    await this.database.runAsync(
      'DELETE FROM recording_features WHERE recording_id = ?',
      [recordingId],
    );
  }
}
