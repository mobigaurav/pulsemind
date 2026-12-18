# Mind Pulse+ 3.0

Expo app for iOS and Android. The native Watch app stays in `MindPulse Watch Watch App`.

## Run

```bash
cd apps/mobile
npm install
npx expo start
```

Camera scans need a **development build** (`npx expo run:ios` / `npx expo run:android`). Expo Go cannot load the `ppg-camera` native module. On web, scans run a labeled demo signal so the UI can be reviewed.

`npx expo prebuild` also embeds the existing Apple Watch app and wires WatchConnectivity into the iPhone app. The Watch bundle id stays `com.playingview.mobigaurav.MindPulse.watchkitapp`.

## Checks

```bash
npm test
npm run typecheck
```

## Store

- Display name: Mind Pulse+
- iOS bundle: `com.playingview.mobigaurav.MindPulse` (same listing as 2.x)
- Android package: `com.playingview.mobigaurav.mindpulse` (Play requires a lowercase application id)
- Version 3.0.0, iOS build 4

Store lanes live in `fastlane/Fastfile`. iOS upload needs the existing App Store Connect API key. Android release builds use the same Play upload key already used by Arogya AI and Vedic AI. The keystore and `keystore.properties` stay in `apps/mobile/credentials/`, which is gitignored.

Privacy policy: https://gaurav-portfolio-gaurav-kumars-projects-4cec24f5.vercel.app/policies/pulsemind/privacy
Terms: https://gaurav-portfolio-gaurav-kumars-projects-4cec24f5.vercel.app/policies/pulsemind/terms

The hosted policy pages were updated for 3.0 (camera scans, Android, Health Connect). Publish those pages before submitting either store listing.

Health data and camera frames stay on device. Mind Pulse+ is wellness software, not a medical device.
