import type { RecordingStatus } from '../shared';

export interface Recording {
  id: string;
  fileUri: string;
  durationSec: number;
  recordedAt: string;
  status: RecordingStatus;
}
