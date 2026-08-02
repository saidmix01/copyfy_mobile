module.exports = function(api) {
  api.cache(true);
  return {
    presets: ['babel-preset-expo'],
    // NOTE: For Expo SDK 54 + Reanimated 4, the Reanimated/Worklets babel plugin
    // is automatically included by babel-preset-expo. Adding it manually here
    // (react-native-reanimated/plugin) causes a double-transform of worklets that
    // crashes on Hermes in release/production builds.
  };
};
