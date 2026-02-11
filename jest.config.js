module.exports = {
  preset: 'jest-expo',
  clearMocks: true,
  setupFiles: ['<rootDir>/jest.setup.ts'],
  transformIgnorePatterns: [
    'node_modules/(?!((jest-)?react-native|@react-native(-community)?|expo(nent)?|@expo(nent)?/.*|@expo-google-fonts/.*|expo-router|@react-navigation/.*|react-navigation|react-native-svg))',
  ],
  testPathIgnorePatterns: ['<rootDir>/node_modules/'],
};
