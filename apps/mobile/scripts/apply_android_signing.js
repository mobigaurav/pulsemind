#!/usr/bin/env node
/**
 * Points the generated Android release build at the local Play upload keystore.
 * credentials/ is gitignored. Safe to run after every prebuild.
 */
const fs = require("fs");
const path = require("path");

const MARKER = "pulsemindReleaseSigning";

function signingBlock() {
  return `
    signingConfigs {
        debug {
            storeFile file('debug.keystore')
            storePassword 'android'
            keyAlias 'androiddebugkey'
            keyPassword 'android'
        }
        // ${MARKER}
        release {
            def propsFile = rootProject.file("../credentials/keystore.properties")
            if (propsFile.exists()) {
                def props = new Properties()
                propsFile.withInputStream { props.load(it) }
                storeFile rootProject.file("../credentials/" + props["storeFile"])
                storePassword props["storePassword"]
                keyAlias props["keyAlias"]
                keyPassword props["keyPassword"]
            }
        }
    }`;
}

function applySigning(contents) {
  if (contents.includes(MARKER)) return contents;
  const replacedConfigs = contents.replace(/signingConfigs \{[\s\S]*?\n    \}/, signingBlock().trimStart());
  if (replacedConfigs === contents) {
    throw new Error("Could not find signingConfigs in android/app/build.gradle");
  }
  return replacedConfigs.replace(
    /release \{\n            \/\/ Caution! In production[\s\S]*?signingConfig signingConfigs\.debug/,
    `release {
            signingConfig signingConfigs.release.storeFile != null ? signingConfigs.release : signingConfigs.debug`,
  );
}

function applyToProject(androidAppGradle) {
  const current = fs.readFileSync(androidAppGradle, "utf8");
  const next = applySigning(current);
  if (next !== current) fs.writeFileSync(androidAppGradle, next);
  return next.includes(MARKER);
}

if (require.main === module) {
  const gradle = path.resolve(process.argv[2] || path.join(__dirname, "..", "android", "app", "build.gradle"));
  if (!fs.existsSync(gradle)) {
    console.error(`Missing ${gradle}`);
    process.exit(1);
  }
  applyToProject(gradle);
  console.log(`Release signing applied in ${gradle}`);
}

module.exports = { applySigning, applyToProject };
