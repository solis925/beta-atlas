"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { EChartsOption } from "echarts";
import { Check, Copy, Download, FileSpreadsheet, Plus, Share2, Trash2 } from "lucide-react";
import EChartBox from "./EChartBox";
import PortfolioKpiGrid from "./portfolio/PortfolioKpiGrid";
import PortfolioChartsExtra from "./portfolio/PortfolioChartsExtra";
import {
  MonthlyHeatmapSection,
  RegimeAndRollingColumn,
  StressTestsCard,
} from "./portfolio/PortfolioTablesSection";
import { PRESET_LABELS, TEXT, type Locale } from "@/lib/i18n";
import { PORTFOLIO_EXTRA_TEXT } from "@/lib/i18nPortfolio";
import {
  analyzePortfolio,
  buildBacktestCsv,
  buildMarkdownReport,
  safeZero,
  type BenchmarkKey,
  type PortfolioHolding,
  type RebalanceMode,
} from "@/lib/riskEngine";
import { getChartPalette, type ThemeMode } from "@/lib/theme";
import type { PresetPortfolio, SentimentHistoryPoint, UniversePricesPayload } from "@/lib/types";

interface PortfolioLabTabProps {
  pricesData: UniversePricesPayload | null;
  pricesError: string | null;
  sentimentHistory: SentimentHistoryPoint[];
  holdings: PortfolioHolding[];
  onChangeHoldings: (next: PortfolioHolding[]) => void;
  locale: Locale;
  theme?: ThemeMode;
  initialAddTicker?: string | null;
  onConsumeAddTicker?: () => void;
  presetSignal?: { id: string; nonce: number } | null;
  onConsumePresetSignal?: () => void;
}

const WINDOW_OPTIONS: { label: string; value: number | null }[] = [
  { label: "1Y", value: 1 },
  { label: "3Y", value: 3 },
  { label: "5Y", value: 5 },
  { label: "10Y", value: 10 },
  { label: "MAX", value: null },
];

function matchActivePresetId(
  holdings: PortfolioHolding[],
  presets: PresetPortfolio[]
): string | null {
  const positive = holdings.filter((h) => Number.isFinite(h.weight) && h.weight > 0);
  const sum = positive.reduce((acc, h) => acc + h.weight, 0);
  if (sum <= 0) return null;
  const currentMap = new Map<string, number>();
  for (const h of positive) {
    const key = h.ticker.toUpperCase();
    currentMap.set(key, (currentMap.get(key) ?? 0) + (h.weight / sum) * 100);
  }
  for (const preset of presets) {
    const entries = Object.entries(preset.weights).filter(([, w]) => w > 0);
    if (entries.length !== currentMap.size) continue;
    const pSum = entries.reduce((acc, [, w]) => acc + w, 0);
    if (pSum <= 0) continue;
    const isMatch = entries.every(([ticker, w]) => {
      const curPct = currentMap.get(ticker.toUpperCase());
      if (curPct === undefined) return false;
      const targetPct = (w / pSum) * 100;
      return Math.abs(curPct - targetPct) <= 0.5;
    });
    if (isMatch) return preset.id;
  }
  return null;
}

