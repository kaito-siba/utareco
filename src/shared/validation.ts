import {
  LINK_DECISIONS,
  type LinkDecision,
  RECORDING_STATUSES,
  type RecordingStatus,
} from './constants';

export const isRecordingStatus = (value: string): value is RecordingStatus => {
  return (RECORDING_STATUSES as readonly string[]).includes(value);
};

export const isLinkDecision = (value: string): value is LinkDecision => {
  return (LINK_DECISIONS as readonly string[]).includes(value);
};
