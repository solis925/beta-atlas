"use client";

import { useMemo, useState } from "react";
import type { EChartsOption } from "echarts";
import EChartBox from "../EChartBox";
import type { Locale } from "@/lib/i18n";
import { PORTFOLIO_EXTRA_TEXT } from "@/lib/i18nPortfolio";
import { safeZero, type PortfolioAnalysisResult } from "@/lib/riskEngine";
import { getChartPalette, type ThemeMode } from "@/lib/theme";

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
  const tx = PORTFOLIO_EXTRA_TEXT[locale];
  const palette = useMemo(() => getChartPalette(theme), [theme]);

  const rollingOption: EChartsOption = useMemo(() => {
    const rawPts = analysis.rollingMetrics;
    if (rawPts.length < 2) return {};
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

    return {
      backgroundColor: "transparent",
      color: [seriesColor],
      tooltip: {
        trigger: "axis",
        backgroundColor: palette.tooltipBg,
        borderColor: palette.tooltipBorder,
        textStyle: { color: palette.text, fontSize: 13 },
      },
      grid: { left: 56, right: 28, top: 24, bottom: 28 },
      xAxis: {
        type: "category",
        data: dates,
        axisLine: { lineStyle: { color: palette.axisLine } },
        axisLabel: { color: palette.textMuted, fontSize: 12, hideOverlap: true },
      },
      yAxis: {
        type: "value",
        scale: true,
        splitLine: { lineStyle: { color: palette.gridLine } },
        axisLabel: {
          color: palette.textMuted,
          fontSize: 12,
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
  }, [analysis.rollingMetrics, rollingMode, palette, tx]);

  const distOption: EChartsOption = useMemo(() => {
    const dist = analysis.returnDistribution;
    if (dist.bins.length === 0) return {};
    const barFill = theme === "light" ? "rgba(29, 78, 216, 0.34)" : "rgba(117, 164, 245, 0.36)";
    const barBorder = palette.accent;
    const normColor = palette.warning;
    const barData = dist.bins.map((b) => [b.binCenterPct, b.freqPct, b.binStartPct, b.binEndPct, b.count]);
    const normData = dist.bins.map((b) => [b.binCenterPct, b.normalFreqPct]);

    return {
      backgroundColor: "transparent",
      color: [barBorder, normColor],
      tooltip: {
        trigger: "axis",
        backgroundColor: palette.tooltipBg,
        borderColor: palette.tooltipBorder,
        textStyle: { color: palette.text, fontSize: 13 },
        formatter: (params: unknown) => {
          const list = params as Array<{ seriesName: string; value: number[] }>;
          if (!list?.length) return "";
          const first = list[0]?.value ?? [];
          const rangeLabel =
            first.length >= 4 ? `[${first[2].toFixed(2)}%, ${first[3].toFixed(2)}%]` : `${first[0]?.toFixed(2)}%`;
          const lines = [`<strong>${rangeLabel}</strong>`];
          for (const item of list) {
            lines.push(`${item.seriesName}: ${Number(item.value[1] ?? 0).toFixed(2)}%`);
          }
          if (first.length >= 5) {
            lines.push(`n = ${first[4]}`);
          }
          return lines.join("<br/>");
        },
      },
      legend: {
        top: 0,
        left: 0,
        textStyle: { color: palette.textSecondary, fontSize: 12 },
      },
      grid: { left: 54, right: 28, top: 50, bottom: 42 },
      xAxis: {
        type: "value",
        scale: true,
        name: tx.distXAxis,
        nameLocation: "middle",
        nameGap: 26,
        nameTextStyle: { color: palette.textSecondary, fontSize: 12 },
        axisLine: { lineStyle: { color: palette.axisLine } },
        axisLabel: { color: palette.textMuted, fontSize: 12, hideOverlap: true, formatter: "{value}%" },
        splitLine: { lineStyle: { color: palette.gridLine } },
      },
      yAxis: {
        type: "value",
        name: tx.distYAxis,
        nameGap: 14,
        nameTextStyle: { color: palette.textSecondary, fontSize: 12 },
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
            label: { fontSize: 11, rotate: 0, position: "insideEndTop", verticalAlign: "top" },
            data: [
              {
                xAxis: dist.var95Pct,
                lineStyle: { type: "dashed", width: 1.5, color: palette.warning },
                label: {
                  formatter: `95% VaR (${dist.var95Pct.toFixed(2)}%)`,
                  color: palette.warning,
                  align: "left",
                  verticalAlign: "top",
                  distance: 0,
                  offset: [6, 8],
                  backgroundColor: palette.surface,
                  padding: [2, 5],
                  borderRadius: 3,
                },
              },
              {
                xAxis: dist.var99Pct,
                lineStyle: { type: "dashed", width: 1.5, color: palette.negative },
                label: {
                  formatter: `99% VaR (${dist.var99Pct.toFixed(2)}%)`,
                  color: palette.negative,
                  align: "right",
                  verticalAlign: "top",
                  distance: 0,
                  offset: [-6, 30],
                  backgroundColor: palette.surface,
                  padding: [2, 5],
                  borderRadius: 3,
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
    const cells: { value: [number, number, number]; label?: { color: string } }[] = [];
    for (let i = 0; i < tickers.length; i++) {
      for (let j = 0; j < tickers.length; j++) {
        const raw = safeZero(matrix[i]?.[j] ?? 0, 2);
        const textColor =
          theme === "dark"
            ? palette.text
            : Math.abs(raw) >= 0.85
              ? "#FFFFFF"
              : "#111318";
        cells.push({ value: [j, i, raw], label: { color: textColor } });
      }
    }
    return {
      backgroundColor: "transparent",
      tooltip: {
        position: "top",
        backgroundColor: palette.tooltipBg,
        borderColor: palette.tooltipBorder,
        textStyle: { color: palette.text, fontSize: 13 },
        formatter: (params: unknown) => {
          const p = params as { value: [number, number, number] };
          const xTicker = tickers[p.value[0]];
          const yTicker = tickers[p.value[1]];
          return `<strong>${yTicker} × ${xTicker}</strong><br/>r = ${p.value[2].toFixed(2)}`;
        },
      },
      grid: { left: 60, right: 64, top: 18, bottom: 38 },
      xAxis: {
        type: "category",
        data: tickers,
        splitArea: { show: false },
        axisLine: { lineStyle: { color: palette.axisLine } },
        axisLabel: { color: palette.text, fontSize: 12, interval: 0 },
      },
      yAxis: {
        type: "category",
        data: tickers,
        inverse: true,
        splitArea: { show: false },
        axisLine: { lineStyle: { color: palette.axisLine } },
        axisLabel: { color: palette.text, fontSize: 12, interval: 0 },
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
        textStyle: { color: palette.textSecondary, fontSize: 12 },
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

  return (
    <div className="space-y-6">
      {/* Rolling 252D Risk Analytics */}
      <section className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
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
            {rollingTabs.map((tab) => {
              const active = rollingMode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setRollingMode(tab.id)}
                  className={`rounded-md px-3 py-1.5 text-[13px] font-medium transition-colors duration-150 ${
                    active
                      ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>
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
      </section>

      {/* Return Distribution + Holdings Correlation Matrix */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 lg:col-span-7">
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
            height={310}
            theme={theme}
            exportName="beta-atlas-return-distribution"
            exportLabel={tx.exportPngLabel}
          />
        </div>

        <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 lg:col-span-5">
          <div className="mb-3">
            <h3 className="text-base font-semibold text-[var(--text-primary)]">{tx.corrTitle}</h3>
            <p className="text-[13px] text-[var(--text-secondary)]">{tx.corrSub}</p>
          </div>
          {corrTickers.length >= 2 ? (
            <EChartBox
              option={corrOption}
              height={310}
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
