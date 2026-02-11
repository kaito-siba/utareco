export const RECORDING_STATUSES = ['draft', 'analyzed', 'linked'] as const;

export type RecordingStatus = (typeof RECORDING_STATUSES)[number];

export const LINK_DECISIONS = ['user', 'auto'] as const;

export type LinkDecision = (typeof LINK_DECISIONS)[number];

export const DEFAULT_SUGGESTION_LIMIT = 5;
