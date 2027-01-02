import type { EChartsOption } from "echarts";
import { TEXT, translateBenchmark, type Locale } from "@/lib/i18n";
import { PORTFOLIO_EXTRA_TEXT } from "@/lib/i18nPortfolio";
import {
  safeZero,
  type BenchmarkKey,
  type PortfolioAnalysisResult,
  type WalkForwardErcResult,
} from "@/lib/riskEngine";
import {
  CHART_FONT_FAMILY,
  createBaseChartConfig,
  formatTooltipCard,
  getChartPalette,
  type ThemeMode,
} from "@/lib/theme";

export interface ChartHighlightPeriod {
  startDate: string;
  endDate: string;
  label: string;
}

function resolveDateInAxis(dates: string[], target: string, bound: "start" | "end"): string | null {
  if (dates.length === 0) return null;
  if (target < dates[0] && bound === "end") return null;
  if (target > dates[dates.length - 1] && bound === "start") return null;
  if (bound === "start") {
    for (let i = 0; i < dates.length; i++) if (dates[i] >= target) return dates[i];
    return null;
  }
  for (let i = dates.length - 1; i >= 0; i--) if (dates[i] <= target) return dates[i];
  return null;
}

function buildStressMarkArea(
  dates: string[],
  highlight: ChartHighlightPeriod | null | undefined,
  theme: ThemeMode
) {
  if (!highlight) return undefined;
  const s = resolveDateInAxis(dates, highlight.startDate, "start");
  const e = resolveDateInAxis(dates, highlight.endDate, "end");
  if (!s || !e || s > e) return undefined;
  const fill = theme === "light" ? "rgba(185, 28, 28, 0.12)" : "rgba(248, 113, 113, 0.16)";
  const border = theme === "light" ? "rgba(185, 28, 28, 0.45)" : "rgba(248, 113, 113, 0.5)";
  return {
    silent: true,
    itemStyle: { color: fill, borderColor: border, borderWidth: 1, borderType: "dashed" as const },
    label: {
      show: true,
      position: "insideTop" as const,
      fontSize: 11,
      fontFamily: CHART_FONT_FAMILY,
      color: theme === "light" ? "#991B1B" : "#FCA5A5",
      distance: 6,
    },
    data: [[{ name: highlight.label, xAxis: s }, { xAxis: e }]] as [{ name: string; xAxis: string }, { xAxis: string }][],
  };
}

