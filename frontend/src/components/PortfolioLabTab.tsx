"use client";

import { useMemo, useState } from "react";
import type { EChartsOption } from "echarts";
import { Check, Copy, Download, Plus, Share2, Trash2 } from "lucide-react";
import EChartBox from "./EChartBox";
import {
  MONTH_LABELS_BY_LOCALE,
  PRESET_LABELS,
  STRESS_SCENARIO_LABELS,
  TEXT,
  translateRating,
  type Locale,
} from "@/lib/i18n";
import {
  analyzePortfolio,
  buildMarkdownReport,
  type BenchmarkKey,
  type PortfolioHolding,
  type RebalanceMode,
} from "@/lib/riskEngine";
import type { SentimentHistoryPoint, UniversePricesPayload } from "@/lib/types";

interface PortfolioLabTabProps {
  pricesData: UniversePricesPayload | null;
  pricesError: string | null;
  sentimentHistory: SentimentHistoryPoint[];
  holdings: PortfolioHolding[];
  onChangeHoldings: (next: PortfolioHolding[]) => void;
  locale: Locale;
}

function cellBg(val: number | null): string {
  if (val === null) return "bg-transparent text-[#9CA3AF]";
  if (val >= 6) return "bg-[#065F46] text-[#ECFDF5]";
  if (val >= 2) return "bg-[#064E3B] text-[#D1FAE5]";
  if (val > 0) return "bg-[#052E16] text-[#A7F3D0]";
  if (val <= -6) return "bg-[#7F1D1D] text-[#FEF2F2]";
  if (val <= -2) return "bg-[#450A0A] text-[#FECACA]";
  return "bg-[#2D0E12] text-[#FCA5A5]";
}

