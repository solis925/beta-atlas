"use client";

import { useMemo, useState } from "react";
import type { EChartsOption } from "echarts";
import { RotateCcw } from "lucide-react";
import EChartBox from "../EChartBox";
import type { Locale } from "@/lib/i18n";
import { PORTFOLIO_EXTRA_TEXT, type PortfolioExtraText } from "@/lib/i18nPortfolio";
import {
  runBootstrapForecast,
  runPortfolioShockScenario,
  safeZero,
  type PortfolioAnalysisResult,
} from "@/lib/riskEngine";
import {
  CHART_FONT_FAMILY,
  createBaseChartConfig,
  formatTooltipCard,
  getChartPalette,
  type ThemeMode,
} from "@/lib/theme";
import type { UniversePricesPayload } from "@/lib/types";

interface PortfolioAdvancedAnalyticsProps {
  analysis: PortfolioAnalysisResult;
  pricesData: UniversePricesPayload;
  locale: Locale;
  theme: ThemeMode;
}

function fmtUsd(val: number): string {
  const clean = safeZero(val, 0);
  const sign = clean < 0 ? "-" : "";
  return `${sign}$${Math.abs(clean).toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
}

function fmtSigned(val: number, decimals: number = 2, suffix: string = "%"): string {
  const clean = safeZero(val, decimals);
  const sign = clean > 0 ? "+" : "";
  return `${sign}${clean.toFixed(decimals)}${suffix}`;
}

function translateFactorName(id: string, tx: PortfolioExtraText, fallback: string): string {
  switch (id) {
    case "market":
      return tx.factorMarket;
    case "duration":
      return tx.factorDuration;
    case "credit":
      return tx.factorCredit;
    case "size":
      return tx.factorSize;
    case "style":
      return tx.factorStyle;
    case "gold":
      return tx.factorGold;
    default:
      return fallback;
  }
}

export function PortfolioFactorsAndTailSection({
  analysis,
  locale,
  theme,
}: {
  analysis: PortfolioAnalysisResult;
  locale: Locale;
  theme: ThemeMode;
}) {
  const tx = PORTFOLIO_EXTRA_TEXT[locale];
  const palette = useMemo(() => getChartPalette(theme), [theme]);
  const s = analysis.advancedStats;
  const fa = analysis.factorAttribution;

  const factorBarOption: EChartsOption = useMemo(() => {
    if (!fa || fa.factors.length === 0) return {};
    const base = createBaseChartConfig(theme, { trigger: "axis", axisPointerType: "shadow" });
    const ordered = [...fa.factors].reverse();
    const labels = ordered.map((f) => translateFactorName(f.id, tx, f.name));
    return {
      ...base,
      legend: undefined,
      tooltip: {
        ...base.tooltip,
        formatter: (params: unknown) => {
          const list = params as Array<{ dataIndex?: number }>;
          const idx = list?.[0]?.dataIndex ?? 0;
          const item = ordered[idx];
          if (!item) return "";
          return formatTooltipCard(
            translateFactorName(item.id, tx, item.name),
            [
              { label: tx.colFactorProxy, value: item.proxyLabel },
              {
                label: tx.colFactorBeta,
                value: fmtSigned(item.beta, 3, ""),
                color: item.beta >= 0 ? palette.accent : palette.negative,
                bold: true,
              },
              { label: tx.colFactorTstat, value: safeZero(item.tStat, 2).toFixed(2) },
            ],
            theme
          );
        },
      },
      grid: { left: 96, right: 24, top: 14, bottom: 28 },
      xAxis: {
        type: "value",
        splitLine: { lineStyle: { color: palette.gridLine } },
        axisLine: { lineStyle: { color: palette.axisLine } },
        axisLabel: { color: palette.textMuted, fontSize: 12, fontFamily: CHART_FONT_FAMILY },
      },
      yAxis: {
        type: "category",
        data: labels,
        axisLine: { lineStyle: { color: palette.axisLine } },
        axisLabel: { color: palette.text, fontSize: 12, fontFamily: CHART_FONT_FAMILY },
      },
      series: [
        {
          type: "bar",
          barMaxWidth: 20,
          data: ordered.map((f) => ({
            value: safeZero(f.beta, 3),
            itemStyle: {
              color: f.beta >= 0 ? palette.accent : palette.negative,
              borderRadius: f.beta >= 0 ? [0, 3, 3, 0] : [3, 0, 0, 3],
            },
          })),
        },
      ],
    };
  }, [fa, palette, theme, tx]);

  const tailMetrics = [
    { label: tx.statDailyWinRate, val: `${safeZero(s.dailyWinRatePct, 1).toFixed(1)}%` },
    { label: tx.statMonthlyWinRate, val: `${safeZero(s.monthlyWinRatePct, 1).toFixed(1)}%` },
    { label: tx.statProfitFactor, val: s.profitFactor !== null ? s.profitFactor.toFixed(2) : "—" },
    { label: tx.statPayoffRatio, val: s.payoffRatio !== null ? s.payoffRatio.toFixed(2) : "—" },
    { label: tx.statOmega, val: s.omegaRatio !== null ? s.omegaRatio.toFixed(2) : "—" },
    { label: tx.statTailRatio, val: s.tailRatio !== null ? s.tailRatio.toFixed(2) : "—" },
    { label: tx.statUlcer, val: `${safeZero(s.ulcerIndex, 2).toFixed(2)}%` },
    { label: tx.statMartin, val: safeZero(s.martinRatio, 2).toFixed(2) },
    {
      label: tx.statCfVar95,
      val: `${safeZero(s.cornishFisherVar95Pct, 2).toFixed(2)}%`,
      tone: "text-[var(--warning)]",
    },
  ];

  return (
    <div id="portfolio-factors" className="scroll-mt-24 space-y-6">
      {/* Tail Risk Metrics + Top-5 Drawdown Episodes */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="atlas-card p-5 lg:col-span-5">
          <div className="mb-3">
            <h3 className="text-base font-semibold text-[var(--text-primary)]">{tx.advancedStatsTitle}</h3>
            <p className="text-[13px] text-[var(--text-secondary)]">{tx.advancedStatsSub}</p>
          </div>
          <div className="grid grid-cols-3 gap-2.5">
            {tailMetrics.map((m) => (
              <div key={m.label} className="atlas-subpanel px-3 py-2.5">
                <div className="truncate text-[12px] text-[var(--text-secondary)]" title={m.label}>
                  {m.label}
                </div>
                <div
                  className={`tabular-nums mt-1 text-sm font-semibold ${m.tone ?? "text-[var(--text-primary)]"}`}
                >
                  {m.val}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="atlas-card p-5 lg:col-span-7">
          <div className="mb-3">
            <h3 className="text-base font-semibold text-[var(--text-primary)]">{tx.topDdTitle}</h3>
            <p className="text-[13px] text-[var(--text-secondary)]">{tx.topDdSub}</p>
          </div>
          {analysis.topDrawdowns.length > 0 ? (
            <div className="atlas-scroll-fade">
              <table className="w-full border-collapse text-left text-[13px]">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)] text-[var(--text-secondary)]">
                    <th className="py-2 pr-2 font-medium">{tx.colDdRank}</th>
                    <th className="px-2 py-2 font-medium">{tx.colDdPeak}</th>
                    <th className="px-2 py-2 font-medium">{tx.colDdTrough}</th>
                    <th className="px-2 py-2 font-medium">{tx.colDdRecovery}</th>
                    <th className="atlas-num-col px-2 py-2 font-medium">{tx.colDdDepth}</th>
                    <th className="atlas-num-col pl-2 py-2 font-medium">{tx.colDdDuration}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {analysis.topDrawdowns.map((ep) => (
                    <tr key={ep.rank}>
                      <td className="tabular-nums py-2 pr-2 font-medium text-[var(--text-muted)]">
                        {ep.rank}
                      </td>
                      <td className="tabular-nums whitespace-nowrap px-2 py-2 text-[var(--text-primary)]">
                        {ep.peakDate}
                      </td>
                      <td className="tabular-nums whitespace-nowrap px-2 py-2 text-[var(--text-secondary)]">
                        {ep.troughDate}
                      </td>
                      <td className="tabular-nums whitespace-nowrap px-2 py-2">
                        {ep.recovered && ep.recoveryDate ? (
                          <span className="text-[var(--text-secondary)]">{ep.recoveryDate}</span>
                        ) : (
                          <span className="font-medium text-[var(--warning)]">{tx.ddUnrecovered}</span>
                        )}
                      </td>
                      <td className="atlas-num-col px-2 py-2 font-semibold text-[var(--negative)]">
                        {safeZero(ep.depthPct, 2).toFixed(2)}%
                      </td>
                      <td className="atlas-num-col pl-2 py-2 text-[var(--text-secondary)]">
                        {ep.declineDays} / {ep.recoveryDays !== null ? ep.recoveryDays : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="flex h-[180px] items-center justify-center rounded-md border border-dashed border-[var(--border-subtle)] text-[13px] text-[var(--text-secondary)]">
              {tx.ddNoEpisodes}
            </div>
          )}
        </div>
      </section>

      {/* 6-Factor Proxy OLS Attribution */}
      <section className="atlas-card p-5">
        <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-[var(--text-primary)]">{tx.factorTitle}</h3>
            <p className="text-[13px] text-[var(--text-secondary)]">{tx.factorSub}</p>
          </div>
          {fa && (
            <div className="flex flex-wrap items-center gap-3 text-[13px]">
              <span className="atlas-subpanel px-2.5 py-1 text-[var(--text-secondary)]">
                {tx.factorR2Label}:{" "}
                <strong className="tabular-nums font-semibold text-[var(--text-primary)]">
                  {(fa.rSquared * 100).toFixed(1)}%
                </strong>
              </span>
              <span className="atlas-subpanel px-2.5 py-1 text-[var(--text-secondary)]">
                {tx.factorAlphaLabel}:{" "}
                <strong
                  className={`tabular-nums font-semibold ${
                    fa.annResidualAlphaPct >= 0 ? "text-[var(--positive)]" : "text-[var(--negative)]"
                  }`}
                >
                  {fmtSigned(fa.annResidualAlphaPct)}
                </strong>
              </span>
            </div>
          )}
        </div>
        {fa ? (
          <div className="grid grid-cols-1 items-center gap-5 lg:grid-cols-12">
            <div className="lg:col-span-6">
              <EChartBox
                option={factorBarOption}
                height={240}
                theme={theme}
                exportName="beta-atlas-factor-attribution"
                exportLabel={tx.exportPngLabel}
              />
            </div>
            <div className="atlas-scroll-fade lg:col-span-6">
              <table className="w-full border-collapse text-left text-[13px]">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)] text-[var(--text-secondary)]">
                    <th className="py-2 pr-2 font-medium">{tx.colFactor}</th>
                    <th className="px-2 py-2 font-medium">{tx.colFactorProxy}</th>
                    <th className="atlas-num-col px-2 py-2 font-medium">{tx.colFactorBeta}</th>
                    <th className="atlas-num-col px-2 py-2 font-medium">{tx.colFactorTstat}</th>
                    <th className="atlas-num-col pl-2 py-2 font-medium">
                      {locale === "zh-TW"
                        ? "年化貢獻 %"
                        : locale === "zh-CN"
                          ? "年化贡献 %"
                          : "Ann. Contrib %"}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {fa.factors.map((f) => {
                    const sig = Math.abs(f.tStat) >= 2;
                    return (
                      <tr key={f.id}>
                        <td className="py-2 pr-2 font-medium text-[var(--text-primary)]">
                          {translateFactorName(f.id, tx, f.name)}
                        </td>
                        <td className="whitespace-nowrap px-2 py-2 text-[var(--text-muted)]">
                          {f.proxyLabel}
                        </td>
                        <td className="atlas-num-col px-2 py-2 font-semibold text-[var(--text-primary)]">
                          {fmtSigned(f.beta, 3, "")}
                        </td>
                        <td
                          className={`atlas-num-col px-2 py-2 ${
                            sig ? "font-semibold text-[var(--accent)]" : "text-[var(--text-secondary)]"
                          }`}
                        >
                          {safeZero(f.tStat, 2).toFixed(2)}
                        </td>
                        <td
                          className={`atlas-num-col pl-2 py-2 font-medium ${
                            f.annContribPct >= 0 ? "text-[var(--positive)]" : "text-[var(--negative)]"
                          }`}
                        >
                          {fmtSigned(f.annContribPct)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="flex h-[180px] items-center justify-center rounded-md border border-dashed border-[var(--border-subtle)] text-[13px] text-[var(--text-secondary)]">
            {tx.factorInsufficient}
          </div>
        )}
      </section>
    </div>
  );
}

export function PortfolioShockAndForecastSection({
  analysis,
  pricesData,
  locale,
  theme,
}: PortfolioAdvancedAnalyticsProps) {
  const [spyShock, setSpyShock] = useState<number>(-15);
  const [tltShock, setTltShock] = useState<number>(8);
  const [usoShock, setUsoShock] = useState<number>(0);
  const [horizonYears, setHorizonYears] = useState<1 | 3 | 5>(3);

  const tx = PORTFOLIO_EXTRA_TEXT[locale];
  const palette = useMemo(() => getChartPalette(theme), [theme]);

  const shockResult = useMemo(
    () =>
      runPortfolioShockScenario(pricesData, analysis, [
        { factorTicker: "SPY", shockPct: spyShock },
        { factorTicker: "TLT", shockPct: tltShock },
        { factorTicker: "USO", shockPct: usoShock },
      ]),
    [pricesData, analysis, spyShock, tltShock, usoShock]
  );

  const forecastResult = useMemo(
    () =>
      runBootstrapForecast(analysis.dailyReturns, {
        horizonYears,
        paths: 1000,
        blockSize: 10,
        initialCapital: analysis.initialCapital,
        monthlyDca: analysis.monthlyDca,
      }),
    [analysis.dailyReturns, horizonYears, analysis.initialCapital, analysis.monthlyDca]
  );

  const forecastOption: EChartsOption = useMemo(() => {
    if (!forecastResult || forecastResult.trajectory.length < 2) return {};
    const base = createBaseChartConfig(theme, { trigger: "axis", axisPointerType: "line" });
    const traj = forecastResult.trajectory;
    const labels = traj.map((p) => p.label);
    const outerFill = theme === "light" ? "rgba(29, 78, 216, 0.10)" : "rgba(117, 164, 245, 0.12)";
    const innerFill = theme === "light" ? "rgba(29, 78, 216, 0.22)" : "rgba(117, 164, 245, 0.24)";

    return {
      ...base,
      color: [palette.accent, palette.benchmark],
      tooltip: {
        ...base.tooltip,
        formatter: (params: unknown) => {
          const list = params as Array<{ dataIndex?: number }>;
          const idx = list?.[0]?.dataIndex ?? 0;
          const pt = traj[idx];
          if (!pt) return "";
          return formatTooltipCard(
            pt.label,
            [
              { label: tx.forecastP95, value: fmtUsd(pt.p95), color: palette.positive },
              { label: tx.forecastP75, value: fmtUsd(pt.p75) },
              { label: tx.forecastP50, value: fmtUsd(pt.p50), color: palette.accent, bold: true },
              { label: tx.forecastP25, value: fmtUsd(pt.p25) },
              { label: tx.forecastP5, value: fmtUsd(pt.p5), color: palette.negative },
              { label: tx.kpiTotalContrib, value: fmtUsd(pt.invested), color: palette.benchmark },
            ],
            theme
          );
        },
      },
      legend: {
        ...base.legend,
        data: [tx.forecastP50, tx.kpiTotalContrib],
      },
      grid: { left: 68, right: 24, top: 36, bottom: 28 },
      xAxis: {
        type: "category",
        data: labels,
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
          formatter: (v: number) => `$${v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v.toFixed(0)}`,
        },
      },
      series: [
        { name: "_base", type: "line", stack: "fan", data: traj.map((p) => p.p5), showSymbol: false, silent: true, lineStyle: { opacity: 0 }, areaStyle: { opacity: 0 } },
        { name: "_lo", type: "line", stack: "fan", data: traj.map((p) => Math.max(0, p.p25 - p.p5)), showSymbol: false, silent: true, lineStyle: { opacity: 0 }, areaStyle: { color: outerFill } },
        { name: "_mid", type: "line", stack: "fan", data: traj.map((p) => Math.max(0, p.p75 - p.p25)), showSymbol: false, silent: true, lineStyle: { opacity: 0 }, areaStyle: { color: innerFill } },
        { name: "_hi", type: "line", stack: "fan", data: traj.map((p) => Math.max(0, p.p95 - p.p75)), showSymbol: false, silent: true, lineStyle: { opacity: 0 }, areaStyle: { color: outerFill } },
        { name: tx.forecastP50, type: "line", data: traj.map((p) => p.p50), showSymbol: false, lineStyle: { width: 2.2, color: palette.accent }, itemStyle: { color: palette.accent } },
        { name: tx.kpiTotalContrib, type: "line", data: traj.map((p) => p.invested), showSymbol: false, lineStyle: { width: 1.5, type: "dashed", color: palette.benchmark }, itemStyle: { color: palette.benchmark } },
      ],
    };
  }, [forecastResult, palette, theme, tx]);

  const shockSliders = [
    { label: tx.shockEquityLabel, val: spyShock, set: setSpyShock, min: -50, max: 30 },
    { label: tx.shockBondLabel, val: tltShock, set: setTltShock, min: -40, max: 30 },
    { label: tx.shockOilLabel, val: usoShock, set: setUsoShock, min: -50, max: 80 },
  ];

  const horizonOptions: { val: 1 | 3 | 5; label: string }[] = [
    { val: 1, label: tx.forecastH1y },
    { val: 3, label: tx.forecastH3y },
    { val: 5, label: tx.forecastH5y },
  ];

  return (
    <div id="portfolio-forecast" className="scroll-mt-24 grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Hypothetical Macro Shock Simulator */}
      <section className="atlas-card p-5 lg:col-span-5">
        <div className="mb-3 flex items-start justify-between gap-2">
          <div>
            <h3 className="text-base font-semibold text-[var(--text-primary)]">{tx.shockTitle}</h3>
            <p className="text-[13px] text-[var(--text-secondary)]">{tx.shockSub}</p>
          </div>
          <button
            type="button"
            onClick={() => {
              setSpyShock(0);
              setTltShock(0);
              setUsoShock(0);
            }}
            className="inline-flex shrink-0 items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2.5 py-1 text-[12px] text-[var(--text-secondary)] transition-colors duration-150 hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
          >
            <RotateCcw className="h-3 w-3" />
            {tx.shockResetBtn}
          </button>
        </div>

        <div className="mb-4 flex flex-wrap gap-1.5">
          {[
            { label: tx.shockPresetStagflation, spy: -20, tlt: -15, uso: 40 },
            { label: tx.shockPresetCrash, spy: -30, tlt: 15, uso: -25 },
            { label: tx.shockPresetRatesUp, spy: -15, tlt: -25, uso: 15 },
          ].map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => {
                setSpyShock(p.spy);
                setTltShock(p.tlt);
                setUsoShock(p.uso);
              }}
              className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2.5 py-1 text-[12px] text-[var(--text-primary)] transition-colors duration-150 hover:border-[var(--accent)] hover:text-[var(--accent)]"
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="space-y-3">
          {shockSliders.map((s) => (
            <label key={s.label} className="block text-[13px] text-[var(--text-secondary)]">
              <span className="flex items-center justify-between">
                <span>{s.label}</span>
                <span
                  className={`tabular-nums font-semibold ${
                    s.val > 0 ? "text-[var(--positive)]" : s.val < 0 ? "text-[var(--negative)]" : "text-[var(--text-primary)]"
                  }`}
                >
                  {fmtSigned(s.val, 0)}
                </span>
              </span>
              <input
                type="range"
                min={s.min}
                max={s.max}
                step={1}
                value={s.val}
                onChange={(e) => s.set(Number(e.target.value))}
                className="atlas-slider mt-1.5 w-full"
              />
            </label>
          ))}
        </div>

        {shockResult && (
          <div className="mt-4 space-y-3">
            <div className="atlas-subpanel flex items-center justify-between px-3.5 py-2.5">
              <span className="text-[13px] text-[var(--text-secondary)]">{tx.shockEstImpact}</span>
              <div className="text-right">
                <div
                  className={`tabular-nums text-base font-semibold ${
                    shockResult.estimatedPortfolioImpactPct >= 0
                      ? "text-[var(--positive)]"
                      : "text-[var(--negative)]"
                  }`}
                >
                  {fmtSigned(shockResult.estimatedPortfolioImpactPct, 2)}
                </div>
                <div className="tabular-nums text-[12px] text-[var(--text-muted)]">
                  {shockResult.estimatedPortfolioImpactUsd > 0 ? "+" : ""}
                  {fmtUsd(shockResult.estimatedPortfolioImpactUsd)}
                </div>
              </div>
            </div>

            <div className="max-h-36 overflow-y-auto divide-y divide-[var(--border-subtle)] text-[12px]">
              {shockResult.assetImpacts.map((a) => (
                <div key={a.ticker} className="flex items-center justify-between py-1.5">
                  <span className="font-medium text-[var(--text-primary)]">
                    {a.ticker}{" "}
                    <span className="tabular-nums font-normal text-[var(--text-muted)]">
                      ({a.weightPct.toFixed(1)}%)
                    </span>
                  </span>
                  <div className="flex items-center gap-3 tabular-nums">
                    <span className="text-[var(--text-secondary)]">
                      {fmtSigned(a.estimatedAssetReturnPct, 1)}
                    </span>
                    <span
                      className={`w-14 text-right font-semibold ${
                        a.contributionPct >= 0 ? "text-[var(--positive)]" : "text-[var(--negative)]"
                      }`}
                    >
                      {fmtSigned(a.contributionPct, 2)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
            <p className="text-[12px] text-[var(--text-muted)]">{tx.shockMethodNote}</p>
          </div>
        )}
      </section>

      {/* Block Bootstrap Monte Carlo Forecast */}
      <section className="atlas-card p-5 lg:col-span-7">
        <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-[var(--text-primary)]">{tx.forecastTitle}</h3>
            <p className="text-[13px] text-[var(--text-secondary)]">{tx.forecastSub}</p>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[12px] text-[var(--text-secondary)]">{tx.forecastHorizonLabel}:</span>
            <div
              role="group"
              aria-label={tx.forecastHorizonLabel}
              className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-0.5"
            >
              {horizonOptions.map((opt) => {
                const active = horizonYears === opt.val;
                return (
                  <button
                    key={opt.val}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setHorizonYears(opt.val)}
                    className={`rounded-md px-2.5 py-1 text-[12px] font-medium transition-colors duration-150 ${
                      active
                        ? "atlas-tab-active"
                        : "border border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {forecastResult ? (
          <>
            <div className="mb-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <div className="atlas-subpanel px-3 py-2">
                <div className="text-[12px] text-[var(--text-secondary)]">{tx.forecastMedianEnd}</div>
                <div className="tabular-nums mt-0.5 text-sm font-semibold text-[var(--accent)]">
                  {fmtUsd(forecastResult.terminalP50)}
                </div>
              </div>
              <div className="atlas-subpanel px-3 py-2">
                <div className="text-[12px] text-[var(--text-secondary)]">{tx.forecastLossProb}</div>
                <div
                  className={`tabular-nums mt-0.5 text-sm font-semibold ${
                    forecastResult.probLossPct > 25 ? "text-[var(--negative)]" : "text-[var(--text-primary)]"
                  }`}
                >
                  {forecastResult.probLossPct.toFixed(1)}%
                </div>
              </div>
              <div className="atlas-subpanel px-3 py-2">
                <div className="text-[12px] text-[var(--text-secondary)]">{tx.forecastP5}</div>
                <div className="tabular-nums mt-0.5 text-sm font-semibold text-[var(--negative)]">
                  {fmtUsd(forecastResult.terminalP5)}
                </div>
              </div>
              <div className="atlas-subpanel px-3 py-2">
                <div className="text-[12px] text-[var(--text-secondary)]">{tx.forecastP95}</div>
                <div className="tabular-nums mt-0.5 text-sm font-semibold text-[var(--positive)]">
                  {fmtUsd(forecastResult.terminalP95)}
                </div>
              </div>
            </div>
            <EChartBox
              option={forecastOption}
              height={280}
              theme={theme}
              exportName={`beta-atlas-bootstrap-forecast-${horizonYears}y`}
              exportLabel={tx.exportPngLabel}
            />
            <p className="mt-2 text-[12px] text-[var(--text-muted)]">{tx.forecastPathsNote}</p>
          </>
        ) : (
          <div className="flex h-[260px] items-center justify-center rounded-md border border-dashed border-[var(--border-subtle)] text-[13px] text-[var(--text-secondary)]">
            {tx.forecastInsufficient}
          </div>
        )}
      </section>
    </div>
  );
}
