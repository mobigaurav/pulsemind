const { withDangerousMod } = require("@expo/config-plugins");
const { execFileSync } = require("child_process");
const path = require("path");

function embed(config) {
  const mobileRoot = config.modRequest.projectRoot;
  const repoRoot = path.resolve(mobileRoot, "..", "..");
  const iosDir = config.modRequest.platformProjectRoot;
  execFileSync(process.execPath, [path.join(mobileRoot, "scripts", "embed_watch.js"), iosDir, repoRoot], {
    stdio: "inherit",
    env: {
      ...process.env,
      PULSEMIND_VERSION: config.version || "3.0.0",
      PULSEMIND_BUILD: config.ios?.buildNumber || "4",
    },
  });
}

/** Embeds the Swift Watch app, then reapplies watch settings after other iOS mods. */
function withWatchApp(config) {
  config = withDangerousMod(config, [
    "ios",
    async (config) => {
      embed(config);
      return config;
    },
  ]);
  // Later Expo mods rewrite every application target. Reapply watchOS settings last.
  return withDangerousMod(config, [
    "finalized",
    async (config) => {
      const iosDir = path.join(config.modRequest.projectRoot, "ios");
      if (require("fs").existsSync(iosDir)) embed({ ...config, modRequest: { ...config.modRequest, platformProjectRoot: iosDir } });
      return config;
    },
  ]);
}

module.exports = withWatchApp;
