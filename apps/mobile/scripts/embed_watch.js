#!/usr/bin/env node
/**
 * Copies the PulseMind Watch sources into the Expo iOS project and adds a
 * watchOS application target that is embedded in the iPhone app.
 * Safe to run more than once.
 */
const fs = require("fs");
const path = require("path");
const xcode = require("xcode");

const iosDir = path.resolve(process.argv[2] || "ios");
const repoRoot = path.resolve(process.argv[3] || path.join(__dirname, "..", "..", ".."));
const version = process.env.PULSEMIND_VERSION || "3.0.0";
const build = process.env.PULSEMIND_BUILD || "4";

const WATCH_NAME = "PulseMindWatch";
const WATCH_BUNDLE = "com.playingview.mobigaurav.MindPulse.watchkitapp";
const PHONE_BUNDLE = "com.playingview.mobigaurav.MindPulse";
const TEAM = "C6E94YDVFW";

const projectFile = fs.readdirSync(iosDir).find((name) => name.endsWith(".xcodeproj"));
if (!projectFile) {
  console.error(`No Xcode project in ${iosDir}`);
  process.exit(1);
}

const pbxPath = path.join(iosDir, projectFile, "project.pbxproj");
const project = xcode.project(pbxPath);
project.parseSync();

const alreadyEmbedded = Boolean(findWatchTarget(project));

const sourceDir = path.join(repoRoot, "MindPulse Watch Watch App");
const engine = path.join(repoRoot, "MindPulse", "Services", "StressScoreEngine.swift");
if (!fs.existsSync(sourceDir) || !fs.existsSync(engine)) {
  console.error("Watch sources or StressScoreEngine.swift are missing");
  process.exit(1);
}

const dest = path.join(iosDir, WATCH_NAME);

function syncWatchSources() {
  fs.mkdirSync(dest, { recursive: true });
  for (const child of fs.readdirSync(sourceDir)) {
    if (child.endsWith(".entitlements")) continue;
    fs.cpSync(path.join(sourceDir, child), path.join(dest, child), { recursive: true });
  }
  fs.copyFileSync(engine, path.join(dest, "StressScoreEngine.swift"));
}

if (alreadyEmbedded) syncWatchSources();
if (!alreadyEmbedded) {
  fs.rmSync(dest, { recursive: true, force: true });
  fs.mkdirSync(dest, { recursive: true });
  for (const child of fs.readdirSync(sourceDir)) {
    fs.cpSync(path.join(sourceDir, child), path.join(dest, child), { recursive: true });
  }
  fs.copyFileSync(engine, path.join(dest, "StressScoreEngine.swift"));
  const copiedEntitlements = path.join(dest, "MindPulse Watch Watch App.entitlements");
  const entitlements = path.join(dest, "PulseMindWatch.entitlements");
  if (fs.existsSync(copiedEntitlements)) fs.renameSync(copiedEntitlements, entitlements);

  const target = project.addTarget(WATCH_NAME, "application", WATCH_NAME, WATCH_BUNDLE);
  project.addBuildPhase([], "PBXSourcesBuildPhase", "Sources", target.uuid);
  project.addBuildPhase([], "PBXFrameworksBuildPhase", "Frameworks", target.uuid);
  project.addBuildPhase([], "PBXResourcesBuildPhase", "Resources", target.uuid);

  const groupKey = project.pbxCreateGroup(WATCH_NAME, WATCH_NAME);
  const mainGroup = project.getFirstProject().firstProject.mainGroup;
  project.addToPbxGroup(groupKey, mainGroup);

  const swiftFiles = fs.readdirSync(dest).filter((name) => name.endsWith(".swift")).sort();
  for (const file of swiftFiles) {
    // Group path is already PulseMindWatch, so file paths stay relative to it.
    project.addSourceFile(file, { target: target.uuid }, groupKey);
  }
  project.addResourceFile("Assets.xcassets", { target: target.uuid }, groupKey);
  project.addFile("PulseMindWatch.entitlements", groupKey);

  const phone = project.getFirstTarget();
  project.addBuildPhase(
    [`${WATCH_NAME}.app`],
    "PBXCopyFilesBuildPhase",
    "Embed Watch Content",
    phone.uuid,
    "watch2_app",
    '"$(CONTENTS_FOLDER_PATH)/Watch"',
  );
}

const settings = {
  PRODUCT_BUNDLE_IDENTIFIER: WATCH_BUNDLE,
  PRODUCT_NAME: WATCH_NAME,
  GENERATE_INFOPLIST_FILE: "YES",
  INFOPLIST_KEY_CFBundleDisplayName: '"Mind Pulse+"',
  INFOPLIST_KEY_NSHealthShareUsageDescription:
    '"Mind Pulse+ reads heart rate, HRV, and related signals on Apple Watch to estimate stress."',
  INFOPLIST_KEY_NSHealthUpdateUsageDescription: '"Mind Pulse+ does not write to Apple Health."',
  INFOPLIST_KEY_WKApplication: "YES",
  INFOPLIST_KEY_WKCompanionAppBundleIdentifier: PHONE_BUNDLE,
  INFOPLIST_KEY_WKRunsIndependentlyOfCompanionApp: "YES",
  SDKROOT: "watchos",
  TARGETED_DEVICE_FAMILY: "4",
  WATCHOS_DEPLOYMENT_TARGET: "10.6",
  SKIP_INSTALL: "YES",
  SWIFT_VERSION: "5.0",
  CODE_SIGN_STYLE: "Automatic",
  DEVELOPMENT_TEAM: TEAM,
  CODE_SIGN_ENTITLEMENTS: `${WATCH_NAME}/PulseMindWatch.entitlements`,
  ASSETCATALOG_COMPILER_APPICON_NAME: "AppIcon",
  MARKETING_VERSION: version,
  CURRENT_PROJECT_VERSION: build,
  LD_RUNPATH_SEARCH_PATHS: '"$(inherited) @executable_path/Frameworks"',
  SUPPORTS_MACCATALYST: "NO",
};

