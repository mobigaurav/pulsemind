const { withMainActivity } = require("@expo/config-plugins");

const IMPORT = "import dev.matinzd.healthconnect.permissions.HealthConnectPermissionDelegate";
const CALL = "HealthConnectPermissionDelegate.setPermissionDelegate(this)";

/**
 * react-native-health-connect launches its permission sheet through an
 * ActivityResultLauncher registered on MainActivity. Without this delegate,
 * requestPermission() throws "lateinit property requestPermission has not been initialized".
 */
function withHealthConnectDelegate(config) {
  return withMainActivity(config, (config) => {
    if (config.modResults.language !== "kt") {
      throw new Error("withHealthConnectDelegate expects a Kotlin MainActivity");
    }
    let src = config.modResults.contents;
    if (!src.includes(IMPORT)) {
      src = src.replace(/^(package [^\n]+\n)/m, `$1\n${IMPORT}\n`);
    }
    if (!src.includes(CALL)) {
      src = src.replace(/(super\.onCreate\([^)]*\))/, `$1\n    ${CALL}`);
    }
    if (!src.includes(CALL)) {
      throw new Error("withHealthConnectDelegate could not find super.onCreate in MainActivity");
    }
    config.modResults.contents = src;
    return config;
  });
}

module.exports = withHealthConnectDelegate;
