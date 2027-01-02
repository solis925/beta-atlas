"use client";

import { useMemo, useRef, useState } from "react";
import type { EChartsOption } from "echarts";
import EChartBox from "../EChartBox";
import type { Locale } from "@/lib/i18n";
import { PORTFOLIO_EXTRA_TEXT } from "@/lib/i18nPortfolio";
import { safeZero, type PortfolioAnalysisResult } from "@/lib/riskEngine";
import {
  CHART_FONT_FAMILY,
  createBaseChartConfig,
  formatTooltipCard,
  getChartPalette,
  getHeatmapTextColor,
  type ThemeMode,
} from "@/lib/theme";

interface PortfolioChartsExtraProps {
  analysis: PortfolioAnalysisResult;
  locale: Locale;
  theme: ThemeMode;
}

type RollingMetricMode = "vol" | "beta" | "sharpe";

export default function PortfolioChartsExtra({
  analysis,
  locale,
  theme,
}: PortfolioChartsExtraProps) {
  const [rollingMode, setRollingMode] = useState<RollingMetricMode>("vol");
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const tx = PORTFOLIO_EXTRA_TEXT[locale];
  const palette = useMemo(() => getChartPalette(theme), [theme]);

  const rollingOption: EChartsOption = useMemo(() => {
    const rawPts = analysis.rollingMetrics;
    if (rawPts.length < 2) return {};
    const base = createBaseChartConfig(theme, { trigger: "axis", axisPointerType: "line" });
    const pts =
      rawPts.length > 1000
        ? rawPts.filter((_, i) => i === 0 || i === rawPts.length - 1 || i % 5 === 0)
        : rawPts;
    const dates = pts.map((p) => p.date);
    const seriesColor =
      rollingMode === "vol"
        ? palette.warning
        : rollingMode === "beta"
          ? palette.accent
          : palette.positive;
    const seriesName =
      rollingMode === "vol"
        ? tx.rollingTabVol
        : rollingMode === "beta"
          ? tx.rollingTabBeta
          : tx.rollingTabSharpe;
    const values = pts.map((p) =>
      rollingMode === "vol"
        ? p.rollingVolPct
        : rollingMode === "beta"
          ? p.rollingBeta
          : p.rollingSharpe
    );
    const refLineVal = rollingMode === "beta" ? 1 : rollingMode === "sharpe" ? 0 : null;
    const unit = rollingMode === "vol" ? "%" : "";

    return {
      ...base,
      color: [seriesColor],
      tooltip: {
        ...base.tooltip,
        formatter: (params: unknown) => {
          const list = params as Array<{ axisValue?: string; data?: number | null }>;
          const first = list?.[0];
          if (!first) return "";
          const v =
            typeof first.data === "number" && Number.isFinite(first.data)
              ? `${safeZero(first.data, 2).toFixed(2)}${unit}`
              : "—";
          return formatTooltipCard(
            String(first.axisValue ?? ""),
            [{ label: seriesName, value: v, color: seriesColor, bold: true }],
            theme
          );
        },
      },
      grid: { left: 56, right: 24, top: 24, bottom: 28 },
      xAxis: {
        type: "category",
        data: dates,
        axisLine: { lineStyle: { color: palette.axisLine } },
        axisLabel: { color: palette.textMuted, fontSize: 12, fontFamily: CHART_FONT_FAMILY, hideOverlap: true },
      },
      yAxis: {
        type: "value",
        scale: true,
        splitLine: { lineStyle: { color: palette.gridLine } },
        axisLabel: {
          color: palette.textMuted,
          fontSize: 12,
          fontFamily: CHART_FONT_FAMILY,
          formatter: rollingMode === "vol" ? "{value}%" : "{value}",
        },
      },
      series: [
        {
          name: seriesName,
          type: "line",
          data: values,
          showSymbol: false,
          itemStyle: { color: seriesColor },
          lineStyle: { width: 2, color: seriesColor },
          markLine:
            refLineVal !== null
              ? {
                  symbol: ["none", "none"],
                  silent: true,
                  lineStyle: { type: "dashed", width: 1.2, color: palette.benchmark },
                  label: { color: palette.textSecondary, fontSize: 12, formatter: `${refLineVal.toFixed(1)}` },
                  data: [{ yAxis: refLineVal }],
                }
              : undefined,
        },
      ],
    };
  }, [analysis.rollingMetrics, rollingMode, palette, theme, tx]);

  const distOption: EChartsOption = useMemo(() => {
    const dist = analysis.returnDistribution;
    if (dist.bins.length === 0) return {};
    const base = createBaseChartConfig(theme, { trigger: "axis", axisPointerType: "shadow" });
    const barFill = theme === "light" ? "rgba(29, 78, 216, 0.30)" : "rgba(117, 164, 245, 0.34)";
    const barBorder = palette.accent;
    const normColor = palette.warning;
    const barData = dist.bins.map((b) => [b.binCenterPct, b.freqPct, b.binStartPct, b.binEndPct, b.count]);
    const normData = dist.bins.map((b) => [b.binCenterPct, b.normalFreqPct]);

    return {
      ...base,
      color: [barBorder, normColor],
      tooltip: {
        ...base.tooltip,
        formatter: (params: unknown) => {
          const list = params as Array<{ seriesName: string; value: number[]; color?: string }>;
          if (!list?.length) return "";
          const first = list[0]?.value ?? [];
          const rangeLabel =
            first.length >= 4
              ? `[${first[2].toFixed(2)}%, ${first[3].toFixed(2)}%]`
              : `${first[0]?.toFixed(2)}%`;
          const rows = list.map((item, i) => ({
            label: item.seriesName,
            value: `${Number(item.value[1] ?? 0).toFixed(2)}%`,
            color: i === 0 ? barBorder : normColor,
            bold: i === 0,
          }));
          const sub = first.length >= 5 ? `n = ${first[4]}` : undefined;
          return formatTooltipCard(rangeLabel, rows, theme, sub);
        },
      },
      grid: { left: 56, right: 24, top: 74, bottom: 44 },
      xAxis: {
        type: "value",
        scale: true,
        name: tx.distXAxis,
        nameLocation: "middle",
        nameGap: 26,
        nameTextStyle: { color: palette.textSecondary, fontSize: 12, fontFamily: CHART_FONT_FAMILY },
        axisLine: { lineStyle: { color: palette.axisLine } },
        axisLabel: { color: palette.textMuted, fontSize: 12, hideOverlap: true, formatter: "{value}%" },
        splitLine: { lineStyle: { color: palette.gridLine } },
      },
      yAxis: {
        type: "value",
        name: tx.distYAxis,
        nameLocation: "end",
        nameGap: 14,
        axisLine: { show: false, onZero: false },
        nameTextStyle: {
          color: palette.textSecondary,
          fontSize: 12,
          fontFamily: CHART_FONT_FAMILY,
          align: "left",
          padding: [0, 0, 0, -40],
        },
        splitLine: { lineStyle: { color: palette.gridLine } },
        axisLabel: { color: palette.textMuted, fontSize: 12, formatter: "{value}%" },
      },
      series: [
        {
          name: tx.distHistSeries,
          type: "bar",
          barWidth: "75%",
          data: barData,
          itemStyle: { color: barFill, borderColor: barBorder, borderWidth: 1, borderRadius: [2, 2, 0, 0] },
        },
        {
          name: tx.distNormSeries,
          type: "line",
          smooth: 0.35,
          showSymbol: false,
          data: normData,
          itemStyle: { color: normColor },
          lineStyle: { width: 2, color: normColor },
          markLine: {
            symbol: ["none", "none"],
            silent: true,
            animation: false,
            label: { fontSize: 11, fontFamily: CHART_FONT_FAMILY, rotate: 0, position: "end" },
            data: [
              {
                xAxis: dist.var95Pct,
                lineStyle: { type: "dashed", width: 1.5, color: palette.warning },
                label: {
                  formatter: `95% VaR ${dist.var95Pct.toFixed(2)}%`,
                  color: palette.warning,
                  align: "left",
                  distance: 6,
                  offset: [4, -4],
                  backgroundColor: palette.surface,
                  borderColor: palette.border,
                  borderWidth: 1,
                  padding: [2, 6],
                  borderRadius: 4,
                },
              },
              {
                xAxis: dist.var99Pct,
                lineStyle: { type: "dashed", width: 1.5, color: palette.negative },
                label: {
                  formatter: `99% VaR ${dist.var99Pct.toFixed(2)}%`,
                  color: palette.negative,
                  align: "left",
                  distance: 26,
                  offset: [4, -4],
                  backgroundColor: palette.surface,
                  borderColor: palette.border,
                  borderWidth: 1,
                  padding: [2, 6],
                  borderRadius: 4,
                },
              },
            ],
          },
        },
      ],
    };
  }, [analysis.returnDistribution, palette, theme, tx]);

  const corrOption: EChartsOption = useMemo(() => {
    const { tickers, matrix } = analysis.portfolioCorrelation;
    if (tickers.length < 2) return {};
    const base = createBaseChartConfig(theme, { trigger: "item" });
    const cells: { value: [number, number, number]; label?: { color: string } }[] = [];
    for (let i = 0; i < tickers.length; i++) {
      for (let j = 0; j < tickers.length; j++) {
        const raw = safeZero(matrix[i]?.[j] ?? 0, 2);
        const textColor = getHeatmapTextColor(raw, theme);
        cells.push({ value: [j, i, raw], label: { color: textColor } });
      }
    }
    return {
      ...base,
      legend: undefined,
      tooltip: {
        ...base.tooltip,
        position: "top",
        formatter: (params: unknown) => {
          const p = params as { value: [number, number, number] };
          const xTicker = tickers[p.value[0]];
          const yTicker = tickers[p.value[1]];
          return formatTooltipCard(
            `${yTicker} × ${xTicker}`,
            [{ label: "Pearson r", value: p.value[2].toFixed(2), bold: true }],
            theme
          );
        },
      },
      grid: { left: 60, right: 64, top: 18, bottom: 38 },
      xAxis: {
        type: "category",
        data: tickers,
        splitArea: { show: false },
        axisLine: { lineStyle: { color: palette.axisLine } },
        axisLabel: { color: palette.text, fontSize: 12, fontFamily: CHART_FONT_FAMILY, interval: 0 },
      },
      yAxis: {
        type: "category",
        data: tickers,
        inverse: true,
        splitArea: { show: false },
        axisLine: { lineStyle: { color: palette.axisLine } },
        axisLabel: { color: palette.text, fontSize: 12, fontFamily: CHART_FONT_FAMILY, interval: 0 },
      },
      visualMap: {
        min: -1,
        max: 1,
        calculable: false,
        orient: "vertical",
        right: 4,
        top: "middle",
        itemWidth: 12,
        itemHeight: 150,
        text: ["+1.0", "-1.0"],
        textStyle: { color: palette.textSecondary, fontSize: 12, fontFamily: CHART_FONT_FAMILY },
        inRange: { color: palette.heatmapScale },
      },
      series: [
        {
          name: tx.corrTitle,
          type: "heatmap",
          data: cells,
          label: {
            show: tickers.length <= 10,
            fontSize: tickers.length <= 6 ? 12 : 11,
            fontFamily: CHART_FONT_FAMILY,
            formatter: (params: unknown) => {
              const p = params as { value: [number, number, number] };
              return p.value[2].toFixed(2);
            },
          },
          itemStyle: {
            borderColor: palette.surface,
            borderWidth: 2,
            borderRadius: 3,
          },
        },
      ],
    };
  }, [analysis.portfolioCorrelation, palette, theme, tx.corrTitle]);

  const dist = analysis.returnDistribution;
  const corrTickers = analysis.portfolioCorrelation.tickers;
  const hasRolling = analysis.rollingMetrics.length >= 2;
  const rollingTabs: { id: RollingMetricMode; label: string }[] = [
    { id: "vol", label: tx.rollingTabVol },
    { id: "beta", label: tx.rollingTabBeta },
    { id: "sharpe", label: tx.rollingTabSharpe },
  ];

  const handleRollingKeyDown = (e: React.KeyboardEvent, idx: number) => {
    let nextIdx = idx;
    if (e.key === "ArrowRight") nextIdx = (idx + 1) % rollingTabs.length;
    else if (e.key === "ArrowLeft") nextIdx = (idx - 1 + rollingTabs.length) % rollingTabs.length;
    else if (e.key === "Home") nextIdx = 0;
    else if (e.key === "End") nextIdx = rollingTabs.length - 1;
    else return;
    e.preventDefault();
    setRollingMode(rollingTabs[nextIdx].id);
    tabRefs.current[nextIdx]?.focus();
  };

  return (
    <div id="portfolio-risk" className="scroll-mt-24 space-y-6">
      {/* Rolling 252D Risk Analytics */}
      <section className="atlas-card p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-[var(--text-primary)]">
              {tx.rollingRiskTitle}
            </h3>
            <p className="text-[13px] text-[var(--text-secondary)]">{tx.rollingRiskSub}</p>
          </div>
          <div
            role="tablist"
            aria-label={tx.rollingRiskTitle}
            className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-0.5"
          >
            {rollingTabs.map((tab, idx) => {
              const active = rollingMode === tab.id;
              return (
                <button
                  key={tab.id}
                  ref={(el) => {
                    tabRefs.current[idx] = el;
                  }}
                  id={`rolling-tab-${tab.id}`}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  aria-controls={`rolling-panel-${tab.id}`}
                  tabIndex={active ? 0 : -1}
                  onKeyDown={(e) => handleRollingKeyDown(e, idx)}
                  onClick={() => setRollingMode(tab.id)}
                  className={`rounded-md px-3 py-1.5 text-[13px] font-medium transition-colors duration-150 ${
                    active
                      ? "atlas-tab-active"
                      : "border border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>
        <div
          id={`rolling-panel-${rollingMode}`}
          role="tabpanel"
          aria-labelledby={`rolling-tab-${rollingMode}`}
        >
          {hasRolling ? (
            <EChartBox
              option={rollingOption}
              height={280}
              theme={theme}
              exportName={`beta-atlas-rolling-252d-${rollingMode}`}
              exportLabel={tx.exportPngLabel}
            />
          ) : (
            <div className="flex h-[220px] items-center justify-center rounded-md border border-dashed border-[var(--border-subtle)] px-4 text-center text-[13px] text-[var(--text-secondary)]">
              {tx.rollingInsufficient}
            </div>
          )}
        </div>
      </section>

      {/* Return Distribution + Holdings Correlation Matrix */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="atlas-card p-5 lg:col-span-7">
          <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="text-base font-semibold text-[var(--text-primary)]">{tx.distTitle}</h3>
              <p className="text-[13px] text-[var(--text-secondary)]">{tx.distSub}</p>
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px]">
              <span className="text-[var(--text-secondary)]">
                {tx.distSkew}:{" "}
                <strong className="tabular-nums font-semibold text-[var(--text-primary)]">
                  {safeZero(dist.skewness, 2).toFixed(2)}
                </strong>
              </span>
              <span className="text-[var(--text-secondary)]">
                {tx.distKurt}:{" "}
                <strong className="tabular-nums font-semibold text-[var(--text-primary)]">
                  {safeZero(dist.excessKurtosis, 2).toFixed(2)}
                </strong>
              </span>
              <span className="text-[var(--text-secondary)]">
                {tx.distMeanStd}:{" "}
                <strong className="tabular-nums font-semibold text-[var(--text-primary)]">
                  {safeZero(dist.meanDailyPct, 2).toFixed(2)}% / {safeZero(dist.stdDailyPct, 2).toFixed(2)}%
                </strong>
              </span>
            </div>
          </div>
          <EChartBox
            option={distOption}
            height={320}
            theme={theme}
            exportName="beta-atlas-return-distribution"
            exportLabel={tx.exportPngLabel}
          />
        </div>

        <div className="atlas-card p-5 lg:col-span-5">
          <div className="mb-3">
            <h3 className="text-base font-semibold text-[var(--text-primary)]">{tx.corrTitle}</h3>
            <p className="text-[13px] text-[var(--text-secondary)]">{tx.corrSub}</p>
          </div>
          {corrTickers.length >= 2 ? (
            <EChartBox
              option={corrOption}
              height={320}
              theme={theme}
              exportName="beta-atlas-holdings-correlation"
              exportLabel={tx.exportPngLabel}
            />
          ) : (
            <div className="flex h-[260px] items-center justify-center rounded-md border border-dashed border-[var(--border-subtle)] px-6 text-center text-[13px] text-[var(--text-secondary)]">
              {tx.corrSingleAsset}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