function fmtUsd(val: number): string {
  const clean = safeZero(val, 0);
  const sign = clean < 0 ? "-" : "";
  return `${sign}$${Math.abs(clean).toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
}

function alignByDate(
  targetDates: string[],
  snapDates: string[],
  snapVals: number[]
): (number | null)[] {
  const map = new Map<string, number>();
  for (let i = 0; i < snapDates.length; i++) map.set(snapDates[i], snapVals[i]);
  return targetDates.map((d) => map.get(d) ?? null);
}

export function buildEquityOption(args: {
  analysis: PortfolioAnalysisResult;
  benchmark: BenchmarkKey;
  locale: Locale;
  theme: ThemeMode;
  scaleMode: "index" | "dollar";
  axisScale: "linear" | "log";
  snapshot: PortfolioAnalysisResult | null;
  highlightPeriod?: ChartHighlightPeriod | null;
  walkForwardErc?: WalkForwardErcResult | null;
}): EChartsOption {
  const {
    analysis,
    benchmark,
    locale,
    theme,
    scaleMode,
    axisScale,
    snapshot,
    highlightPeriod = null,
    walkForwardErc = null,
  } = args;
  const t = TEXT[locale].portfolio;
  const tx = PORTFOLIO_EXTRA_TEXT[locale];
  const palette = getChartPalette(theme);
  const base = createBaseChartConfig(theme, { trigger: "axis", axisPointerType: "line" });
  const benchShort = translateBenchmark(benchmark, locale, true);
  const isDollar = scaleMode === "dollar";

  const portData = isDollar ? analysis.portfolioWealthUsd : analysis.portfolioEquity;
  const benchData = isDollar ? analysis.benchmarkWealthUsd : analysis.benchmarkEquity;
  const snapData = snapshot
    ? alignByDate(
        analysis.dates,
        snapshot.dates,
        isDollar ? snapshot.portfolioWealthUsd : snapshot.portfolioEquity
      )
    : null;
  const oosData =
    walkForwardErc && (!isDollar || analysis.monthlyDca === 0)
      ? walkForwardErc.equityCurve.map((v) =>
          v === null ? null : isDollar ? Number(((v * analysis.initialCapital) / 100).toFixed(2)) : v
        )
      : null;
  const oosLegend =
    locale === "zh-TW"
      ? "OOS 動態 ERC"
      : locale === "zh-CN"
        ? "OOS 动态 ERC"
        : "OOS Dynamic ERC";
  const showInvested = isDollar && analysis.monthlyDca > 0;
  const fmtVal = (v: number) => (isDollar ? fmtUsd(v) : safeZero(v, 2).toFixed(2));
  const markArea = buildStressMarkArea(analysis.dates, highlightPeriod, theme);

  return {
    ...base,
    color: [palette.accent, palette.benchmark, palette.positive, palette.warning, palette.neutral],
    tooltip: {
      ...base.tooltip,
      formatter: (params: unknown) => {
        const list = params as Array<{ seriesName: string; data?: number | null; color?: string; axisValue?: string }>;
        if (!list?.length) return "";
        const rows = list
          .filter((item) => typeof item.data === "number" && Number.isFinite(item.data))
          .map((item, i) => ({
            label: item.seriesName,
            value: fmtVal(item.data as number),
            color: item.color,
            bold: i === 0,
          }));
        return formatTooltipCard(String(list[0].axisValue ?? ""), rows, theme);
      },
    },
    grid: { left: isDollar ? 68 : 56, right: 24, top: 38, bottom: 28 },
    xAxis: {
      type: "category",
      data: analysis.dates,
      axisLine: { lineStyle: { color: palette.axisLine } },
      axisLabel: { color: palette.textMuted, fontSize: 12, fontFamily: CHART_FONT_FAMILY, hideOverlap: true },
    },
    yAxis: {
      type: axisScale === "log" ? "log" : "value",
      scale: true,
      splitLine: { lineStyle: { color: palette.gridLine } },
      axisLabel: {
        color: palette.textMuted,
        fontSize: 12,
        fontFamily: CHART_FONT_FAMILY,
        formatter: (v: number) =>
          isDollar ? `$${v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v.toFixed(0)}` : String(v),
      },
    },
    series: [
      {
        name: t.portShortLegend,
        type: "line",
        data: portData,
        showSymbol: false,
        itemStyle: { color: palette.accent },
        lineStyle: { width: 2.2, color: palette.accent },
        markArea,
        areaStyle:
          axisScale === "linear"
            ? {
                color: {
                  type: "linear",
                  x: 0,
                  y: 0,
                  x2: 0,
                  y2: 1,
                  colorStops: [
                    { offset: 0, color: palette.equityAreaTop },
                    { offset: 1, color: palette.equityAreaBottom },
                  ],
                },
              }
            : undefined,
      },
      {
        name: `${t.benchLegend} (${benchShort})`,
        type: "line",
        data: benchData,
        showSymbol: false,
        itemStyle: { color: palette.benchmark },
        lineStyle: { width: 1.5, type: "dashed", color: palette.benchmark },
      },
      ...(oosData
        ? [
            {
              name: oosLegend,
              type: "line" as const,
              data: oosData,
              showSymbol: false,
              itemStyle: { color: palette.positive },
              lineStyle: { width: 1.8, color: palette.positive },
            },
          ]
        : []),
      ...(snapData
        ? [
            {
              name: tx.snapshotEquityLegend,
              type: "line" as const,
              data: snapData,
              showSymbol: false,
              itemStyle: { color: palette.warning },
              lineStyle: { width: 1.6, type: "dotted" as const, color: palette.warning },
            },
          ]
        : []),
      ...(showInvested
        ? [
            {
              name: tx.kpiTotalContrib,
              type: "line" as const,
              data: analysis.investedCapitalSeries,
              showSymbol: false,
              itemStyle: { color: palette.neutral },
              lineStyle: { width: 1.3, type: "dashed" as const, color: palette.neutral },
            },
          ]
        : []),
    ],
  };
}

export function buildDrawdownOption(args: {
  analysis: PortfolioAnalysisResult;
  benchmark: BenchmarkKey;
  locale: Locale;
  theme: ThemeMode;
  snapshot: PortfolioAnalysisResult | null;
  highlightPeriod?: ChartHighlightPeriod | null;
}): EChartsOption {
  const { analysis, benchmark, locale, theme, snapshot, highlightPeriod = null } = args;
  const t = TEXT[locale].portfolio;
  const tx = PORTFOLIO_EXTRA_TEXT[locale];
  const palette = getChartPalette(theme);
  const base = createBaseChartConfig(theme, { trigger: "axis", axisPointerType: "line" });
  const benchShort = translateBenchmark(benchmark, locale, true);
  const snapData = snapshot
    ? alignByDate(analysis.dates, snapshot.dates, snapshot.portfolioDrawdownPct)
    : null;
  const markArea = buildStressMarkArea(analysis.dates, highlightPeriod, theme);

  return {
    ...base,
    color: [palette.negative, palette.benchmark, palette.warning],
    tooltip: {
      ...base.tooltip,
      formatter: (params: unknown) => {
        const list = params as Array<{ seriesName: string; data?: number | null; color?: string; axisValue?: string }>;
        if (!list?.length) return "";
        const rows = list
          .filter((item) => typeof item.data === "number" && Number.isFinite(item.data))
          .map((item, i) => ({
            label: item.seriesName,
            value: `${safeZero(item.data as number, 2).toFixed(2)}%`,
            color: item.color,
            bold: i === 0,
          }));
        return formatTooltipCard(String(list[0].axisValue ?? ""), rows, theme);
      },
    },
    grid: { left: 56, right: 24, top: 38, bottom: 28 },
    xAxis: {
      type: "category",
      data: analysis.dates,
      axisLine: { lineStyle: { color: palette.axisLine } },
      axisLabel: { color: palette.textMuted, fontSize: 12, fontFamily: CHART_FONT_FAMILY, hideOverlap: true },
    },
    yAxis: {
      type: "value",
      max: 0,
      splitLine: { lineStyle: { color: palette.gridLine } },
      axisLabel: { color: palette.textMuted, fontSize: 12, fontFamily: CHART_FONT_FAMILY, formatter: "{value}%" },
    },
    series: [
      {
        name: `${t.portShortLegend} ${t.ddSeriesSuffix}`,
        type: "line",
        data: analysis.portfolioDrawdownPct,
        showSymbol: false,
        itemStyle: { color: palette.negative },
        lineStyle: { width: 1.8, color: palette.negative },
        markArea,
        areaStyle: {
          color: {
            type: "linear",
            x: 0,
            y: 0,
            x2: 0,
            y2: 1,
            colorStops: [
              { offset: 0, color: palette.drawdownAreaBottom },
              { offset: 1, color: palette.drawdownAreaTop },
            ],
          },
        },
      },
      {
        name: `${benchShort} ${t.ddSeriesSuffix}`,
        type: "line",
        data: analysis.benchmarkDrawdownPct,
        showSymbol: false,
        itemStyle: { color: palette.benchmark },
        lineStyle: { width: 1.4, type: "dashed", color: palette.benchmark },
      },
      ...(snapData
        ? [
            {
              name: tx.snapshotDdLegend,
              type: "line" as const,
              data: snapData,
              showSymbol: false,
              itemStyle: { color: palette.warning },
              lineStyle: { width: 1.5, type: "dotted" as const, color: palette.warning },
            },
          ]
        : []),
    ],
  };
}

export function buildRiskContribOption(args: {
  analysis: PortfolioAnalysisResult;
  locale: Locale;
  theme: ThemeMode;
}): EChartsOption {
  const { analysis, locale, theme } = args;
  const t = TEXT[locale].portfolio;
  const palette = getChartPalette(theme);
  const base = createBaseChartConfig(theme, { trigger: "axis", axisPointerType: "shadow" });
  const tickers = analysis.riskContributions.map((r) => r.ticker);

  return {
    ...base,
    color: [palette.accent, palette.warning],
    tooltip: {
      ...base.tooltip,
      formatter: (params: unknown) => {
        const list = params as Array<{ seriesName: string; data?: number; color?: string; axisValue?: string }>;
        if (!list?.length) return "";
        return formatTooltipCard(
          String(list[0].axisValue ?? ""),
          list.map((item) => ({
            label: item.seriesName,
            value: `${safeZero(Number(item.data ?? 0), 1).toFixed(1)}%`,
            color: item.color,
            bold: true,
          })),
          theme
        );
      },
    },
    grid: { left: 52, right: 20, top: 36, bottom: 28 },
    xAxis: {
      type: "category",
      data: tickers,
      axisLabel: { color: palette.text, fontSize: 12, fontFamily: CHART_FONT_FAMILY },
      axisLine: { lineStyle: { color: palette.axisLine } },
    },
    yAxis: {
      type: "value",
      splitLine: { lineStyle: { color: palette.gridLine } },
      axisLabel: { color: palette.textMuted, fontSize: 12, fontFamily: CHART_FONT_FAMILY, formatter: "{value}%" },
    },
    series: [
      {
        name: t.rcCap,
        type: "bar",
        barMaxWidth: 34,
        barGap: "22%",
        data: analysis.riskContributions.map((r) => safeZero(r.weightPct, 1)),
        itemStyle: { color: palette.accent, borderRadius: [3, 3, 0, 0] },
      },
      {
        name: t.rcRisk,
        type: "bar",
        barMaxWidth: 34,
        data: analysis.riskContributions.map((r) => safeZero(r.riskContributionPct, 1)),
        itemStyle: { color: palette.warning, borderRadius: [3, 3, 0, 0] },
      },
    ],
  };
}

export function buildFrontierOption(args: {
  analysis: PortfolioAnalysisResult;
  locale: Locale;
  theme: ThemeMode;
}): EChartsOption {
  const { analysis, locale, theme } = args;
  const f = analysis.frontier;
  if (!f) return {};
  const t = TEXT[locale].portfolio;
  const tx = PORTFOLIO_EXTRA_TEXT[locale];
  const palette = getChartPalette(theme);
  const base = createBaseChartConfig(theme, { trigger: "item" });
  const minVolColor = palette.seriesColors[3] ?? "#A78BFA";
  const eqColor = palette.seriesColors[4] ?? "#2DD4BF";
  const ercColor = palette.seriesColors[5] ?? "#F472B6";
  const maxDivColor = palette.seriesColors[6] ?? "#FB923C";

  const sharpes = f.cloud.map((pt) => pt.sharpe).filter((v) => Number.isFinite(v));
  const minS = sharpes.length ? Math.min(...sharpes) : 0;
  const maxS = sharpes.length ? Math.max(...sharpes) : 1;
  const vmMin = Number.isFinite(minS) ? minS : 0;
  const vmMax = Number.isFinite(maxS) && maxS > vmMin ? maxS : vmMin + 1;

  return {
    ...base,
    color: [palette.accent, palette.accent, palette.warning, palette.positive, minVolColor, eqColor, ercColor, maxDivColor],
    tooltip: {
      ...base.tooltip,
      formatter: (params: unknown) => {
        const p = params as { seriesName: string; value: [number, number, number]; color?: string };
        if (!Array.isArray(p.value)) return "";
        return formatTooltipCard(
          p.seriesName,
          [
            { label: t.frontierRetAxis, value: `${safeZero(p.value[1], 2).toFixed(2)}%`, bold: true },
            { label: t.frontierVolAxis, value: `${safeZero(p.value[0], 2).toFixed(2)}%` },
            { label: t.frontierSharpeLabel, value: safeZero(p.value[2], 2).toFixed(2), color: p.color },
          ],
          theme
        );
      },
    },
    legend: {
      ...base.legend,
      type: "scroll",
      top: 0,
      left: 0,
      right: 16,
      itemGap: 12,
    },
    visualMap: {
      show: false,
      type: "continuous",
      seriesIndex: 0,
      dimension: 2,
      min: vmMin,
      max: vmMax,
      inRange: { color: palette.frontierSharpeScale },
    },
    grid: { left: 62, right: 24, top: 64, bottom: 52 },
    xAxis: {
      type: "value",
      name: t.frontierVolAxis,
      nameLocation: "middle",
      nameGap: 30,
      nameTextStyle: { color: palette.textSecondary, fontSize: 12, fontFamily: CHART_FONT_FAMILY },
      scale: true,
      axisLine: { lineStyle: { color: palette.axisLine } },
      splitLine: { lineStyle: { color: palette.gridLine } },
      axisLabel: { color: palette.textMuted, fontSize: 12, hideOverlap: true, formatter: "{value}%" },
    },
    yAxis: {
      type: "value",
      name: t.frontierRetAxis,
      nameLocation: "middle",
      nameGap: 44,
      nameTextStyle: { color: palette.textSecondary, fontSize: 12, fontFamily: CHART_FONT_FAMILY },
      scale: true,
      splitLine: { lineStyle: { color: palette.gridLine } },
      axisLabel: { color: palette.textMuted, fontSize: 12, formatter: "{value}%" },
    },
    series: [
      {
        name: tx.frontierSampledSeries,
        type: "scatter",
        symbolSize: 4,
        data: f.cloud.map((pt) => [pt.volPct, pt.retPct, pt.sharpe]),
        itemStyle: { opacity: theme === "light" ? 0.55 : 0.65 },
      },
      {
        name: tx.frontierExactSeries,
        type: "line",
        smooth: 0.3,
        showSymbol: false,
        data: f.frontierCurve.map((pt) => [pt.volPct, pt.retPct, pt.sharpe]),
        lineStyle: { width: 2.2, color: palette.accent },
        itemStyle: { color: palette.accent },
        z: 3,
      },
      {
        name: t.frontierCurrent,
        type: "scatter",
        symbol: "diamond",
        symbolSize: 13,
        data: [[f.currentPoint.volPct, f.currentPoint.retPct, f.currentPoint.sharpe]],
        itemStyle: { color: palette.warning, borderColor: palette.bg, borderWidth: 2 },
        z: 6,
      },
      {
        name: t.frontierMaxSharpe,
        type: "scatter",
        symbol: "circle",
        symbolSize: 11,
        data: [[f.maxSharpePoint.volPct, f.maxSharpePoint.retPct, f.maxSharpePoint.sharpe]],
        itemStyle: { color: palette.positive, borderColor: palette.bg, borderWidth: 2 },
        z: 5,
      },
      {
        name: t.frontierMinVol,
        type: "scatter",
        symbol: "circle",
        symbolSize: 11,
        data: [[f.minVolPoint.volPct, f.minVolPoint.retPct, f.minVolPoint.sharpe]],
        itemStyle: { color: minVolColor, borderColor: palette.bg, borderWidth: 2 },
        z: 5,
      },
      {
        name: tx.applyEqualWeight,
        type: "scatter",
        symbol: "rect",
        symbolSize: 9,
        data: [[f.equalWeightPoint.volPct, f.equalWeightPoint.retPct, f.equalWeightPoint.sharpe]],
        itemStyle: { color: eqColor, borderColor: palette.bg, borderWidth: 1.5 },
        z: 4,
      },
      {
        name: tx.applyRiskParity,
        type: "scatter",
        symbol: "triangle",
        symbolSize: 11,
        data: [[f.riskParityPoint.volPct, f.riskParityPoint.retPct, f.riskParityPoint.sharpe]],
        itemStyle: { color: ercColor, borderColor: palette.bg, borderWidth: 1.5 },
        z: 5,
      },
      {
        name: tx.applyMaxDiv,
        type: "scatter",
        symbol: "roundRect",
        symbolSize: 10,
        data: [[f.maxDivPoint.volPct, f.maxDivPoint.retPct, f.maxDivPoint.sharpe]],
        itemStyle: { color: maxDivColor, borderColor: palette.bg, borderWidth: 1.5 },
        z: 4,
      },
    ],
  };
}
