import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useRecordTabModel } from '../_hooks/useRecordTabModel';

const ActionButton = ({
  label,
  onPress,
  disabled = false,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) => {
  return (
    <Pressable
      accessibilityRole="button"
      style={[styles.button, disabled && styles.buttonDisabled]}
      onPress={onPress}
      disabled={disabled}
    >
      <Text style={styles.buttonLabel}>{label}</Text>
    </Pressable>
  );
};

export default function RecordTabScreen() {
  const { viewModel, actions } = useRecordTabModel();

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.pageTitle}>録音</Text>

      <ActionButton
        label={viewModel.isRecording ? '録音を停止' : '録音を開始'}
        onPress={
          viewModel.isRecording ? actions.stopRecording : actions.startRecording
        }
      />

      <View style={styles.block}>
        <Text style={styles.blockTitle}>直近録音</Text>
        <Text style={styles.bodyText}>
          {viewModel.latestRecordingId
            ? `ID: ${viewModel.latestRecordingId}`
            : '録音はまだありません'}
        </Text>
        {viewModel.latestRecordingId ? (
          <>
            <Text style={styles.bodyText}>
              長さ: {viewModel.latestRecordingDurationSec ?? '-'}秒
            </Text>
            <Text style={styles.bodyText}>
              状態: {viewModel.latestRecordingStatus ?? '-'}
            </Text>
          </>
        ) : null}
      </View>

      <View style={styles.block}>
        <Text style={styles.blockTitle}>録音候補</Text>
        {viewModel.candidates.length === 0 ? (
          <Text style={styles.bodyText}>候補はまだありません</Text>
        ) : (
          viewModel.candidates.map((candidate) => (
            <View key={candidate.songId} style={styles.candidateCard}>
              <Text style={styles.candidateTitle}>{candidate.title}</Text>
              <Text style={styles.bodyText}>
                {candidate.artist
                  ? `アーティスト: ${candidate.artist}`
                  : 'アーティスト: -'}
              </Text>
              <Text style={styles.bodyText}>
                ランク: {candidate.rank} / 類似度: {candidate.score}
              </Text>
              <ActionButton
                label="この曲でリンク確定"
                onPress={() => actions.confirmLink(candidate.songId)}
                disabled={!viewModel.latestRecordingId}
              />
            </View>
          ))
        )}
      </View>

      <View style={styles.block}>
        <Text style={styles.blockTitle}>リンク確定</Text>
        <Text style={styles.bodyText}>
          {viewModel.linkedSongTitle
            ? `確定済み: ${viewModel.linkedSongTitle}`
            : '未確定'}
        </Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 16,
    padding: 16,
  },
  pageTitle: {
    fontSize: 24,
    fontWeight: '700',
  },
  block: {
    borderColor: '#d0d7de',
    borderRadius: 10,
    borderWidth: 1,
    gap: 8,
    padding: 12,
  },
  blockTitle: {
    fontSize: 18,
    fontWeight: '600',
  },
  bodyText: {
    color: '#475569',
    fontSize: 14,
  },
  candidateCard: {
    borderColor: '#e2e8f0',
    borderRadius: 8,
    borderWidth: 1,
    gap: 6,
    padding: 10,
  },
  candidateTitle: {
    fontSize: 16,
    fontWeight: '600',
  },
  button: {
    alignItems: 'center',
    backgroundColor: '#0f172a',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  buttonDisabled: {
    backgroundColor: '#94a3b8',
  },
  buttonLabel: {
    color: '#f8fafc',
    fontSize: 14,
    fontWeight: '700',
  },
});
