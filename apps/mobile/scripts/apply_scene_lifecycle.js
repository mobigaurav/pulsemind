#!/usr/bin/env node
/** Applies the scene-lifecycle patch to an already generated iOS project. */
const fs = require("fs");
const path = require("path");
const xcode = require("xcode");

const root = path.resolve(__dirname, "..");
const iosDir = path.join(root, "ios");
const projectFile = fs.readdirSync(iosDir).find((name) => name.endsWith(".xcodeproj"));
if (!projectFile) throw new Error("No Xcode project in apps/mobile/ios");
const projectName = projectFile.replace(/\.xcodeproj$/, "");
const appDir = path.join(iosDir, projectName);
const pluginSource = fs.readFileSync(path.join(root, "plugins", "withSceneLifecycle.js"), "utf8");
const match = pluginSource.match(/const SCENE_DELEGATE = `([\s\S]*?)`;/);
if (!match) throw new Error("SceneDelegate source missing from plugin");
fs.writeFileSync(path.join(appDir, "SceneDelegate.swift"), match[1]);

const appDelegatePath = path.join(appDir, "AppDelegate.swift");
let source = fs.readFileSync(appDelegatePath, "utf8");
if (!source.includes("startReactNative moved to SceneDelegate")) {
  source = source.replace(
    /#if os\(iOS\) \|\| os\(tvOS\)[\s\S]*?#endif/,
    "// startReactNative moved to SceneDelegate for the iOS scene lifecycle.",
  );
  fs.writeFileSync(appDelegatePath, source);
}

const plistPath = path.join(appDir, "Info.plist");
let plist = fs.readFileSync(plistPath, "utf8");
if (!plist.includes("UIApplicationSceneManifest")) {
  plist = plist.replace(
    "</dict>\n</plist>",
    `    <key>UIApplicationSceneManifest</key>
    <dict>
      <key>UIApplicationSupportsMultipleScenes</key>
      <false/>
      <key>UISceneConfigurations</key>
      <dict>
        <key>UIWindowSceneSessionRoleApplication</key>
        <array>
          <dict>
            <key>UISceneConfigurationName</key>
            <string>Default Configuration</string>
            <key>UISceneDelegateClassName</key>
            <string>$(PRODUCT_MODULE_NAME).SceneDelegate</string>
          </dict>
        </array>
      </dict>
    </dict>
  </dict>
</plist>`,
  );
  fs.writeFileSync(plistPath, plist);
}

const projPath = path.join(iosDir, projectFile, "project.pbxproj");
const proj = xcode.project(projPath);
proj.parseSync();
if (!proj.hasFile(`${projectName}/SceneDelegate.swift`)) {
  proj.addSourceFile(`${projectName}/SceneDelegate.swift`, { target: proj.findTargetKey(projectName) });
}
fs.writeFileSync(projPath, proj.writeSync());
console.log("scene lifecycle applied");
