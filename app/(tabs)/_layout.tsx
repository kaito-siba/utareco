import { Tabs } from 'expo-router';

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
      }}
    >
      <Tabs.Screen
        name="record"
        options={{
          title: '録音',
        }}
      />
      <Tabs.Screen
        name="library"
        options={{
          title: 'ライブラリ',
        }}
      />
      <Tabs.Screen
        name="player"
        options={{
          title: 'プレイヤー',
        }}
      />
    </Tabs>
  );
}
