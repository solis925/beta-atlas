"use client";

import { useMemo } from "react";
import { TEXT, translateBenchmark, type Locale } from "@/lib/i18n";
import { PORTFOLIO_EXTRA_TEXT } from "@/lib/i18nPortfolio";
import {
  computeDailyReturnsFromPrices,
  safeZero,
  stdSample,
  type BenchmarkKey,
  type PortfolioAnalysisResult,
} from "@/lib/riskEngine";

interface PortfolioKpiGridProps {
  analysis: PortfolioAnalysisResult;
  benchmark: BenchmarkKey;
  locale: Locale;
  scaleMode?: "index" | "dollar";
  snapshot?: PortfolioAnalysisResult | null;
}

function fmtSigned(val: number, decimals: number = 2, suffix: string = "%"): string {
  const clean = safeZero(val, decimals);
  const sign = clean > 0 ? "+" : "";
  return `${sign}${clean.toFixed(decimals)}${suffix}`;
}

function fmtUsd(val: number): string {
  const clean = safeZero(val, 0);
  const sign = clean < 0 ? "-" : "";
  return `${sign}$${Math.abs(clean).toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
}

function fmtSignedUsd(val: number): string {
  const clean = safeZero(val, 0);
  const sign = clean > 0 ? "+" : clean < 0 ? "-" : "";
  return `${sign}$${Math.abs(clean).toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
}

interface DeltaBadge {
  text: string;
  positive: boolean;
}

function makeDelta(
  current: number,
  baseline: number | undefined,
  decimals: number,
  suffix: string,
  higherIsBetter: boolean
): DeltaBadge | null {
  if (baseline === undefined || !Number.isFinite(baseline)) return null;
  const diff = safeZero(current - baseline, decimals);
  if (diff === 0) return null;
  return {
    text: fmtSigned(diff, decimals, suffix),
    positive: higherIsBetter ? diff > 0 : diff < 0,
  };
}

export default function PortfolioKpiGrid({
  analysis,
  benchmark,
  locale,
  scaleMode = "index",
  snapshot = null,
}: PortfolioKpiGridProps) {
  const t = TEXT[locale].portfolio;
  const tx = PORTFOLIO_EXTRA_TEXT[locale];
  const benchShort = translateBenchmark(benchmark, locale, true);

  const benchAnnVolPct = useMemo(() => {
    const rets = computeDailyReturnsFromPrices(analysis.benchmarkEquity);
    return safeZero(stdSample(rets) * Math.sqrt(252) * 100, 2);
  }, [analysis.benchmarkEquity]);

  const cagr = safeZero(analysis.cagrPct, 2);
  const excess = safeZero(analysis.excessReturnAnnPct, 2);
  const alpha = safeZero(analysis.annAlphaPct, 2);
  const ir = safeZero(analysis.informationRatio, 2);
  const showDollar = scaleMode === "dollar" || analysis.monthlyDca > 0;

  const primaryKpis = [
    {
      label: tx.kpiCagrTitle,
      val: `${cagr.toFixed(2)}%`,
      delta: makeDelta(cagr, snapshot?.cagrPct, 2, "%", true),
      rows: [
        { k: benchShort, v: `${safeZero(analysis.benchmarkCagrPct, 2).toFixed(2)}%` },
        { k: tx.kpiExcessShort, v: fmtSigned(excess) },
      ],
      tone: cagr >= 0 ? "text-[var(--positive)]" : "text-[var(--negative)]",
    },
    {
      label: tx.kpiVolTitle,
      val: `${safeZero(analysis.annVolPct, 2).toFixed(2)}%`,
      delta: makeDelta(analysis.annVolPct, snapshot?.annVolPct, 2, "%", false),
      rows: [
        { k: benchShort, v: `${benchAnnVolPct.toFixed(2)}%` },
        { k: tx.kpiTeShort, v: `${safeZero(analysis.trackingErrorPct, 2).toFixed(2)}%` },
      ],
      tone: "text-[var(--text-primary)]",
    },
    {
      label: tx.kpiSharpeTitle,
      val: safeZero(analysis.sharpe, 2).toFixed(2),
      delta: makeDelta(analysis.sharpe, snapshot?.sharpe, 2, "", true),
      rows: [
        { k: tx.kpiSortinoShort, v: safeZero(analysis.sortino, 2).toFixed(2) },
        { k: tx.kpiCalmarShort, v: safeZero(analysis.calmar, 2).toFixed(2) },
      ],
      tone: "text-[var(--text-primary)]",
    },
    {
      label: tx.kpiMaxDdTitle,
      val: `${safeZero(analysis.maxDrawdownPct, 2).toFixed(2)}%`,
      delta: makeDelta(analysis.maxDrawdownPct, snapshot?.maxDrawdownPct, 2, "%", true),
      rows: [
        { k: tx.kpiUnderwaterShort, v: `${analysis.maxUnderwaterDays} ${t.kpiDays}` },
        { k: tx.kpiBenchDdShort, v: `${safeZero(analysis.benchmarkMaxDrawdownPct, 2).toFixed(2)}%` },
      ],
      tone: "text-[var(--negative)]",
    },
    {
      label: tx.kpiVarTitle,
      val: `${safeZero(analysis.var95Pct, 2).toFixed(2)}% / ${safeZero(analysis.var99Pct, 2).toFixed(2)}%`,
      delta: makeDelta(analysis.var95Pct, snapshot?.var95Pct, 2, "%", true),
      rows: [
        {
          k: tx.kpiCvarShort,
          v: `${safeZero(analysis.cvar95Pct, 2).toFixed(2)}% / ${safeZero(analysis.cvar99Pct, 2).toFixed(2)}%`,
        },
        { k: tx.kpiParamShort, v: `${safeZero(analysis.paramVar95Pct, 2).toFixed(2)}%` },
      ],
      tone: "text-[var(--warning)]",
    },
    {
      label: tx.kpiIrTitle,
      val: ir.toFixed(2),
      delta: makeDelta(ir, snapshot?.informationRatio, 2, "", true),
      rows: [
        { k: t.kpiBeta.split("/")[0]?.trim() || "Beta", v: safeZero(analysis.beta, 2).toFixed(2) },
        { k: "Alpha", v: fmtSigned(alpha) },
      ],
      tone: ir >= 0 ? "text-[var(--accent)]" : "text-[var(--text-secondary)]",
    },
  ];

  const attributionStrip = [
    {
      label: t.kpiBeta,
      val: `${safeZero(analysis.beta, 2).toFixed(2)} / ${fmtSigned(alpha)}`,
      tone: alpha >= 0 ? "text-[var(--positive)]" : "text-[var(--negative)]",
    },
    {
      label: t.kpiCapture,
      val: `${safeZero(analysis.upCapturePct, 1).toFixed(1)}% / ${safeZero(analysis.downCapturePct, 1).toFixed(1)}%`,
      tone: "text-[var(--text-primary)]",
    },
    {
      label: t.kpiTurnover,
      val: (() => {
        const drag = safeZero(analysis.totalCostDragPct, 2);
        const dragStr = drag === 0 ? "0.00%" : `-${drag.toFixed(2)}%`;
        return `${safeZero(analysis.annualizedTurnoverPct, 1).toFixed(1)}% / ${dragStr}`;
      })(),
      tone: safeZero(analysis.totalCostDragPct, 2) > 0 ? "text-[var(--warning)]" : "text-[var(--text-secondary)]",
    },
    {
      label: t.kpiCov,
      val: analysis.useShrinkage
        ? `${t.covShrunk} (δ=${safeZero(analysis.shrinkageIntensity, 2).toFixed(2)})`
        : t.covSample,
      tone: "text-[var(--accent)]",
    },
  ];

  const dollarItems = [
    {
      label: tx.kpiEndingValue,
      val: fmtUsd(analysis.terminalValueUsd),
      tone: "text-[var(--text-primary)]",
    },
    {
      label: tx.kpiTotalContrib,
      val: fmtUsd(analysis.totalInvestedUsd),
      tone: "text-[var(--text-secondary)]",
    },
    {
      label: tx.kpiNetProfit,
      val: `${fmtSignedUsd(analysis.totalGainUsd)} (${fmtSigned(analysis.totalReturnOnInvestedPct, 1)})`,
      tone: analysis.totalGainUsd >= 0 ? "text-[var(--positive)]" : "text-[var(--negative)]",
    },
    {
      label: tx.kpiMaxDdDollar,
      val: fmtUsd(analysis.maxDrawdownUsd),
      tone: "text-[var(--negative)]",
    },
    {
      label: tx.kpiVarDollar,
      val: `${fmtUsd(analysis.var95Usd)} / ${fmtUsd(analysis.var99Usd)}`,
      tone: "text-[var(--warning)]",
    },
  ];

  const h = analysis.health;

  return (
    <div id="portfolio-kpi" className="scroll-mt-24 space-y-4">
      {/* Portfolio Health & Diversification Diagnosis Strip */}
      <section className="atlas-card px-4 py-3">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[12px]">
          <span className="font-semibold text-[var(--text-primary)]">{tx.healthTitle}</span>
          <span className="flex items-center gap-1.5 text-[var(--text-secondary)]">
            <span>{tx.healthEffWeight} / {tx.healthEffRisk}:</span>
            <strong className="tabular-nums font-semibold text-[var(--text-primary)]">
              {safeZero(h.effectiveAssetsWeight, 2).toFixed(2)}
            </strong>
            <span className="text-[var(--text-muted)]">→</span>
            <strong className="tabular-nums font-semibold text-[var(--accent)]">
              {safeZero(h.effectiveAssetsRisk, 2).toFixed(2)}
            </strong>
          </span>
          <span className="flex items-center gap-1.5 text-[var(--text-secondary)]">
            <span>{tx.healthDivRatio}:</span>
            <strong className="tabular-nums font-semibold text-[var(--positive)]">
              {safeZero(h.diversificationRatio, 2).toFixed(2)}×
            </strong>
          </span>
          {h.maxRiskSource.ticker && (
            <span className="flex items-center gap-1.5 text-[var(--text-secondary)]">
              <span>{tx.healthMaxRisk}:</span>
              <strong className="tabular-nums font-semibold text-[var(--warning)]">
                {h.maxRiskSource.ticker} ({safeZero(h.maxRiskSource.riskContribPct, 1).toFixed(1)}%)
              </strong>
            </span>
          )}
          {h.worstDdDrag.ticker && h.worstDdDrag.maxDdContribPct < 0 && (
            <span className="flex items-center gap-1.5 text-[var(--text-secondary)]">
              <span>{tx.healthDdDrag}:</span>
              <strong className="tabular-nums font-semibold text-[var(--negative)]">
                {h.worstDdDrag.ticker} ({safeZero(h.worstDdDrag.maxDdContribPct, 1).toFixed(1)} pp)
              </strong>
            </span>
          )}
          <span className="flex items-center gap-1.5 text-[var(--text-secondary)]">
            <span>{tx.healthDdHedge}:</span>
            {h.bestDdHedge ? (
              <strong className="tabular-nums font-semibold text-[var(--positive)]">
                {h.bestDdHedge.ticker} (+{safeZero(h.bestDdHedge.maxDdContribPct, 1).toFixed(1)} pp)
              </strong>
            ) : (
              <span className="text-[var(--text-muted)]">{tx.healthNoHedge}</span>
            )}
          </span>
        </div>
      </section>

      <section className="atlas-card grid grid-cols-2 divide-y divide-[var(--border-subtle)] overflow-hidden lg:grid-cols-3">
        {primaryKpis.map((kpi, idx) => (
          <div
            key={kpi.label}
            className={`flex flex-col justify-between p-4 sm:p-5 ${
              idx % 2 === 1 ? "border-l border-[var(--border-subtle)]" : ""
            } ${idx % 3 !== 0 ? "lg:border-l lg:border-[var(--border-subtle)]" : "lg:border-l-0"} ${
              idx < 3 ? "lg:border-t-0" : ""
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <span className="text-[13px] font-medium text-[var(--text-secondary)]">
                {kpi.label}
              </span>
              {kpi.delta && (
                <span
                  title={`${tx.vsSnapshotPrefix}: ${kpi.delta.text}`}
                  className={`tabular-nums shrink-0 rounded px-1.5 py-0.5 text-[11px] font-medium ${
                    kpi.delta.positive
                      ? "bg-[var(--positive)]/15 text-[var(--positive)]"
                      : "bg-[var(--negative)]/15 text-[var(--negative)]"
                  }`}
                >
                  Δ {kpi.delta.text}
                </span>
              )}
            </div>
            <div
              className={`tabular-nums mt-2 text-xl font-semibold tracking-[-0.025em] sm:text-2xl ${kpi.tone}`}
            >
              {kpi.val}
            </div>
            <div className="mt-2.5 space-y-1 border-t border-[var(--border-subtle)]/70 pt-2">
              {kpi.rows.map((row) => (
                <div
                  key={row.k}
                  className="flex items-center justify-between gap-2 text-[12px] leading-snug"
                >
                  <span className="truncate text-[var(--text-muted)]">{row.k}</span>
                  <span className="tabular-nums shrink-0 font-medium text-[var(--text-secondary)]">
                    {row.v}
                  </span>
                </div>
              ))}
            </div>
          </div>
        ))}
      </section>

      {showDollar && (
        <section className="atlas-card overflow-hidden">
          {analysis.monthlyDca > 0 && (
            <div className="border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)]/60 px-4 py-1.5 text-[12px] text-[var(--text-secondary)]">
              {tx.dcaSummaryNote} · {tx.initialCapitalLabel}: {fmtUsd(analysis.initialCapital)} ·{" "}
              {tx.monthlyDcaLabel}: {fmtUsd(analysis.monthlyDca)}
            </div>
          )}
          <div className="grid grid-cols-2 divide-y divide-[var(--border-subtle)] sm:grid-cols-3 lg:grid-cols-5 lg:divide-x lg:divide-y-0">
            {dollarItems.map((item) => (
              <div key={item.label} className="px-4 py-3">
                <div className="text-[12px] text-[var(--text-secondary)]">{item.label}</div>
                <div className={`tabular-nums mt-1 text-sm font-semibold ${item.tone}`}>
                  {item.val}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="atlas-card grid grid-cols-1 divide-y divide-[var(--border-subtle)] sm:grid-cols-2 sm:divide-x lg:grid-cols-4 lg:divide-y-0">
        {attributionStrip.map((item) => (
          <div key={item.label} className="px-4 py-3">
            <div className="text-[13px] text-[var(--text-secondary)]">{item.label}</div>
            <div className={`tabular-nums mt-0.5 text-sm font-semibold ${item.tone}`}>
              {item.val}
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}
