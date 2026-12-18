import { Platform } from "react-native";
import { useKeepAwake } from "expo-keep-awake";

/** Native only. Browsers reject the Screen Wake Lock request and crash the page. */
export function KeepAwake() {
  if (Platform.OS === "web") return null;
  return <NativeKeepAwake />;
}

function NativeKeepAwake() {
  useKeepAwake();
  return null;
}
