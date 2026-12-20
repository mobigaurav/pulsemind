/** Shared wellness copy. Keep in sync with MindPulse/Views/Shared/WellnessDisclaimer.swift and Arogya REGULATORY.md. */

export const DISCLAIMER_VERSION = "2026-12-16";

export const PRIVACY_URL =
  "https://gaurav-portfolio-gaurav-kumars-projects-4cec24f5.vercel.app/policies/pulsemind/privacy";
export const TERMS_URL =
  "https://gaurav-portfolio-gaurav-kumars-projects-4cec24f5.vercel.app/policies/pulsemind/terms";
export const SUPPORT_URL =
  "https://gaurav-portfolio-gaurav-kumars-projects-4cec24f5.vercel.app/apps/pulsemind/support";

export const WELLNESS_DISCLAIMER =
  "Mind Pulse+ provides general wellness and educational information based on data you share with it. It is not a medical device, does not diagnose or treat any condition, and is not a substitute for advice from a qualified healthcare professional.";

export const WELLNESS_DISCLAIMER_SHORT =
  "General wellness information only. Not a medical device and not medical advice.";

export const STRESS_SCORE_NOTE =
  "Your stress score is an estimate from heart rate, HRV and other signals compared with your own recent baseline. It is not a diagnosis. Talk to a healthcare professional about any health concern.";

export const SCAN_NOTE =
  "Pulse scans estimate heart rate and a rough HRV from the camera. They are not a medical measurement. Do not use them to diagnose or monitor a condition. If you feel unwell, seek professional care.";

export const MIND_CHECK_NOTE =
  "The face mind check combines a camera pulse estimate, your breathing rhythm and two quick questions about how you feel right now. Stress, anxiety, calm and energy levels are wellness estimates to help you notice patterns. They are not a diagnosis of anxiety or any other condition. If worry or low mood is affecting your daily life, talk to a qualified professional.";

export const CRISIS_COPY =
  "If this is an emergency, go to the nearest emergency room or call your local emergency number. If you are in crisis, contact local crisis or emergency services. Mind Pulse+ cannot help in an emergency.";

export const PRIVACY_SECTIONS: { title: string; body: string }[] = [
  {
    title: "Who we are",
    body: "Mind Pulse+ is a personal wellness companion for heart rate, HRV, stress estimates, journaling, and guided breathing. Contact: support is listed in Settings.",
  },
  {
    title: "What stays on this device",
    body: "Journal entries, stress scores, scan results, and settings are stored on this phone. Mind Pulse+ 3.0 does not require an account. Camera frames used for a pulse scan are processed on device and are not uploaded.",
  },
  {
    title: "Health data",
    body: "If you connect Apple Health or Health Connect, Mind Pulse+ reads heart rate, HRV, sleep, steps, and related metrics to compute your stress estimate. We do not write to your health store. You can disconnect at any time in system settings.",
  },
  {
    title: "Camera",
    body: "The fingertip and face scans use the camera (and the flash for fingertip) only while a scan is running. We do not save photos or video.",
  },
  {
    title: "Notifications",
    body: "If you enable a daily reminder, the time is stored on device and a local notification is scheduled. We do not use push servers for this reminder.",
  },
  {
    title: "Children",
    body: "Mind Pulse+ is not directed to children under 13 (or the minimum age in your jurisdiction).",
  },
];

export const TERMS_SECTIONS: { title: string; body: string }[] = [
  {
    title: "Using Mind Pulse+",
    body: "Mind Pulse+ is offered for general wellness. By using the app you agree that scores and scans are estimates, not medical advice, and that you will not rely on them in an emergency.",
  },
  {
    title: "No medical claims",
    body: WELLNESS_DISCLAIMER,
  },
  {
    title: "Your responsibility",
    body: "You are responsible for how you use the app. If you have a heart condition, are pregnant, or have been told to monitor a medical issue, follow your clinician — not an app estimate.",
  },
];
