const { withAppBuildGradle } = require("@expo/config-plugins");
const { applySigning } = require("../scripts/apply_android_signing");

/** Keeps Play upload signing after Expo regenerates android/. */
function withAndroidReleaseSigning(config) {
  return withAppBuildGradle(config, (config) => {
    config.modResults.contents = applySigning(config.modResults.contents);
    return config;
  });
}

module.exports = withAndroidReleaseSigning;