export default function PortfolioLabTab({
  pricesData,
  pricesError,
  sentimentHistory,
  holdings,
  onChangeHoldings,
  locale,
  theme = "dark",
  initialAddTicker = null,
  onConsumeAddTicker,
  presetSignal = null,
  onConsumePresetSignal,
}: PortfolioLabTabProps) {
  const [rebalanceMode, setRebalanceMode] = useState<RebalanceMode>("monthly");
  const [benchmark, setBenchmark] = useState<BenchmarkKey>("SPY");
  const [riskFreeRatePct, setRiskFreeRatePct] = useState<number>(0);
  const [txCostBps, setTxCostBps] = useState<number>(0);
  const [useShrinkage, setUseShrinkage] = useState<boolean>(false);
  const [windowYears, setWindowYears] = useState<number | null>(null);
  const [tickerToAdd, setTickerToAdd] = useState<string>("GLD");
  const [copiedShare, setCopiedShare] = useState<boolean>(false);
  const [copiedReport, setCopiedReport] = useState<boolean>(false);
  const [highlightedTicker, setHighlightedTicker] = useState<string | null>(null);
  const [tickerBanner, setTickerBanner] = useState<string | null>(null);

  const lastPresetNonceRef = useRef<number | null>(null);
  const holdingsRef = useRef<PortfolioHolding[]>(holdings);
  holdingsRef.current = holdings;

  const t = TEXT[locale].portfolio;
  const tx = PORTFOLIO_EXTRA_TEXT[locale];
  const palette = useMemo(() => getChartPalette(theme), [theme]);

  const investableAssets = useMemo(
    () => (pricesData ? pricesData.assets.filter((a) => a.investable) : []),
    [pricesData]
  );

  const activePresetId = useMemo(
    () => (pricesData ? matchActivePresetId(holdings, pricesData.presets) : null),
    [holdings, pricesData]
  );

  useEffect(() => {
    if (!initialAddTicker || !pricesData) return;
    const normalizedTicker = initialAddTicker.trim().toUpperCase();
    const assetExists =
      pricesData.assets.some(
        (a) => a.investable && a.ticker.toUpperCase() === normalizedTicker
      ) && Boolean(pricesData.series[normalizedTicker]);

    if (assetExists) {
      const current = holdingsRef.current;
      const alreadyExists = current.some((h) => h.ticker.toUpperCase() === normalizedTicker);
      if (!alreadyExists) {
        onChangeHoldings([...current, { ticker: normalizedTicker, weight: 10 }]);
        setTickerBanner(`${normalizedTicker} ${tx.addedNotice}`);
      } else {
        setTickerBanner(`${normalizedTicker} ${tx.alreadyInNotice}`);
      }
      setHighlightedTicker(normalizedTicker);
    }
    onConsumeAddTicker?.();
  }, [initialAddTicker, pricesData, onChangeHoldings, onConsumeAddTicker, tx.addedNotice, tx.alreadyInNotice]);

  useEffect(() => {
    if (!tickerBanner && !highlightedTicker) return;
    const timer = window.setTimeout(() => {
      setHighlightedTicker(null);
      setTickerBanner(null);
    }, 3200);
    return () => window.clearTimeout(timer);
  }, [tickerBanner, highlightedTicker]);

  useEffect(() => {
    if (!presetSignal || !pricesData) return;
    if (lastPresetNonceRef.current === presetSignal.nonce) return;
    const targetPreset = pricesData.presets.find((p) => p.id === presetSignal.id);
    if (!targetPreset) {
      onConsumePresetSignal?.();
      return;
    }
    lastPresetNonceRef.current = presetSignal.nonce;
    onChangeHoldings(
      Object.entries(targetPreset.weights).map(([ticker, w]) => ({
        ticker,
        weight: Number((w * 100).toFixed(1)),
      }))
    );
    onConsumePresetSignal?.();
  }, [presetSignal, pricesData, onChangeHoldings, onConsumePresetSignal]);

  const rawWeightSum = useMemo(
    () => holdings.reduce((acc, h) => acc + (Number.isFinite(h.weight) ? Math.max(0, h.weight) : 0), 0),
    [holdings]
  );

  const analysis = useMemo(() => {
    if (!pricesData) return null;
    return analyzePortfolio(pricesData, holdings, sentimentHistory, {
      rebalanceMode,
      benchmark,
      riskFreeRatePct,
      txCostBps,
      useShrinkage,
      windowYears,
    });
  }, [
    pricesData,
    holdings,
    sentimentHistory,
    rebalanceMode,
    benchmark,
    riskFreeRatePct,
    txCostBps,
    useShrinkage,
    windowYears,
  ]);

  const equityOption: EChartsOption = useMemo(() => {
    if (!analysis) return {};
    return {
      backgroundColor: "transparent",
      color: [palette.accent, palette.benchmark],
      tooltip: {
        trigger: "axis",
        backgroundColor: palette.tooltipBg,
        borderColor: palette.tooltipBorder,
        textStyle: { color: palette.text, fontSize: 13 },
      },
      legend: {
        top: 0,
        left: 0,
        textStyle: { color: palette.textSecondary, fontSize: 12 },
      },
      grid: { left: 56, right: 28, top: 36, bottom: 28 },
      xAxis: {
        type: "category",
        data: analysis.dates,
        axisLine: { lineStyle: { color: palette.axisLine } },
        axisLabel: { color: palette.textMuted, fontSize: 12, hideOverlap: true },
      },
      yAxis: {
        type: "value",
        scale: true,
        splitLine: { lineStyle: { color: palette.gridLine } },
        axisLabel: { color: palette.textMuted, fontSize: 12 },
      },
      series: [
        {
          name: t.portLegend,
          type: "line",
          data: analysis.portfolioEquity,
          showSymbol: false,
          color: palette.accent,
          itemStyle: { color: palette.accent },
          lineStyle: { width: 2.2, color: palette.accent },
        },
        {
          name: `${t.benchLegend} (${benchmark})`,
          type: "line",
          data: analysis.benchmarkEquity,
          showSymbol: false,
          color: palette.benchmark,
          itemStyle: { color: palette.benchmark },
          lineStyle: { width: 1.6, type: "dashed", color: palette.benchmark },
        },
      ],
    };
  }, [analysis, benchmark, palette, t.portLegend, t.benchLegend]);

  const drawdownOption: EChartsOption = useMemo(() => {
    if (!analysis) return {};
    const ddAreaFill = theme === "light" ? "rgba(185, 28, 28, 0.14)" : "rgba(248, 113, 113, 0.18)";
    return {
      backgroundColor: "transparent",
      color: [palette.negative, palette.benchmark],
      tooltip: {
        trigger: "axis",
        backgroundColor: palette.tooltipBg,
        borderColor: palette.tooltipBorder,
        textStyle: { color: palette.text, fontSize: 13 },
      },
      legend: {
        top: 0,
        left: 0,
        textStyle: { color: palette.textSecondary, fontSize: 12 },
      },
      grid: { left: 56, right: 28, top: 36, bottom: 28 },
      xAxis: {
        type: "category",
        data: analysis.dates,
        axisLine: { lineStyle: { color: palette.axisLine } },
        axisLabel: { color: palette.textMuted, fontSize: 12, hideOverlap: true },
      },
      yAxis: {
        type: "value",
        max: 0,
        splitLine: { lineStyle: { color: palette.gridLine } },
        axisLabel: { color: palette.textMuted, fontSize: 12, formatter: "{value}%" },
      },
      series: [
        {
          name: `${t.portLegend} DD %`,
          type: "line",
          data: analysis.portfolioDrawdownPct,
          showSymbol: false,
          color: palette.negative,
          itemStyle: { color: palette.negative },
          lineStyle: { width: 1.8, color: palette.negative },
          areaStyle: { color: ddAreaFill },
        },
        {
          name: `${benchmark} DD %`,
          type: "line",
          data: analysis.benchmarkDrawdownPct,
          showSymbol: false,
          color: palette.benchmark,
          itemStyle: { color: palette.benchmark },
          lineStyle: { width: 1.4, type: "dashed", color: palette.benchmark },
        },
      ],
    };
  }, [analysis, benchmark, palette, theme, t.portLegend]);

  const riskContribOption: EChartsOption = useMemo(() => {
    if (!analysis) return {};
    const tickers = analysis.riskContributions.map((r) => r.ticker);
    return {
      backgroundColor: "transparent",
      color: [palette.accent, palette.warning],
      tooltip: {
        trigger: "axis",
        axisPointer: { type: "shadow" },
        backgroundColor: palette.tooltipBg,
        borderColor: palette.tooltipBorder,
        textStyle: { color: palette.text, fontSize: 13 },
      },
      legend: {
        top: 0,
        left: 0,
        textStyle: { color: palette.textSecondary, fontSize: 12 },
      },
      grid: { left: 52, right: 24, top: 36, bottom: 28 },
      xAxis: {
        type: "category",
        data: tickers,
        axisLabel: { color: palette.text, fontSize: 12 },
        axisLine: { lineStyle: { color: palette.axisLine } },
      },
      yAxis: {
        type: "value",
        splitLine: { lineStyle: { color: palette.gridLine } },
        axisLabel: { color: palette.textMuted, fontSize: 12, formatter: "{value}%" },
      },
      series: [
        {
          name: t.rcCap,
          type: "bar",
          barMaxWidth: 36,
          barGap: "22%",
          data: analysis.riskContributions.map((r) => safeZero(r.weightPct, 1)),
          itemStyle: { color: palette.accent, borderRadius: [2, 2, 0, 0] },
        },
        {
          name: t.rcRisk,
          type: "bar",
          barMaxWidth: 36,
          data: analysis.riskContributions.map((r) => safeZero(r.riskContributionPct, 1)),
          itemStyle: { color: palette.warning, borderRadius: [2, 2, 0, 0] },
        },
      ],
    };
  }, [analysis, palette, t.rcCap, t.rcRisk]);

  const frontierOption: EChartsOption = useMemo(() => {
    if (!analysis?.frontier) return {};
    const f = analysis.frontier;
    const cloudColor = theme === "light" ? "rgba(29, 78, 216, 0.24)" : "rgba(117, 164, 245, 0.30)";
    const minVolColor = palette.seriesColors[3] ?? "#A78BFA";
    return {
      backgroundColor: "transparent",
      color: [palette.accent, palette.warning, palette.positive, minVolColor],
      tooltip: {
        trigger: "item",
        backgroundColor: palette.tooltipBg,
        borderColor: palette.tooltipBorder,
        textStyle: { color: palette.text, fontSize: 13 },
        formatter: (params: unknown) => {
          const p = params as { seriesName: string; value: [number, number, number] };
          return `<strong>${p.seriesName}</strong><br/>${t.frontierRetAxis}: ${p.value[1]}%<br/>${t.frontierVolAxis}: ${p.value[0]}%<br/>Sharpe: ${p.value[2]}`;
        },
      },
      legend: {
        top: 0,
        left: 0,
        textStyle: { color: palette.textSecondary, fontSize: 12 },
      },
      grid: { left: 60, right: 26, top: 44, bottom: 52 },
      xAxis: {
        type: "value",
        name: t.frontierVolAxis,
        nameLocation: "middle",
        nameGap: 30,
        nameTextStyle: { color: palette.textSecondary, fontSize: 12 },
        scale: true,
        axisLine: { lineStyle: { color: palette.axisLine } },
        splitLine: { lineStyle: { color: palette.gridLine } },
        axisLabel: { color: palette.textMuted, fontSize: 12, hideOverlap: true, formatter: "{value}%" },
      },
      yAxis: {
        type: "value",
        name: t.frontierRetAxis,
        nameLocation: "middle",
        nameGap: 42,
        nameTextStyle: { color: palette.textSecondary, fontSize: 12 },
        scale: true,
        splitLine: { lineStyle: { color: palette.gridLine } },
        axisLabel: { color: palette.textMuted, fontSize: 12, formatter: "{value}%" },
      },
      series: [
        {
          name: t.frontierSim,
          type: "scatter",
          symbolSize: 3.5,
          data: f.cloud.map((pt) => [pt.volPct, pt.retPct, pt.sharpe]),
          itemStyle: { color: cloudColor },
        },
        {
          name: t.frontierCurrent,
          type: "scatter",
          symbolSize: 12,
          data: [[f.currentPoint.volPct, f.currentPoint.retPct, f.currentPoint.sharpe]],
          itemStyle: { color: palette.warning, borderColor: palette.bg, borderWidth: 2 },
        },
        {
          name: t.frontierMaxSharpe,
          type: "scatter",
          symbolSize: 12,
          data: [[f.maxSharpePoint.volPct, f.maxSharpePoint.retPct, f.maxSharpePoint.sharpe]],
          itemStyle: { color: palette.positive, borderColor: palette.bg, borderWidth: 2 },
        },
        {
          name: t.frontierMinVol,
          type: "scatter",
          symbolSize: 12,
          data: [[f.minVolPoint.volPct, f.minVolPoint.retPct, f.minVolPoint.sharpe]],
          itemStyle: { color: minVolColor, borderColor: palette.bg, borderWidth: 2 },
        },
      ],
    };
  }, [analysis, palette, theme, t]);

  const handleShareUrl = async () => {
    try {
      const url = new URL(window.location.href);
      const encoded = holdings
        .filter((h) => h.weight > 0)
        .map((h) => `${h.ticker}:${Number(h.weight.toFixed(1))}`)
        .join(",");
      if (encoded) {
        url.searchParams.set("assets", encoded);
      } else {
        url.searchParams.delete("assets");
      }
      await navigator.clipboard.writeText(url.toString());
      setCopiedShare(true);
      window.setTimeout(() => setCopiedShare(false), 1800);
    } catch {
      // Ignore clipboard failures in restricted contexts
    }
  };

  const handleCopyReport = async () => {
    if (!analysis) return;
    const md = buildMarkdownReport(analysis, rebalanceMode, benchmark, locale);
    try {
      await navigator.clipboard.writeText(md);
      setCopiedReport(true);
      window.setTimeout(() => setCopiedReport(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleDownloadReport = () => {
    if (!analysis) return;
    const md = buildMarkdownReport(analysis, rebalanceMode, benchmark, locale);
    const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `beta-atlas-risk-report-${analysis.endDate}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadCsv = () => {
    if (!analysis) return;
    const csv = buildBacktestCsv(analysis);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "beta-atlas-backtest.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  if (pricesError) {
    return (
      <div className="rounded-lg border border-[var(--negative)]/40 bg-[var(--bg-surface)] p-6 text-sm text-[var(--negative)]">
        {t.loadFail}
        {pricesError}
      </div>
    );
  }

  if (!pricesData) {
    return (
      <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-10 text-center text-sm text-[var(--text-secondary)]">
        {t.loadingMatrix}
      </div>
    );
  }

  const normalizeInUi = () => {
    if (rawWeightSum <= 0) return;
    onChangeHoldings(
      holdings.map((h) => ({
        ...h,
        weight: Number(((Math.max(0, h.weight) / rawWeightSum) * 100).toFixed(1)),
      }))
    );
  };

  const addHolding = () => {
    if (holdings.some((h) => h.ticker === tickerToAdd)) return;
    onChangeHoldings([...holdings, { ticker: tickerToAdd, weight: 10 }]);
  };

  return (
    <div className="space-y-6">
      {/* Builder & Controls */}
      <section className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
          <div>
            <h2 className="text-base font-semibold text-[var(--text-primary)]">{t.builderTitle}</h2>
            <p className="text-[13px] text-[var(--text-secondary)]">
              {t.builderSub}{" "}
              {analysis ? (
                <span className="tabular-nums font-medium text-[var(--text-primary)]">
                  {tx.actualWindowLabel}: {analysis.actualWindowLabel} ({analysis.commonStartDate} –{" "}
                  {analysis.endDate} · {analysis.tradingDays} {tx.tradingDaysUnit})
                </span>
              ) : (
                t.selectValid
              )}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleShareUrl}
              className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-1.5 text-[13px] text-[var(--text-primary)] transition-colors duration-150 hover:border-[var(--border-strong)] hover:bg-[var(--bg-elevated)]"
            >
              {copiedShare ? (
                <Check className="h-3.5 w-3.5 text-[var(--positive)]" />
              ) : (
                <Share2 className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
              )}
              {copiedShare ? t.linkCopied : t.shareUrl}
            </button>
            <button
              type="button"
              onClick={handleCopyReport}
              disabled={!analysis}
              className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-1.5 text-[13px] text-[var(--text-primary)] transition-colors duration-150 hover:border-[var(--border-strong)] hover:bg-[var(--bg-elevated)] disabled:opacity-40"
            >
              {copiedReport ? (
                <Check className="h-3.5 w-3.5 text-[var(--positive)]" />
              ) : (
                <Copy className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
              )}
              {copiedReport ? t.copiedMd : t.copyMd}
            </button>
            <button
              type="button"
              onClick={handleDownloadReport}
              disabled={!analysis}
              className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 py-1.5 text-[13px] font-medium text-[var(--text-primary)] transition-colors duration-150 hover:border-[var(--accent)] hover:text-[var(--accent)] disabled:opacity-40"
            >
              <Download className="h-3.5 w-3.5" />
              {t.exportMd}
            </button>
            <button
              type="button"
              onClick={handleDownloadCsv}
              disabled={!analysis}
              className="inline-flex items-center gap-1.5 rounded-md border border-[var(--accent)]/45 bg-[var(--accent-soft)] px-3 py-1.5 text-[13px] font-medium text-[var(--accent)] transition-colors duration-150 hover:border-[var(--accent)] disabled:opacity-40"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              {tx.exportCsv}
            </button>
          </div>
        </div>

        {/* Preset Portfolios + Window Toggle */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[13px] text-[var(--text-secondary)]">{t.presetsLabel}</span>
            {pricesData.presets.map((preset) => {
              const locPreset = PRESET_LABELS[locale][preset.id];
              const isActive = activePresetId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() =>
                    onChangeHoldings(
                      Object.entries(preset.weights).map(([ticker, w]) => ({
                        ticker,
                        weight: Number((w * 100).toFixed(1)),
                      }))
                    )
                  }
                  title={locPreset?.desc ?? preset.description}
                  className={`rounded-md border px-3 py-1.5 text-[13px] transition-colors duration-150 ${
                    isActive
                      ? "border-[var(--accent)] bg-[var(--accent-soft)] font-medium text-[var(--accent)]"
                      : "border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-primary)] hover:border-[var(--border-strong)]"
                  }`}
                >
                  {locPreset?.name ?? preset.name}
                </button>
              );
            })}
            {!activePresetId && (
              <span className="rounded-md bg-[var(--bg-subtle)] px-2.5 py-1 text-[13px] text-[var(--text-muted)]">
                {tx.customAllocation}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[13px] text-[var(--text-secondary)]">{tx.windowLabel}:</span>
            <div
              role="group"
              aria-label={tx.windowLabel}
              className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-0.5"
            >
              {WINDOW_OPTIONS.map((opt) => {
                const active = windowYears === opt.value;
                return (
                  <button
                    key={opt.label}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setWindowYears(opt.value)}
                    className={`tabular-nums rounded-md px-2.5 py-1 text-[13px] font-medium transition-colors duration-150 ${
                      active
                        ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs"
                        : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {tickerBanner && (
          <div className="mt-3 rounded-md border border-[var(--accent)]/40 bg-[var(--accent-soft)] px-3 py-2 text-[13px] font-medium text-[var(--accent)]">
            {tickerBanner}
          </div>
        )}

        {/* Holdings Editor + Simulation Parameters */}
        <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="flex flex-col justify-between gap-4 lg:col-span-7">
            <div className="divide-y divide-[var(--border-subtle)] border-y border-[var(--border-subtle)]">
              {holdings.map((h, idx) => {
                const isHighlighted = highlightedTicker === h.ticker.toUpperCase();
                return (
                  <div
                    key={h.ticker}
                    className={`flex flex-wrap items-center gap-3 px-2 py-2.5 transition-colors duration-200 ${
                      isHighlighted ? "bg-[var(--accent-soft)]" : "bg-transparent"
                    }`}
                  >
                    <span className="w-16 text-sm font-semibold text-[var(--text-primary)]">
                      {h.ticker}
                    </span>
                    <input
                      aria-label={`${h.ticker} weight slider`}
                      type="range"
                      min={0}
                      max={100}
                      step={1}
                      value={h.weight}
                      onChange={(e) => {
                        const next = [...holdings];
                        next[idx] = { ...h, weight: Number(e.target.value) };
                        onChangeHoldings(next);
                      }}
                      className="atlas-slider flex-1"
                    />
                    <input
                      aria-label={`${h.ticker} weight numeric`}
                      type="number"
                      min={0}
                      max={100}
                      step={0.5}
                      value={h.weight}
                      onChange={(e) => {
                        const next = [...holdings];
                        next[idx] = { ...h, weight: Math.max(0, Number(e.target.value) || 0) };
                        onChangeHoldings(next);
                      }}
                      className="tabular-nums w-20 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2 py-1 text-right text-[13px] text-[var(--text-primary)]"
                    />
                    <span className="text-[13px] text-[var(--text-secondary)]">%</span>
                    <button
                      type="button"
                      aria-label={`Remove ${h.ticker}`}
                      disabled={holdings.length <= 1}
                      onClick={() => onChangeHoldings(holdings.filter((_, i) => i !== idx))}
                      className="text-[var(--text-muted)] transition-colors duration-150 hover:text-[var(--negative)] disabled:opacity-30"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <select
                  aria-label="Add asset to portfolio"
                  value={tickerToAdd}
                  onChange={(e) => setTickerToAdd(e.target.value)}
                  className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2.5 py-1.5 text-[13px] text-[var(--text-primary)]"
                >
                  {investableAssets.map((a) => (
                    <option key={a.ticker} value={a.ticker}>
                      {a.ticker} — {a.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={addHolding}
                  className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-1.5 text-[13px] text-[var(--text-primary)] transition-colors duration-150 hover:border-[var(--border-strong)]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {t.addBtn}
                </button>
              </div>

              <div className="flex items-center gap-2 text-[13px]">
                <span
                  className={
                    Math.abs(rawWeightSum - 100) > 0.2
                      ? "text-[var(--warning)]"
                      : "text-[var(--text-secondary)]"
                  }
                >
                  {t.rawSum}{" "}
                  <span className="tabular-nums font-semibold">{rawWeightSum.toFixed(1)}%</span>
                </span>
                {Math.abs(rawWeightSum - 100) > 0.2 && (
                  <button
                    type="button"
                    onClick={normalizeInUi}
                    className="rounded-md border border-[var(--warning)]/60 px-2.5 py-0.5 text-[13px] text-[var(--warning)] transition-colors duration-150 hover:bg-[var(--warning)]/10"
                  >
                    {t.normBtn}
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 border-t border-[var(--border-subtle)] pt-4 sm:grid-cols-2 lg:col-span-5 lg:grid-cols-1 lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
            <label className="block text-[13px] text-[var(--text-secondary)]">
              {t.rebalLabel}
              <select
                value={rebalanceMode}
                onChange={(e) => setRebalanceMode(e.target.value as RebalanceMode)}
                className="mt-1 w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2 text-[13px] text-[var(--text-primary)]"
              >
                <option value="monthly">{t.rebalMonthly}</option>
                <option value="quarterly">{t.rebalQtr}</option>
                <option value="buy_and_hold">{t.rebalBh}</option>
              </select>
            </label>

            <label className="block text-[13px] text-[var(--text-secondary)]">
              {t.benchLabel}
              <select
                value={benchmark}
                onChange={(e) => setBenchmark(e.target.value as BenchmarkKey)}
                className="mt-1 w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2 text-[13px] text-[var(--text-primary)]"
              >
                <option value="SPY">SPY (S&amp;P 500)</option>
                <option value="QQQ">QQQ (Nasdaq-100)</option>
                <option value="CLASSIC_60_40">{t.benchClassic}</option>
              </select>
            </label>

            <label className="block text-[13px] text-[var(--text-secondary)]">
              {t.rfLabel}
              <select
                value={riskFreeRatePct}
                onChange={(e) => setRiskFreeRatePct(Number(e.target.value))}
                className="mt-1 w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2 text-[13px] text-[var(--text-primary)]"
              >
                <option value={0}>{t.rfZero}</option>
                <option value={2}>2.0%</option>
                <option value={4}>4.0%</option>
              </select>
            </label>

            <label className="block text-[13px] text-[var(--text-secondary)]">
              <span className="flex items-center justify-between">
                <span>{t.txCostLabel}</span>
                <span className="tabular-nums font-medium text-[var(--text-primary)]">{txCostBps} bps</span>
              </span>
              <input
                aria-label="One-way transaction cost in basis points"
                type="range"
                min={0}
                max={50}
                step={1}
                value={txCostBps}
                onChange={(e) => setTxCostBps(Number(e.target.value))}
                className="atlas-slider mt-2 w-full"
              />
            </label>

            <label className="flex cursor-pointer items-center gap-2.5 pt-1 text-[13px] text-[var(--text-primary)] sm:col-span-2 lg:col-span-1">
              <input
                type="checkbox"
                checked={useShrinkage}
                onChange={(e) => setUseShrinkage(e.target.checked)}
                className="atlas-checkbox"
              />
              <span>{t.shrinkLabel}</span>
            </label>
          </div>
        </div>
      </section>

      {analysis && (
        <>
          <PortfolioKpiGrid analysis={analysis} benchmark={benchmark} locale={locale} />

          {/* Cumulative Equity + Drawdown */}
          <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
              <h3 className="mb-2 text-base font-semibold text-[var(--text-primary)]">{t.equityTitle}</h3>
              <EChartBox
                option={equityOption}
                height={300}
                theme={theme}
                exportName="beta-atlas-equity-curve"
                exportLabel={tx.exportPngLabel}
              />
            </div>
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
              <h3 className="mb-2 text-base font-semibold text-[var(--text-primary)]">{t.ddTitle}</h3>
              <EChartBox
                option={drawdownOption}
                height={300}
                theme={theme}
                exportName="beta-atlas-drawdown"
                exportLabel={tx.exportPngLabel}
              />
            </div>
          </section>

          <PortfolioChartsExtra analysis={analysis} locale={locale} theme={theme} />

          {/* Risk Contribution + Stress Tests */}
          <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 lg:col-span-5">
              <div className="mb-2">
                <h3 className="text-base font-semibold text-[var(--text-primary)]">{t.rcTitle}</h3>
                <p className="text-[13px] text-[var(--text-secondary)]">{t.rcSub}</p>
              </div>
              <EChartBox
                option={riskContribOption}
                height={290}
                theme={theme}
                exportName="beta-atlas-risk-contribution"
                exportLabel={tx.exportPngLabel}
              />
            </div>

            <StressTestsCard analysis={analysis} benchmark={benchmark} locale={locale} />
          </section>

          {/* CNN Regime Attribution + Rolling Win Rates + Efficient Frontier */}
          <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <RegimeAndRollingColumn analysis={analysis} locale={locale} />

            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 lg:col-span-6">
              <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="text-base font-semibold text-[var(--text-primary)]">{t.frontierTitle}</h3>
                  <p className="text-[13px] text-[var(--text-secondary)]">
                    {t.frontierSubPrefix}{" "}
                    <span className="tabular-nums">
                      ({analysis.commonStartDate} – {analysis.endDate})
                    </span>
                  </p>
                </div>
                {analysis.frontier && (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const f = analysis.frontier!;
                        onChangeHoldings(
                          f.tickers.map((ticker, i) => ({
                            ticker,
                            weight: Number((f.maxSharpePoint.weights[i] * 100).toFixed(1)),
                          }))
                        );
                      }}
                      className="rounded-md border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-3 py-1.5 text-[13px] font-medium text-[var(--text-primary)] transition-colors duration-150 hover:border-[var(--positive)] hover:text-[var(--positive)]"
                    >
                      {t.applyMaxSharpe}{" "}
                      <span className="tabular-nums">
                        ({safeZero(analysis.frontier.maxSharpePoint.sharpe, 2).toFixed(2)})
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const f = analysis.frontier!;
                        onChangeHoldings(
                          f.tickers.map((ticker, i) => ({
                            ticker,
                            weight: Number((f.minVolPoint.weights[i] * 100).toFixed(1)),
                          }))
                        );
                      }}
                      className="rounded-md border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-3 py-1.5 text-[13px] font-medium text-[var(--text-primary)] transition-colors duration-150 hover:border-[var(--accent)] hover:text-[var(--accent)]"
                    >
                      {tx.applyMinVol}{" "}
                      <span className="tabular-nums">
                        ({safeZero(analysis.frontier.minVolPoint.volPct, 1).toFixed(1)}%)
                      </span>
                    </button>
                  </div>
                )}
              </div>

              {analysis.frontier ? (
                <EChartBox
                  option={frontierOption}
                  height={380}
                  theme={theme}
                  exportName="beta-atlas-efficient-frontier"
                  exportLabel={tx.exportPngLabel}
                />
              ) : (
                <div className="flex h-[320px] items-center justify-center text-[13px] text-[var(--text-secondary)]">
                  {t.frontierNeedRange}
                </div>
              )}
            </div>
          </section>

          <MonthlyHeatmapSection analysis={analysis} locale={locale} theme={theme} />
        </>
      )}
    </div>
  );
}
