import type { EChartsOption } from "echarts";

export type ThemeMode = "dark" | "light";

export const THEME_STORAGE_KEY = "beta-atlas-theme";

export const CHART_FONT_FAMILY =
  'Inter, "PingFang TC", "Noto Sans TC", "Microsoft JhengHei", "PingFang SC", "Microsoft YaHei", sans-serif';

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
  axisPointerLine: string;
  tooltipBg: string;
  tooltipBorder: string;
  tooltipShadow: string;
  accent: string;
  positive: string;
  negative: string;
  warning: string;
  neutralWarn: string;
  neutral: string;
  benchmark: string;
  equityAreaTop: string;
  equityAreaBottom: string;
  drawdownAreaTop: string;
  drawdownAreaBottom: string;
  seriesColors: string[];
  heatmapScale: string[];
  frontierSharpeScale: string[];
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
  gridLine: "rgba(255, 255, 255, 0.06)",
  axisLine: "rgba(255, 255, 255, 0.16)",
  axisPointerLine: "rgba(255, 255, 255, 0.28)",
  tooltipBg: "rgba(20, 20, 25, 0.94)",
  tooltipBorder: "rgba(255, 255, 255, 0.16)",
  tooltipShadow: "0 12px 32px rgba(0, 0, 0, 0.48)",
  accent: "#75A4F5",
  positive: "#34D399",
  negative: "#F87171",
  warning: "#EBB152",
  neutralWarn: "#EBB152",
  neutral: "#9BA1AE",
  benchmark: "#CBD5E1",
  equityAreaTop: "rgba(117, 164, 245, 0.20)",
  equityAreaBottom: "rgba(117, 164, 245, 0.01)",
  drawdownAreaTop: "rgba(248, 113, 113, 0.22)",
  drawdownAreaBottom: "rgba(248, 113, 113, 0.02)",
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
  frontierSharpeScale: ["#475569", "#5B8DEF", "#38BDF8", "#34D399"],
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
  gridLine: "rgba(17, 19, 24, 0.07)",
  axisLine: "rgba(17, 19, 24, 0.22)",
  axisPointerLine: "rgba(17, 19, 24, 0.30)",
  tooltipBg: "rgba(255, 255, 255, 0.96)",
  tooltipBorder: "rgba(17, 19, 24, 0.14)",
  tooltipShadow: "0 10px 28px rgba(17, 19, 24, 0.12)",
  accent: "#1D4ED8",
  positive: "#047857",
  negative: "#B91C1C",
  warning: "#9A3412",
  neutralWarn: "#B45309",
  neutral: "#4B5563",
  benchmark: "#334155",
  equityAreaTop: "rgba(29, 78, 216, 0.14)",
  equityAreaBottom: "rgba(29, 78, 216, 0.01)",
  drawdownAreaTop: "rgba(185, 28, 28, 0.16)",
  drawdownAreaBottom: "rgba(185, 28, 28, 0.02)",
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
  heatmapScale: ["#991B1B", "#C81E1E", "#FEE2E2", "#F1F3F6", "#DCFCE7", "#046C4E", "#064E3B"],
  frontierSharpeScale: ["#64748B", "#2563EB", "#0284C7", "#047857"],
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

/** 淺色主題於 |r| >= 0.62 轉白字（確保 WCAG AA >= 4.5:1），暗色恆用高對比淺字 */
export function getHeatmapTextColor(val: number, theme: ThemeMode): string {
  if (theme === "dark") return DARK_PALETTE.text;
  return Math.abs(val) >= 0.62 ? "#FFFFFF" : LIGHT_PALETTE.text;
}

/** 統一 CNN 情緒 0–100 語意色，淺色 45–55 改用 #B45309 (>= 5.0:1) */
export function getSentimentScoreColor(score: number, theme: ThemeMode): string {
  if (theme === "light") {
    if (score < 25) return "#B91C1C";
    if (score < 45) return "#C2410C";
    if (score <= 55) return "#B45309";
    if (score <= 75) return "#047857";
    return "#065F46";
  }
  if (score < 25) return "#F87171";
  if (score < 45) return "#FB923C";
  if (score <= 55) return "#EBB152";
  if (score <= 75) return "#34D399";
  return "#2DD4BF";
}

