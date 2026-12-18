const { withAndroidManifest } = require("@expo/config-plugins");

const DROP = [
  "android.permission.READ_EXTERNAL_STORAGE",
  "android.permission.WRITE_EXTERNAL_STORAGE",
  "android.permission.RECORD_AUDIO",
  "android.permission.SYSTEM_ALERT_WINDOW",
];

/** Lets the app see the Health Connect package on Android 11+. */
function withHealthConnectQueries(config) {
  return withAndroidManifest(config, (config) => {
    const manifest = config.modResults.manifest;
    manifest.$ = manifest.$ || {};
    manifest.$["xmlns:tools"] = "http://schemas.android.com/tools";
    manifest["uses-permission"] = manifest["uses-permission"] || [];
    for (const name of DROP) {
      const existing = manifest["uses-permission"].find((item) => item.$?.["android:name"] === name);
      if (existing) {
        existing.$["tools:node"] = "remove";
      } else {
        manifest["uses-permission"].push({ $: { "android:name": name, "tools:node": "remove" } });
      }
    }
    if (!manifest.queries) manifest.queries = [];
    const already = manifest.queries.some((query) =>
      (query.package || []).some((pkg) => pkg.$?.["android:name"] === "com.google.android.apps.healthdata"),
    );
    if (!already) {
      manifest.queries.push({
        package: [{ $: { "android:name": "com.google.android.apps.healthdata" } }],
      });
    }
    return config;
  });
}

module.exports = withHealthConnectQueries;
