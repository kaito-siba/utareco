import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { usePlayerTabModel } from '../_hooks/usePlayerTabModel';

const ActionButton = ({
  label,
  onPress,
}: {
  label: string;
  onPress: () => void;
}) => {
  return (
    <Pressable
      accessibilityRole="button"
      style={styles.button}
      onPress={onPress}
    >
      <Text style={styles.buttonLabel}>{label}</Text>
    </Pressable>
  );
};

export default function PlayerTabScreen() {
  const { viewModel, actions } = usePlayerTabModel();

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.pageTitle}>プレイヤー</Text>

      <View style={styles.block}>
        <Text style={styles.blockTitle}>最小プレイヤー</Text>
        <Text style={styles.bodyText}>
          現在の録音: {viewModel.currentRecordingLabel}
        </Text>
        <Text style={styles.bodyText}>
          状態: {viewModel.isPlaying ? '再生中' : '停止中'}
        </Text>
        <ActionButton label="再生 / 停止" onPress={actions.togglePlayPause} />
        <ActionButton
          label={`シャッフル: ${viewModel.shuffleEnabled ? 'ON' : 'OFF'}`}
          onPress={actions.toggleShuffle}
        />
        <ActionButton
          label={`リピート: ${viewModel.repeatEnabled ? 'ON' : 'OFF'}`}
          onPress={actions.toggleRepeat}
        />
      </View>

      <View style={styles.block}>
        <Text style={styles.blockTitle}>録音キュー</Text>
        {viewModel.recordings.length === 0 ? (
          <Text style={styles.bodyText}>録音がありません</Text>
        ) : (
          viewModel.recordings.map((recording) => (
            <View key={recording.id} style={styles.queueItem}>
              <Text style={styles.bodyText}>{recording.label}</Text>
              <ActionButton
                label="この録音を選択"
                onPress={() => actions.selectRecording(recording.id)}
              />
            </View>
          ))
        )}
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
  queueItem: {
    borderColor: '#e2e8f0',
    borderRadius: 8,
    borderWidth: 1,
    gap: 6,
    padding: 10,
  },
  button: {
    alignItems: 'center',
    backgroundColor: '#0f172a',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  buttonLabel: {
    color: '#f8fafc',
    fontSize: 14,
    fontWeight: '700',
  },
});