applyWatchSettings(project, settings);
alignPhoneVersion(project);
normalizeWatchFilePaths(project);
ensurePhoneDependsOnWatch(project);
markWatchEmbedRemovable(project);

fs.writeFileSync(pbxPath, project.writeSync());
console.log(`Embedded ${WATCH_NAME} (${WATCH_BUNDLE}) into ${projectFile}`);

function findWatchTarget(project) {
  const targets = project.pbxNativeTargetSection();
  for (const key of Object.keys(targets)) {
    if (key.endsWith("_comment")) continue;
    const name = String(targets[key].name || "").replace(/"/g, "");
    if (name === WATCH_NAME) return targets[key];
  }
  return null;
}

function applyWatchSettings(project, next) {
  const target = findWatchTarget(project);
  if (!target) throw new Error("Watch target missing after embed");
  const lists = project.pbxXCConfigurationList();
  const configs = project.pbxXCBuildConfigurationSection();
  const list = lists[target.buildConfigurationList];
  for (const item of list.buildConfigurations) {
    const config = configs[item.value];
    config.buildSettings = { ...config.buildSettings, ...next };
    delete config.buildSettings.OTHER_SWIFT_FLAGS;
    delete config.buildSettings.IPHONEOS_DEPLOYMENT_TARGET;
    delete config.buildSettings.INFOPLIST_FILE;
  }
}

function normalizeWatchFilePaths(project) {
  const refs = project.pbxFileReferenceSection();
  for (const key of Object.keys(refs)) {
    if (key.endsWith("_comment")) continue;
    const filePath = String(refs[key].path || "").replace(/"/g, "");
    if (filePath.startsWith(`${WATCH_NAME}/`)) {
      refs[key].path = filePath.slice(WATCH_NAME.length + 1);
    }
  }
}

function phoneTargetName(project) {
  const targets = project.pbxNativeTargetSection();
  for (const key of Object.keys(targets)) {
    if (key.endsWith("_comment")) continue;
    const name = String(targets[key].name || "").replace(/"/g, "");
    const productType = String(targets[key].productType || "").replace(/"/g, "");
    if (name !== WATCH_NAME && productType === "com.apple.product-type.application") return name;
  }
  throw new Error("Could not find the iPhone app target");
}

function ensurePhoneDependsOnWatch(project) {
  const targets = project.pbxNativeTargetSection();
  const phoneName = phoneTargetName(project);
  let phoneKey = null;
  let watchKey = null;
  for (const key of Object.keys(targets)) {
    if (key.endsWith("_comment")) continue;
    const name = String(targets[key].name || "").replace(/"/g, "");
    if (name === phoneName) phoneKey = key;
    if (name === WATCH_NAME) watchKey = key;
  }
  if (!phoneKey || !watchKey) throw new Error("Could not link the Watch target to the iPhone app");
  const objects = project.hash.project.objects;
  if (!objects.PBXContainerItemProxy) objects.PBXContainerItemProxy = {};
  if (!objects.PBXTargetDependency) objects.PBXTargetDependency = {};
  const deps = targets[phoneKey].dependencies || [];
  if (deps.length === 0) project.addTargetDependency(phoneKey, [watchKey]);
}

function alignPhoneVersion(project) {
  const targets = project.pbxNativeTargetSection();
  const phoneName = phoneTargetName(project);
  for (const key of Object.keys(targets)) {
    if (key.endsWith("_comment")) continue;
    const name = String(targets[key].name || "").replace(/"/g, "");
    if (name !== phoneName) continue;
    const lists = project.pbxXCConfigurationList();
    const configs = project.pbxXCBuildConfigurationSection();
    const list = lists[targets[key].buildConfigurationList];
    for (const item of list.buildConfigurations) {
      // Display name is Mind Pulse+. Keep the Xcode product name stable so the
      // existing PulseMind target, scheme, and Pods project still match.
      configs[item.value].buildSettings.PRODUCT_NAME = phoneName;
      configs[item.value].buildSettings.MARKETING_VERSION = version;
      configs[item.value].buildSettings.CURRENT_PROJECT_VERSION = build;
    }
  }
}

function markWatchEmbedRemovable(project) {
  const files = project.pbxBuildFileSection();
  for (const key of Object.keys(files)) {
    if (key.endsWith("_comment")) continue;
    if (files[key].fileRef_comment === `${WATCH_NAME}.app`) {
      files[key].settings = { ATTRIBUTES: ["RemoveHeadersOnCopy"] };
    }
  }
}