export default function PortfolioLabTab({
  pricesData,
  pricesError,
  sentimentHistory,
  holdings,
  onChangeHoldings,
  locale,
}: PortfolioLabTabProps) {
  const [rebalanceMode, setRebalanceMode] = useState<RebalanceMode>("monthly");
  const [benchmark, setBenchmark] = useState<BenchmarkKey>("SPY");
  const [riskFreeRatePct, setRiskFreeRatePct] = useState<number>(0);
  const [tickerToAdd, setTickerToAdd] = useState<string>("GLD");
  const [copiedShare, setCopiedShare] = useState<boolean>(false);
  const [copiedReport, setCopiedReport] = useState<boolean>(false);

  const t = TEXT[locale].portfolio;
  const monthLabels = MONTH_LABELS_BY_LOCALE[locale];

  const investableAssets = useMemo(
    () => (pricesData ? pricesData.assets.filter((a) => a.investable) : []),
    [pricesData]
  );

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
    });
  }, [pricesData, holdings, sentimentHistory, rebalanceMode, benchmark, riskFreeRatePct]);

  const equityOption: EChartsOption = useMemo(() => {
    if (!analysis) return {};
    return {
      backgroundColor: "transparent",
      tooltip: {
        trigger: "axis",
        backgroundColor: "#111827",
        borderColor: "#334155",
        textStyle: { color: "#F3F4F6", fontSize: 12 },
      },
      legend: {
        top: 0,
        right: 8,
        textStyle: { color: "#9CA3AF", fontSize: 12 },
      },
      grid: { left: 54, right: 16, top: 32, bottom: 28 },
      xAxis: {
        type: "category",
        data: analysis.dates,
        axisLine: { lineStyle: { color: "#1F2937" } },
        axisLabel: { color: "#9CA3AF", fontSize: 11 },
      },
      yAxis: {
        type: "value",
        scale: true,
        splitLine: { lineStyle: { color: "#1F2937" } },
        axisLabel: { color: "#9CA3AF", fontSize: 11 },
      },
      series: [
        {
          name: t.portLegend,
          type: "line",
          data: analysis.portfolioEquity,
          showSymbol: false,
          lineStyle: { width: 2.2, color: "#38BDF8" },
        },
        {
          name: `${t.benchLegend} (${benchmark})`,
          type: "line",
          data: analysis.benchmarkEquity,
          showSymbol: false,
          lineStyle: { width: 1.6, type: "dashed", color: "#9CA3AF" },
        },
      ],
    };
  }, [analysis, benchmark, t.portLegend, t.benchLegend]);

  const drawdownOption: EChartsOption = useMemo(() => {
    if (!analysis) return {};
    return {
      backgroundColor: "transparent",
      tooltip: {
        trigger: "axis",
        backgroundColor: "#111827",
        borderColor: "#334155",
        textStyle: { color: "#F3F4F6", fontSize: 12 },
      },
      legend: {
        top: 0,
        right: 8,
        textStyle: { color: "#9CA3AF", fontSize: 12 },
      },
      grid: { left: 54, right: 16, top: 32, bottom: 28 },
      xAxis: {
        type: "category",
        data: analysis.dates,
        axisLine: { lineStyle: { color: "#1F2937" } },
        axisLabel: { color: "#9CA3AF", fontSize: 11 },
      },
      yAxis: {
        type: "value",
        max: 0,
        splitLine: { lineStyle: { color: "#1F2937" } },
        axisLabel: { color: "#9CA3AF", fontSize: 11, formatter: "{value}%" },
      },
      series: [
        {
          name: `${t.portLegend} DD %`,
          type: "line",
          data: analysis.portfolioDrawdownPct,
          showSymbol: false,
          lineStyle: { width: 1.8, color: "#EF4444" },
          areaStyle: { color: "rgba(239, 68, 68, 0.18)" },
        },
        {
          name: `${benchmark} DD %`,
          type: "line",
          data: analysis.benchmarkDrawdownPct,
          showSymbol: false,
          lineStyle: { width: 1.4, type: "dashed", color: "#9CA3AF" },
        },
      ],
    };
  }, [analysis, benchmark, t.portLegend]);

  const riskContribOption: EChartsOption = useMemo(() => {
    if (!analysis) return {};
    const tickers = analysis.riskContributions.map((r) => r.ticker);
    return {
      backgroundColor: "transparent",
      tooltip: {
        trigger: "axis",
        axisPointer: { type: "shadow" },
        backgroundColor: "#111827",
        borderColor: "#334155",
        textStyle: { color: "#F3F4F6", fontSize: 12 },
      },
      legend: {
        top: 0,
        right: 8,
        textStyle: { color: "#9CA3AF", fontSize: 12 },
      },
      grid: { left: 52, right: 20, top: 34, bottom: 28 },
      xAxis: {
        type: "category",
        data: tickers,
        axisLabel: { color: "#F3F4F6", fontSize: 12 },
        axisLine: { lineStyle: { color: "#1F2937" } },
      },
      yAxis: {
        type: "value",
        splitLine: { lineStyle: { color: "#1F2937" } },
        axisLabel: { color: "#9CA3AF", fontSize: 11, formatter: "{value}%" },
      },
      series: [
        {
          name: t.rcCap,
          type: "bar",
          data: analysis.riskContributions.map((r) => Number(r.weightPct.toFixed(1))),
          itemStyle: { color: "#38BDF8", borderRadius: [3, 3, 0, 0] },
        },
        {
          name: t.rcRisk,
          type: "bar",
          data: analysis.riskContributions.map((r) => Number(r.riskContributionPct.toFixed(1))),
          itemStyle: { color: "#F59E0B", borderRadius: [3, 3, 0, 0] },
        },
      ],
    };
  }, [analysis, t.rcCap, t.rcRisk]);

  const frontierOption: EChartsOption = useMemo(() => {
    if (!analysis?.frontier) return {};
    const f = analysis.frontier;
    return {
      backgroundColor: "transparent",
      tooltip: {
        trigger: "item",
        backgroundColor: "#111827",
        borderColor: "#334155",
        textStyle: { color: "#F3F4F6", fontSize: 12 },
        formatter: (params: unknown) => {
          const p = params as { seriesName: string; value: [number, number, number] };
          return `<strong>${p.seriesName}</strong><br/>${t.frontierRetAxis}: ${p.value[1]}%<br/>${t.frontierVolAxis}: ${p.value[0]}%<br/>Sharpe: ${p.value[2]}`;
        },
      },
      legend: {
        top: 0,
        right: 8,
        textStyle: { color: "#9CA3AF", fontSize: 12 },
      },
      grid: { left: 60, right: 20, top: 42, bottom: 52 },
      xAxis: {
        type: "value",
        name: t.frontierVolAxis,
        nameLocation: "middle",
        nameGap: 30,
        nameTextStyle: { color: "#9CA3AF", fontSize: 12 },
        scale: true,
        splitLine: { lineStyle: { color: "#1F2937" } },
        axisLabel: { color: "#9CA3AF", fontSize: 11, formatter: "{value}%" },
      },
      yAxis: {
        type: "value",
        name: t.frontierRetAxis,
        nameLocation: "middle",
        nameGap: 42,
        nameTextStyle: { color: "#9CA3AF", fontSize: 12 },
        scale: true,
        splitLine: { lineStyle: { color: "#1F2937" } },
        axisLabel: { color: "#9CA3AF", fontSize: 11, formatter: "{value}%" },
      },
      series: [
        {
          name: t.frontierSim,
          type: "scatter",
          symbolSize: 5,
          data: f.cloud.map((pt) => [pt.volPct, pt.retPct, pt.sharpe]),
          itemStyle: { color: "rgba(56, 189, 248, 0.25)" },
        },
        {
          name: t.frontierCurrent,
          type: "scatter",
          symbolSize: 15,
          data: [[f.currentPoint.volPct, f.currentPoint.retPct, f.currentPoint.sharpe]],
          itemStyle: { color: "#F59E0B", borderColor: "#0B0F17", borderWidth: 2 },
        },
        {
          name: t.frontierMaxSharpe,
          type: "scatter",
          symbolSize: 15,
          data: [[f.maxSharpePoint.volPct, f.maxSharpePoint.retPct, f.maxSharpePoint.sharpe]],
          itemStyle: { color: "#10B981", borderColor: "#0B0F17", borderWidth: 2 },
        },
        {
          name: t.frontierMinVol,
          type: "scatter",
          symbolSize: 15,
          data: [[f.minVolPoint.volPct, f.minVolPoint.retPct, f.minVolPoint.sharpe]],
          itemStyle: { color: "#A78BFA", borderColor: "#0B0F17", borderWidth: 2 },
        },
      ],
    };
  }, [analysis, t]);

  const handleShareUrl = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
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

  if (pricesError) {
    return (
      <div className="rounded-xl border border-[#EF4444]/40 bg-[#111827] p-6 text-sm text-[#FCA5A5]">
        {t.loadFail}
        {pricesError}
      </div>
    );
  }

  if (!pricesData) {
    return (
      <div className="rounded-xl border border-[#1F2937] bg-[#111827] p-10 text-center text-sm text-[#9CA3AF]">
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
      <section className="rounded-xl border border-[#1F2937] bg-[#111827] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1F2937] pb-4">
          <div>
            <h2 className="text-base font-semibold text-[#F3F4F6]">{t.builderTitle}</h2>
            <p className="text-[13px] text-[#9CA3AF]">
              {t.builderSub}{" "}
              {analysis ? `${analysis.commonStartDate} – ${analysis.endDate}` : t.selectValid}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleShareUrl}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#334155] bg-[#0B0F17] px-3 py-1.5 text-[13px] text-[#F3F4F6] hover:border-[#38BDF8]"
            >
              {copiedShare ? <Check className="h-3.5 w-3.5 text-[#10B981]" /> : <Share2 className="h-3.5 w-3.5" />}
              {copiedShare ? t.linkCopied : t.shareUrl}
            </button>
            <button
              type="button"
              onClick={handleCopyReport}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#334155] bg-[#0B0F17] px-3 py-1.5 text-[13px] text-[#F3F4F6] hover:border-[#38BDF8]"
            >
              {copiedReport ? <Check className="h-3.5 w-3.5 text-[#10B981]" /> : <Copy className="h-3.5 w-3.5" />}
              {copiedReport ? t.copiedMd : t.copyMd}
            </button>
            <button
              type="button"
              onClick={handleDownloadReport}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#38BDF8] px-3 py-1.5 text-[13px] font-semibold text-[#0B0F17] hover:bg-[#7DD3FC]"
            >
              <Download className="h-3.5 w-3.5" />
              {t.exportMd}
            </button>
          </div>
        </div>

        {/* Preset Portfolios */}
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="text-[13px] text-[#9CA3AF]">{t.presetsLabel}</span>
          {pricesData.presets.map((preset) => {
            const locPreset = PRESET_LABELS[locale][preset.id];
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() =>
                  onChangeHoldings(
                    Object.entries(preset.weights).map(([ticker, w]) => ({
                      ticker,
                      weight: Number((w * 100).toFixed(1)),
                    }))
                  )
                }
                title={locPreset?.desc ?? preset.description}
                className="rounded-lg border border-[#334155] bg-[#0B0F17] px-3 py-1.5 text-[13px] text-[#F3F4F6] transition-colors duration-150 hover:border-[#38BDF8]"
              >
                {locPreset?.name ?? preset.name}
              </button>
            );
          })}
        </div>

        {/* Holdings Editor + Simulation Parameters */}
        <div className="mt-4 grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-2.5 lg:col-span-7">
            {holdings.map((h, idx) => (
              <div
                key={h.ticker}
                className="flex flex-wrap items-center gap-3 rounded-lg border border-[#1F2937] bg-[#0B0F17] px-3 py-2"
              >
                <span className="w-16 text-sm font-semibold text-[#F3F4F6]">{h.ticker}</span>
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
                  className="h-1.5 flex-1 accent-[#38BDF8]"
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
                  className="tabular-nums w-20 rounded border border-[#334155] bg-[#111827] px-2 py-1 text-right text-[13px] text-[#F3F4F6]"
                />
                <span className="text-[13px] text-[#9CA3AF]">%</span>
                <button
                  type="button"
                  aria-label={`Remove ${h.ticker}`}
                  disabled={holdings.length <= 1}
                  onClick={() => onChangeHoldings(holdings.filter((_, i) => i !== idx))}
                  className="text-[#9CA3AF] hover:text-[#EF4444] disabled:opacity-30"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex items-center gap-2">
                <select
                  aria-label="Add asset to portfolio"
                  value={tickerToAdd}
                  onChange={(e) => setTickerToAdd(e.target.value)}
                  className="rounded-lg border border-[#334155] bg-[#0B0F17] px-2.5 py-1.5 text-[13px] text-[#F3F4F6]"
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
                  className="inline-flex items-center gap-1 rounded-lg border border-[#334155] bg-[#0B0F17] px-3 py-1.5 text-[13px] text-[#F3F4F6] hover:border-[#38BDF8]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {t.addBtn}
                </button>
              </div>

              <div className="flex items-center gap-2 text-[13px]">
                <span className={Math.abs(rawWeightSum - 100) > 0.2 ? "text-[#F59E0B]" : "text-[#9CA3AF]"}>
                  {t.rawSum} <span className="tabular-nums font-semibold">{rawWeightSum.toFixed(1)}%</span>
                </span>
                {Math.abs(rawWeightSum - 100) > 0.2 && (
                  <button
                    type="button"
                    onClick={normalizeInUi}
                    className="rounded border border-[#F59E0B]/60 px-2 py-0.5 text-[#F59E0B] hover:bg-[#F59E0B]/10"
                  >
                    {t.normBtn}
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 lg:col-span-5 lg:grid-cols-1">
            <label className="block text-[13px] text-[#9CA3AF]">
              {t.rebalLabel}
              <select
                value={rebalanceMode}
                onChange={(e) => setRebalanceMode(e.target.value as RebalanceMode)}
                className="mt-1 w-full rounded-lg border border-[#334155] bg-[#0B0F17] px-3 py-2 text-[13px] text-[#F3F4F6]"
              >
                <option value="monthly">{t.rebalMonthly}</option>
                <option value="buy_and_hold">{t.rebalBh}</option>
              </select>
            </label>

            <label className="block text-[13px] text-[#9CA3AF]">
              {t.benchLabel}
              <select
                value={benchmark}
                onChange={(e) => setBenchmark(e.target.value as BenchmarkKey)}
                className="mt-1 w-full rounded-lg border border-[#334155] bg-[#0B0F17] px-3 py-2 text-[13px] text-[#F3F4F6]"
              >
                <option value="SPY">SPY (S&amp;P 500)</option>
                <option value="QQQ">QQQ (Nasdaq-100)</option>
                <option value="CLASSIC_60_40">{t.benchClassic}</option>
              </select>
            </label>

            <label className="block text-[13px] text-[#9CA3AF]">
              {t.rfLabel}
              <select
                value={riskFreeRatePct}
                onChange={(e) => setRiskFreeRatePct(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-[#334155] bg-[#0B0F17] px-3 py-2 text-[13px] text-[#F3F4F6]"
              >
                <option value={0}>{t.rfZero}</option>
                <option value={2}>2.0%</option>
                <option value={4}>4.0%</option>
              </select>
            </label>
          </div>
        </div>
      </section>

      {analysis && (
        <>
          {/* Core KPI Strip */}
          <section className="grid grid-cols-2 divide-y divide-[#1F2937] rounded-xl border border-[#1F2937] bg-[#111827] sm:grid-cols-3 sm:divide-x lg:grid-cols-6 lg:divide-y-0">
            {[
              {
                label: t.kpiCagr,
                val: `${analysis.cagrPct.toFixed(2)}%`,
                sub: `${benchmark}: ${analysis.benchmarkCagrPct.toFixed(2)}%`,
                tone: analysis.cagrPct >= 0 ? "text-[#10B981]" : "text-[#EF4444]",
              },
              {
                label: t.kpiVol,
                val: `${analysis.annVolPct.toFixed(2)}%`,
                sub: `${t.kpiExcess}: ${analysis.excessReturnAnnPct > 0 ? "+" : ""}${analysis.excessReturnAnnPct}%`,
                tone: "text-[#F3F4F6]",
              },
              {
                label: t.kpiSharpe,
                val: `${analysis.sharpe.toFixed(2)} / ${analysis.sortino.toFixed(2)}`,
                sub: `Calmar: ${analysis.calmar.toFixed(2)}`,
                tone: "text-[#38BDF8]",
              },
              {
                label: t.kpiMaxDd,
                val: `${analysis.maxDrawdownPct.toFixed(2)}%`,
                sub: `${t.kpiUnderwater}: ${analysis.maxUnderwaterDays}${t.kpiDays}`,
                tone: "text-[#EF4444]",
              },
              {
                label: t.kpiVar95,
                val: `${analysis.var95Pct.toFixed(2)}% / ${analysis.cvar95Pct.toFixed(2)}%`,
                sub: `${t.kpiParamVar}: ${analysis.paramVar95Pct.toFixed(2)}%`,
                tone: "text-[#F59E0B]",
              },
              {
                label: t.kpiVar99,
                val: `${analysis.var99Pct.toFixed(2)}% / ${analysis.cvar99Pct.toFixed(2)}%`,
                sub: `${t.kpiInfo}: ${analysis.informationRatio.toFixed(2)}`,
                tone: "text-[#F59E0B]",
              },
            ].map((kpi) => (
              <div key={kpi.label} className="p-4">
                <div className="text-[13px] text-[#9CA3AF]">{kpi.label}</div>
                <div className={`tabular-nums mt-1 text-lg font-bold ${kpi.tone}`}>{kpi.val}</div>
                <div className="tabular-nums mt-0.5 text-[13px] text-[#9CA3AF]">{kpi.sub}</div>
              </div>
            ))}
          </section>

          {/* Cumulative Equity + Drawdown */}
          <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="rounded-xl border border-[#1F2937] bg-[#111827] p-5">
              <h3 className="mb-2 text-base font-semibold text-[#F3F4F6]">{t.equityTitle}</h3>
              <EChartBox option={equityOption} height={300} />
            </div>
            <div className="rounded-xl border border-[#1F2937] bg-[#111827] p-5">
              <h3 className="mb-2 text-base font-semibold text-[#F3F4F6]">{t.ddTitle}</h3>
              <EChartBox option={drawdownOption} height={300} />
            </div>
          </section>

          {/* Risk Contribution + Stress Tests */}
          <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="rounded-xl border border-[#1F2937] bg-[#111827] p-5 lg:col-span-5">
              <div className="mb-2">
                <h3 className="text-base font-semibold text-[#F3F4F6]">{t.rcTitle}</h3>
                <p className="text-[13px] text-[#9CA3AF]">{t.rcSub}</p>
              </div>
              <EChartBox option={riskContribOption} height={290} />
            </div>

            <div className="rounded-xl border border-[#1F2937] bg-[#111827] p-5 lg:col-span-7">
              <div className="mb-3">
                <h3 className="text-base font-semibold text-[#F3F4F6]">{t.stressTitle}</h3>
                <p className="text-[13px] text-[#9CA3AF]">{t.stressSub}</p>
              </div>
              <div className="divide-y divide-[#1F2937]">
                {analysis.stressTests.map((st) => (
                  <div key={st.id} className="py-3 first:pt-0 last:pb-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="text-sm font-semibold text-[#F3F4F6]">
                          {STRESS_SCENARIO_LABELS[locale][st.id] ?? st.name}
                        </div>
                        <div className="text-[13px] text-[#9CA3AF]">
                          {st.period} · {t.weightCovered}{" "}
                          <span className="tabular-nums text-[#F3F4F6]">{st.coveredWeightPct}%</span>
                        </div>
                      </div>
                      {st.applicable ? (
                        <div className="flex items-center gap-5 text-right">
                          <div>
                            <div className="text-[13px] text-[#9CA3AF]">{t.portRet}</div>
                            <div
                              className={`tabular-nums text-sm font-bold ${
                                (st.portfolioReturnPct ?? 0) >= 0 ? "text-[#10B981]" : "text-[#EF4444]"
                              }`}
                            >
                              {st.portfolioReturnPct}%
                            </div>
                          </div>
                          <div>
                            <div className="text-[13px] text-[#9CA3AF]">{benchmark}</div>
                            <div
                              className={`tabular-nums text-sm font-semibold ${
                                (st.benchmarkReturnPct ?? 0) >= 0 ? "text-[#10B981]" : "text-[#EF4444]"
                              }`}
                            >
                              {st.benchmarkReturnPct}%
                            </div>
                          </div>
                          <div>
                            <div className="text-[13px] text-[#9CA3AF]">{t.maxDdShort}</div>
                            <div className="tabular-nums text-sm font-semibold text-[#EF4444]">
                              {st.maxDrawdownPct}%
                            </div>
                          </div>
                        </div>
                      ) : (
                        <span className="text-[13px] text-[#F59E0B]">{t.notApplicable}</span>
                      )}
                    </div>
                    {st.excludedTickers.length > 0 && (
                      <div className="mt-1.5 text-[13px] text-[#F59E0B]">
                        {t.excludedPrefix}{" "}
                        {st.excludedTickers
                          .map((e) => `${e.ticker} (${e.firstDate ?? "N/A"})`)
                          .join(", ")}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* CNN Regime Attribution + Rolling Win Rates + Efficient Frontier */}
          <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="space-y-6 lg:col-span-6">
              <div className="rounded-xl border border-[#1F2937] bg-[#111827] p-5">
                <div className="mb-3">
                  <h3 className="text-base font-semibold text-[#F3F4F6]">{t.regimePortTitle}</h3>
                  <p className="text-[13px] text-[#9CA3AF]">
                    {t.regimePortSubPrefix} {analysis.regimeAttribution.sampleDays} {t.regimePortSubSuffix}
                  </p>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-[13px]">
                    <thead>
                      <tr className="border-b border-[#1F2937] text-[#9CA3AF]">
                        <th className="py-2 font-medium">{t.colBucket}</th>
                        <th className="px-2 py-2 font-medium">{t.colDays}</th>
                        <th className="px-2 py-2 font-medium">{t.colAnnRet}</th>
                        <th className="px-2 py-2 font-medium">{t.colAnnVol}</th>
                        <th className="pl-2 py-2 font-medium">{t.colWinRate}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#1F2937]">
                      {analysis.regimeAttribution.rows.map((r) => (
                        <tr key={r.bucket}>
                          <td className="py-2 text-[#F3F4F6]">{translateRating(r.bucket, locale)}</td>
                          <td className="tabular-nums px-2 py-2 text-[#9CA3AF]">{r.days}</td>
                          <td
                            className={`tabular-nums px-2 py-2 font-medium ${
                              (r.annReturnPct ?? 0) >= 0 ? "text-[#10B981]" : "text-[#EF4444]"
                            }`}
                          >
                            {r.annReturnPct !== null ? `${r.annReturnPct}%` : "—"}
                          </td>
                          <td className="tabular-nums px-2 py-2 text-[#F3F4F6]">
                            {r.annVolPct !== null ? `${r.annVolPct}%` : "—"}
                          </td>
                          <td className="tabular-nums pl-2 py-2 text-[#F3F4F6]">
                            {r.winRatePct !== null ? `${r.winRatePct}%` : "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="rounded-xl border border-[#1F2937] bg-[#111827] p-5">
                <h3 className="mb-3 text-base font-semibold text-[#F3F4F6]">{t.rollingTitle}</h3>
                <div className="divide-y divide-[#1F2937]">
                  {analysis.rollingStats.map((rs, i) => (
                    <div key={rs.horizonLabel} className="grid grid-cols-4 gap-2 py-3 first:pt-0 last:pb-0 text-[13px]">
                      <div>
                        <div className="font-semibold text-[#F3F4F6]">
                          {i === 0 ? t.rolling1Y : t.rolling3Y}
                        </div>
                        <div className="tabular-nums text-[#9CA3AF]">
                          {rs.windowsCount} {t.windowsSuffix}
                        </div>
                      </div>
                      <div>
                        <div className="text-[#9CA3AF]">{t.colWinRate}</div>
                        <div className="tabular-nums font-semibold text-[#10B981]">
                          {rs.winRatePct !== null ? `${rs.winRatePct}%` : "—"}
                        </div>
                      </div>
                      <div>
                        <div className="text-[#9CA3AF]">{t.medianLabel}</div>
                        <div className="tabular-nums font-semibold text-[#F3F4F6]">
                          {rs.medianReturnPct !== null ? `${rs.medianReturnPct}%` : "—"}
                        </div>
                      </div>
                      <div>
                        <div className="text-[#9CA3AF]">{t.worstBestLabel}</div>
                        <div className="tabular-nums font-medium text-[#F3F4F6]">
                          {rs.worstReturnPct !== null ? `${rs.worstReturnPct}% / ${rs.bestReturnPct}%` : "—"}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-[#1F2937] bg-[#111827] p-5 lg:col-span-6">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-semibold text-[#F3F4F6]">{t.frontierTitle}</h3>
                  <p className="text-[13px] text-[#9CA3AF]">
                    {t.frontierSubPrefix} ({analysis.commonStartDate} – {analysis.endDate})
                  </p>
                </div>
                {analysis.frontier && (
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
                    className="rounded-lg border border-[#10B981]/60 bg-[#10B981]/10 px-3 py-1.5 text-[13px] font-medium text-[#10B981] hover:bg-[#10B981]/20"
                  >
                    {t.applyMaxSharpe} ({analysis.frontier.maxSharpePoint.sharpe})
                  </button>
                )}
              </div>

              {analysis.frontier ? (
                <EChartBox option={frontierOption} height={380} />
              ) : (
                <div className="flex h-[320px] items-center justify-center text-[13px] text-[#9CA3AF]">
                  {t.frontierNeedRange}
                </div>
              )}
            </div>
          </section>

          {/* Monthly Returns Heatmap Table */}
          <section className="rounded-xl border border-[#1F2937] bg-[#111827] p-5">
            <h3 className="mb-3 text-base font-semibold text-[#F3F4F6]">{t.heatmapTitle}</h3>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-center text-[13px]">
                <thead>
                  <tr className="border-b border-[#1F2937] text-[#9CA3AF]">
                    <th className="py-2 pr-3 text-left font-medium">{t.colYear}</th>
                    {monthLabels.map((m) => (
                      <th key={m} className="px-1.5 py-2 font-medium">
                        {m}
                      </th>
                    ))}
                    <th className="pl-2 py-2 font-semibold text-[#F3F4F6]">YTD</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1F2937]">
                  {analysis.monthlyHeatmap.map((row) => (
                    <tr key={row.year}>
                      <td className="tabular-nums py-1.5 pr-3 text-left font-semibold text-[#F3F4F6]">
                        {row.year}
                      </td>
                      {row.months.map((val, idx) => (
                        <td key={idx} className="p-0.5">
                          <div className={`tabular-nums rounded px-1.5 py-1 ${cellBg(val)}`}>
                            {val !== null ? val.toFixed(1) : "—"}
                          </div>
                        </td>
                      ))}
                      <td className="p-0.5">
                        <div className={`tabular-nums rounded px-2 py-1 font-semibold ${cellBg(row.ytd)}`}>
                          {row.ytd !== null ? row.ytd.toFixed(1) : "—"}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
