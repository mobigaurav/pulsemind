const { withDangerousMod } = require("@expo/config-plugins");
const fs = require("fs");
const path = require("path");

const SNIPPET = `
    # Xcode 27 rejects resource-bundle targets that still declare iOS 12/13.
    installer.pods_project.targets.each do |target|
      target.build_configurations.each do |config|
        current = config.build_settings['IPHONEOS_DEPLOYMENT_TARGET']
        if current.nil? || current.to_f < 16.0
          config.build_settings['IPHONEOS_DEPLOYMENT_TARGET'] = '16.0'
        end
      end
    end
`;

/** Raises CocoaPods deployment targets so current Xcode will build the app. */
function withPodDeploymentTarget(config) {
  return withDangerousMod(config, [
    "ios",
    async (config) => {
      const podfile = path.join(config.modRequest.platformProjectRoot, "Podfile");
      let contents = fs.readFileSync(podfile, "utf8");
      if (!contents.includes("Xcode 27 rejects resource-bundle")) {
        contents = contents.replace(
          "react_native_post_install(",
          `${SNIPPET}\n    react_native_post_install(`,
        );
        fs.writeFileSync(podfile, contents);
      }
      return config;
    },
  ]);
}

module.exports = withPodDeploymentTarget;
