import { Redirect } from "expo-router";

import { useAppStore } from "@/store/appStore";

export default function Index() {
  const onboardingDone = useAppStore((s) => s.onboardingDone);
  const disclaimerAccepted = useAppStore((s) => s.disclaimerAccepted);
  if (!disclaimerAccepted) return <Redirect href="/onboarding/disclaimer" />;
  if (!onboardingDone) return <Redirect href="/onboarding/intro" />;
  return <Redirect href="/(tabs)" />;
}
