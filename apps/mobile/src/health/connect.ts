import { Alert, Platform } from "react-native";

import {
  healthAvailability,
  healthStoreName,
  installHealthConnect,
  openHealthSettings,
  requestHealthPermissions,
} from "./index";

/** Full connect flow: availability → permission sheet → fallbacks. Resolves true when any read access is granted. */
export async function connectHealth(): Promise<boolean> {
  const status = await healthAvailability();

  if (status === "needs_install" || status === "needs_update") {
    Alert.alert(
      status === "needs_install" ? "Install Health Connect" : "Update Health Connect",
      "Mind Pulse+ reads your watch and phone data (Samsung Health, Fitbit, Pixel Watch, Garmin, Oura and more) through Health Connect.",
      [
        { text: "Not now", style: "cancel" },
        { text: status === "needs_install" ? "Install" : "Update", onPress: () => void installHealthConnect() },
      ],
    );
    return false;
  }
  if (status === "unavailable") {
    Alert.alert(`${healthStoreName()} unavailable`, "Health data isn't available on this device.");
    return false;
  }

  const ok = await requestHealthPermissions();
  if (!ok && Platform.OS === "android") {
    Alert.alert(
      "Allow access in Health Connect",
      "Open Health Connect → App permissions → Mind Pulse+ and turn on the data you want to share.",
      [
        { text: "Cancel", style: "cancel" },
        { text: "Open Health Connect", onPress: () => void openHealthSettings() },
      ],
    );
  }
  return ok;
}
