const { IOSConfig, withDangerousMod, withInfoPlist, withXcodeProject } = require("@expo/config-plugins");
const fs = require("fs");
const path = require("path");

const SCENE_DELEGATE = `import UIKit

/// iOS 27 requires the scene lifecycle. React Native starts from the scene,
/// not from application launch.
class SceneDelegate: UIResponder, UIWindowSceneDelegate {
  var window: UIWindow?

  func scene(
    _ scene: UIScene,
    willConnectTo session: UISceneSession,
    options connectionOptions: UIScene.ConnectionOptions
  ) {
    guard let windowScene = scene as? UIWindowScene else { return }
    guard let appDelegate = UIApplication.shared.delegate as? AppDelegate else { return }
    guard let factory = appDelegate.reactNativeFactory else { return }

    let window = UIWindow(windowScene: windowScene)
    self.window = window
    appDelegate.window = window

    var launchOptions: [UIApplication.LaunchOptionsKey: Any] = [:]
    if let url = connectionOptions.urlContexts.first?.url {
      launchOptions[.url] = url
    }
    factory.startReactNative(withModuleName: "main", in: window, launchOptions: launchOptions)
    window.makeKeyAndVisible()
  }

  func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
    guard let url = URLContexts.first?.url else { return }
    _ = UIApplication.shared.delegate?.application?(UIApplication.shared, open: url, options: [:])
  }
}
`;

/** Adopts UIScene so the app launches on current iOS. */
function withSceneLifecycle(config) {
  config = withInfoPlist(config, (config) => {
    config.modResults.UIApplicationSceneManifest = {
      UIApplicationSupportsMultipleScenes: false,
      UISceneConfigurations: {
        UIWindowSceneSessionRoleApplication: [
          {
            UISceneConfigurationName: "Default Configuration",
            UISceneDelegateClassName: "$(PRODUCT_MODULE_NAME).SceneDelegate",
          },
        ],
      },
    };
    return config;
  });

  // Writing SceneDelegate.swift is not enough: it must be compiled into the app target,
  // or iOS cannot load $(PRODUCT_MODULE_NAME).SceneDelegate and the app launches blank.
  config = withXcodeProject(config, (config) => {
    const project = config.modResults;
    const projectName = config.modRequest.projectName;
    const filepath = `${projectName}/SceneDelegate.swift`;
    if (!project.hasFile(filepath)) {
      const target = IOSConfig.XcodeUtils.getApplicationNativeTarget({ project, projectName });
      IOSConfig.XcodeUtils.addBuildSourceFileToGroup({
        filepath,
        groupName: projectName,
        project,
        targetUuid: target.uuid,
      });
    }
    return config;
  });

  return withDangerousMod(config, [
    "ios",
    async (config) => {
      const appDir = path.join(config.modRequest.platformProjectRoot, config.modRequest.projectName || "PulseMind");
      const appDelegatePath = path.join(appDir, "AppDelegate.swift");
      const scenePath = path.join(appDir, "SceneDelegate.swift");
      fs.writeFileSync(scenePath, SCENE_DELEGATE);

      let source = fs.readFileSync(appDelegatePath, "utf8");
      if (!source.includes("startReactNative moved to SceneDelegate")) {
        source = source.replace(
          /#if os\(iOS\) \|\| os\(tvOS\)[\s\S]*?#endif/,
          "// startReactNative moved to SceneDelegate for the iOS scene lifecycle.",
        );
        fs.writeFileSync(appDelegatePath, source);
      }
      return config;
    },
  ]);
}

module.exports = withSceneLifecycle;
