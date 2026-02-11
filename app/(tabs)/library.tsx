import { useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { useLibraryTabModel } from '../_hooks/useLibraryTabModel';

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

export default function LibraryTabScreen() {
  const { viewModel, actions } = useLibraryTabModel();
  const [title, setTitle] = useState('');
  const [artist, setArtist] = useState('');
  const [durationText, setDurationText] = useState('');

  const handleCreateSong = () => {
    if (!title.trim()) {
      return;
    }

    const durationSec = Number(durationText);

    actions.createSong({
      title,
      artist,
      durationSec: Number.isFinite(durationSec) ? durationSec : undefined,
    });

    setTitle('');
    setArtist('');
    setDurationText('');
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.pageTitle}>ライブラリ</Text>

      <View style={styles.block}>
        <Text style={styles.blockTitle}>楽曲作成</Text>
        <TextInput
          value={title}
          onChangeText={setTitle}
          placeholder="曲名"
          style={styles.input}
        />
        <TextInput
          value={artist}
          onChangeText={setArtist}
          placeholder="アーティスト"
          style={styles.input}
        />
        <TextInput
          value={durationText}
          onChangeText={setDurationText}
          placeholder="再生時間(秒)"
          keyboardType="number-pad"
          style={styles.input}
        />
        <ActionButton label="楽曲を作成" onPress={handleCreateSong} />
      </View>

      <View style={styles.block}>
        <Text style={styles.blockTitle}>楽曲一覧</Text>
        {viewModel.songs.length === 0 ? (
          <Text style={styles.bodyText}>楽曲がありません</Text>
        ) : (
          viewModel.songs.map((song) => (
            <View key={song.id} style={styles.songCard}>
              <Text style={styles.songTitle}>{song.title}</Text>
              <Text style={styles.bodyText}>
                {song.artist
                  ? `アーティスト: ${song.artist}`
                  : 'アーティスト: -'}
              </Text>
              <Text style={styles.bodyText}>
                {song.durationSec ? `長さ: ${song.durationSec}秒` : '長さ: -'}
              </Text>
              <Text style={styles.bodyText}>
                紐づき録音数: {song.linkedRecordings.length}
              </Text>
              {song.linkedRecordings.map((recording) => (
                <Text key={recording.id} style={styles.linkText}>
                  - {recording.id} ({recording.durationSec}秒)
                </Text>
              ))}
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
  input: {
    borderColor: '#cbd5e1',
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 8,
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
  songCard: {
    borderColor: '#e2e8f0',
    borderRadius: 8,
    borderWidth: 1,
    gap: 4,
    padding: 10,
  },
  songTitle: {
    fontSize: 16,
    fontWeight: '600',
  },
  bodyText: {
    color: '#475569',
    fontSize: 14,
  },
  linkText: {
    color: '#334155',
    fontSize: 13,
  },
});