export function getGaugeBandColors(theme: ThemeMode): [number, string][] {
  return theme === "light"
    ? [
        [0.25, "#DC2626"],
        [0.45, "#EA580C"],
        [0.55, "#B45309"],
        [0.75, "#15803D"],
        [1, "#047857"],
      ]
    : [
        [0.25, "#D96666"],
        [0.45, "#D98A4E"],
        [0.55, "#C9A84C"],
        [0.75, "#4E9F7E"],
        [1, "#34B38A"],
      ];
}

export interface TooltipRow {
  label: string;
  value: string;
  color?: string;
  bold?: boolean;
}

function escapeTooltipHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** 機構級 tabular-nums 左右對齊 Tooltip HTML（防 XSS） */
export function formatTooltipCard(
  title: string,
  rows: TooltipRow[],
  theme: ThemeMode = "dark",
  subtitle?: string
): string {
  const palette = getChartPalette(theme);
  const header = [
    `<div style="font-weight:600;font-size:12px;color:${palette.text};margin-bottom:${subtitle ? 2 : 6}px;">${escapeTooltipHtml(title)}</div>`,
    subtitle
      ? `<div style="font-size:11px;color:${palette.textMuted};margin-bottom:6px;">${escapeTooltipHtml(subtitle)}</div>`
      : "",
  ].join("");
  const body = rows
    .map((r) => {
      const dot = r.color
        ? `<span style="display:inline-block;width:7px;height:7px;border-radius:2px;background:${r.color};margin-right:6px;flex-shrink:0;"></span>`
        : "";
      const valWeight = r.bold ? 600 : 500;
      return `<div style="display:flex;align-items:center;justify-content:space-between;gap:14px;line-height:1.55;font-size:12px;">
        <span style="display:inline-flex;align-items:center;color:${palette.textSecondary};">${dot}${escapeTooltipHtml(r.label)}</span>
        <span style="font-variant-numeric:tabular-nums;font-weight:${valWeight};color:${palette.text};">${escapeTooltipHtml(r.value)}</span>
      </div>`;
    })
    .join("");
  return `<div style="min-width:160px;font-family:${CHART_FONT_FAMILY};">${header}${body}</div>`;
}

export interface BaseChartConfigOptions {
  trigger?: "axis" | "item";
  axisPointerType?: "line" | "shadow" | "cross";
}

/** 統一機構級 ECharts 基底（Inter 字體、毛玻璃 Tooltip、1px 虛線十字準星、roundRect 現代圖例） */
export function createBaseChartConfig(
  theme: ThemeMode,
  opts: BaseChartConfigOptions = {}
): Pick<EChartsOption, "backgroundColor" | "textStyle" | "tooltip" | "legend"> {
  const palette = getChartPalette(theme);
  const trigger = opts.trigger ?? "axis";
  const pointerType = opts.axisPointerType ?? (trigger === "axis" ? "line" : "none");
  return {
    backgroundColor: "transparent",
    textStyle: {
      fontFamily: CHART_FONT_FAMILY,
      color: palette.text,
      fontSize: 12,
    },
    tooltip: {
      trigger,
      confine: true,
      backgroundColor: palette.tooltipBg,
      borderColor: palette.tooltipBorder,
      borderWidth: 1,
      padding: [10, 12],
      textStyle: {
        fontFamily: CHART_FONT_FAMILY,
        color: palette.text,
        fontSize: 12,
      },
      extraCssText: `border-radius:8px;box-shadow:${palette.tooltipShadow};backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);`,
      axisPointer:
        pointerType === "none"
          ? undefined
          : {
              type: pointerType,
              lineStyle: {
                color: palette.axisPointerLine,
                width: 1,
                type: "dashed",
              },
              crossStyle: {
                color: palette.axisPointerLine,
                width: 1,
                type: "dashed",
              },
            },
    },
    legend: {
      top: 0,
      left: 0,
      icon: "roundRect",
      itemWidth: 12,
      itemHeight: 3,
      itemGap: 16,
      textStyle: {
        fontFamily: CHART_FONT_FAMILY,
        color: palette.textSecondary,
        fontSize: 12,
      },
    },
  };
}
