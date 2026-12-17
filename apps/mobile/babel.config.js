/**
 * Zustand's ESM build reads `import.meta.env`. Expo web serves a classic
 * script bundle, so that syntax crashes the page before React mounts.
 * Rewrite `import.meta` to a plain object the bundle can evaluate.
 */
function importMetaPlugin() {
  return {
    name: "pulsemind-import-meta",
    visitor: {
      MetaProperty(path) {
        if (path.node.meta.name !== "import" || path.node.property.name !== "meta") return;
        const mode = process.env.NODE_ENV || "development";
        path.replaceWithSourceString(
          `({ env: { MODE: ${JSON.stringify(mode)} }, url: "" })`,
        );
      },
    },
  };
}

module.exports = function (api) {
  api.cache(true);
  return {
    presets: ["babel-preset-expo"],
    plugins: [importMetaPlugin],
  };
};
