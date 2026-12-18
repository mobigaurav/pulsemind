const { getDefaultConfig } = require("expo/metro-config");
const path = require("path");

const config = getDefaultConfig(__dirname);
config.watchFolders = [path.resolve(__dirname, "modules")];


// Web must use Zustand's CommonJS build. The ESM build contains `import.meta`,
// which crashes Expo's classic script bundle before the UI mounts.
const upstream = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (platform === "web" && (moduleName === "zustand" || moduleName.startsWith("zustand/"))) {
    return context.resolveRequest(
      { ...context, unstable_conditionNames: ["require", "default"] },
      moduleName,
      platform,
    );
  }
  if (upstream) return upstream(context, moduleName, platform);
  return context.resolveRequest(context, moduleName, platform);
};

module.exports = config;
