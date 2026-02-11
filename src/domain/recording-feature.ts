export type FeatureVector = Record<string, number>;

export interface RecordingFeature {
  recordingId: string;
  feature: FeatureVector;
  featureVersion: string;
}
