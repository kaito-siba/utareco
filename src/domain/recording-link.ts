import type { LinkDecision } from '../shared';

export interface RecordingLink {
  recordingId: string;
  songId: string;
  confidence: number;
  decidedBy: LinkDecision;
  decidedAt: string;
}
