export type ThemeMode = "dark" | "light";

export const THEME_STORAGE_KEY = "beta-atlas-theme";

export interface ChartPalette {
  bg: string;
  surface: string;
  elevated: string;
  border: string;
  borderStrong: string;
  text: string;
  textSecondary: string;
  textMuted: string;
  gridLine: string;
  axisLine: string;
  tooltipBg: string;
  tooltipBorder: string;
  accent: string;
  positive: string;
  negative: string;
  warning: string;
  neutral: string;
  benchmark: string;
  seriesColors: string[];
  heatmapScale: string[];
  quadrants: {
    leading: string;
    weakening: string;
    lagging: string;
    improving: string;
  };
}

const DARK_PALETTE: ChartPalette = {
  bg: "#09090B",
  surface: "#101014",
  elevated: "#18181D",
  border: "rgba(255, 255, 255, 0.08)",
  borderStrong: "rgba(255, 255, 255, 0.16)",
  text: "#EDEDEF",
  textSecondary: "#A1A4B0",
  textMuted: "#858996",
  gridLine: "rgba(255, 255, 255, 0.07)",
  axisLine: "rgba(255, 255, 255, 0.16)",
  tooltipBg: "#141418",
  tooltipBorder: "rgba(255, 255, 255, 0.18)",
  accent: "#75A4F5",
  positive: "#34D399",
  negative: "#F87171",
  warning: "#EBB152",
  neutral: "#9BA1AE",
  benchmark: "#CBD5E1",
  seriesColors: [
    "#75A4F5",
    "#34D399",
    "#EBB152",
    "#A78BFA",
    "#2DD4BF",
    "#F472B6",
    "#FB923C",
    "#22D3EE",
    "#F87171",
    "#C084FC",
    "#60A5FA",
  ],
  heatmapScale: ["#991B1B", "#5C2424", "#261414", "#18181D", "#122620", "#153A2F", "#1A4D3E"],
  quadrants: {
    leading: "#34D399",
    weakening: "#EBB152",
    lagging: "#F87171",
    improving: "#60A5FA",
  },
};

const LIGHT_PALETTE: ChartPalette = {
  bg: "#F6F7F9",
  surface: "#FFFFFF",
  elevated: "#EEF0F4",
  border: "rgba(17, 19, 24, 0.10)",
  borderStrong: "rgba(17, 19, 24, 0.20)",
  text: "#111318",
  textSecondary: "#464C59",
  textMuted: "#5B6270",
  gridLine: "rgba(17, 19, 24, 0.08)",
  axisLine: "rgba(17, 19, 24, 0.22)",
  tooltipBg: "#FFFFFF",
  tooltipBorder: "rgba(17, 19, 24, 0.16)",
  accent: "#1D4ED8",
  positive: "#047857",
  negative: "#B91C1C",
  warning: "#9A3412",
  neutral: "#4B5563",
  benchmark: "#334155",
  seriesColors: [
    "#1D4ED8",
    "#047857",
    "#B45309",
    "#6D28D9",
    "#0F766E",
    "#BE185D",
    "#C2410C",
    "#0369A1",
    "#B91C1C",
    "#7E22CE",
    "#2563EB",
  ],
  heatmapScale: ["#DC2626", "#FCA5A5", "#FEE2E2", "#F1F3F6", "#D1FAE5", "#6EE7B7", "#059669"],
  quadrants: {
    leading: "#047857",
    weakening: "#9A3412",
    lagging: "#B91C1C",
    improving: "#1D4ED8",
  },
};

export function getChartPalette(theme: ThemeMode): ChartPalette {
  return theme === "light" ? LIGHT_PALETTE : DARK_PALETTE;
}
