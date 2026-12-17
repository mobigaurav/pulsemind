/**
 * PulseMind 3.0 design tokens.
 * Own identity: dark, pulse-forward. Spacing / radius / type scale match the
 * Arogya family so shared chrome can move between apps later.
 */

export const color = {
  bg: {
    canvas: "#07090F",
    surface: "#10151F",
    muted: "#1A2230",
    overlay: "rgba(7,9,15,0.72)",
  },
  text: {
    primary: "#F4F7FB",
    secondary: "#A8B3C4",
    muted: "#6E7A8C",
    inverse: "#07090F",
  },
  accent: {
    pulse: "#FF4B6E",
    pulseSoft: "rgba(255,75,110,0.16)",
    glow: "#5CE1E6",
    glowSoft: "rgba(92,225,230,0.14)",
    calm: "#8B7CFF",
  },
  status: {
    ok: "#3DDC97",
    watch: "#E0B15A",
    alert: "#FF6B6B",
    info: "#7AA2FF",
  },
  viz: ["#FF4B6E", "#5CE1E6", "#8B7CFF", "#E0B15A", "#3DDC97", "#7AA2FF"] as const,
} as const;

export const space = {
  px2: 2, px4: 4, px8: 8, px12: 12, px16: 16, px20: 20,
  px24: 24, px32: 32, px40: 40, px56: 56, px80: 80,
} as const;

export const radius = {
  xs: 4, sm: 8, md: 12, lg: 16, xl: 24, pill: 999,
} as const;

export const type = {
  display: {
    xl: { size: 44, line: 52, tracking: -0.8 },
    lg: { size: 34, line: 40, tracking: -0.6 },
  },
  title: {
    lg: { size: 22, line: 28 },
    md: { size: 18, line: 24 },
  },
  body: {
    lg: { size: 17, line: 26 },
    md: { size: 15, line: 22 },
    sm: { size: 13, line: 18 },
  },
  caption: { size: 12, line: 16, tracking: 0.4 },
} as const;
