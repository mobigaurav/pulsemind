import { requireNativeModule, requireNativeViewManager } from "expo-modules-core";
import { PermissionsAndroid, Platform, View, type ViewProps } from "react-native";
import type { ComponentType } from "react";

export type PpgSample = { t: number; r: number; g: number; b: number };

type NativeProps = ViewProps & {
  active?: boolean;
  facing?: "front" | "back";
  torch?: boolean;
  roi?: "full" | "face";
  onSample?: (event: { nativeEvent: PpgSample }) => void;
  onReady?: () => void;
  onError?: (event: { nativeEvent: { message: string } }) => void;
};

const NativeView: ComponentType<NativeProps> | null =
  Platform.OS === "web" ? null : requireNativeViewManager("PpgCamera");

const NativeModule =
  Platform.OS === "web"
    ? null
    : requireNativeModule<{
        getPermissionStatus: () => Promise<string>;
        requestPermissions: () => Promise<string>;
      }>("PpgCamera");

export async function getCameraPermissionStatus(): Promise<string> {
  if (Platform.OS === "android") {
    const granted = await PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.CAMERA);
    return granted ? "granted" : "denied";
  }
  if (!NativeModule) return "denied";
  return NativeModule.getPermissionStatus();
}

export async function requestCameraPermission(): Promise<string> {
  if (Platform.OS === "android") {
    const result = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.CAMERA, {
      title: "Camera for pulse scan",
      message:
        "Mind Pulse+ uses the camera and flash only while you scan. Frames stay on this device; only a heart-rate estimate is kept.",
      buttonPositive: "Allow",
      buttonNegative: "Not now",
    });
    return result === PermissionsAndroid.RESULTS.GRANTED ? "granted" : "denied";
  }
  if (!NativeModule) return "denied";
  return NativeModule.requestPermissions();
}

export default function PpgCameraView(props: NativeProps) {
  if (!NativeView) {
    return <View {...props} style={[{ backgroundColor: "#111" }, props.style]} />;
  }
  return <NativeView {...props} />;
}
