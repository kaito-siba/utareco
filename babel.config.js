module.exports = (api) => {
  api.cache(true);

  const hasPackage = (name) => {
    try {
      require.resolve(name);
      return true;
    } catch {
      return false;
    }
  };

  const hasExpoPreset = hasPackage('babel-preset-expo');
  return {
    presets: hasExpoPreset
      ? ['babel-preset-expo']
      : ['@react-native/babel-preset'],
    plugins: [],
  };
};
