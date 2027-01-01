"use client";

import { useMemo } from "react";
import { TEXT, type Locale } from "@/lib/i18n";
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
}

function fmtSigned(val: number, decimals: number = 2, suffix: string = "%"): string {
  const clean = safeZero(val, decimals);
  const sign = clean > 0 ? "+" : "";
  return `${sign}${clean.toFixed(decimals)}${suffix}`;
}

export default function PortfolioKpiGrid({
  analysis,
  benchmark,
  locale,
}: PortfolioKpiGridProps) {
  const t = TEXT[locale].portfolio;
  const tx = PORTFOLIO_EXTRA_TEXT[locale];

  const benchAnnVolPct = useMemo(() => {
    const rets = computeDailyReturnsFromPrices(analysis.benchmarkEquity);
    return safeZero(stdSample(rets) * Math.sqrt(252) * 100, 2);
  }, [analysis.benchmarkEquity]);

  const cagr = safeZero(analysis.cagrPct, 2);
  const excess = safeZero(analysis.excessReturnAnnPct, 2);
  const alpha = safeZero(analysis.annAlphaPct, 2);
  const ir = safeZero(analysis.informationRatio, 2);

  const primaryKpis = [
    {
      label: tx.kpiCagrTitle,
      val: `${cagr.toFixed(2)}%`,
      sub: `${benchmark}: ${safeZero(analysis.benchmarkCagrPct, 2).toFixed(2)}% · ${tx.kpiExcessShort} ${fmtSigned(excess)}`,
      tone: cagr >= 0 ? "text-[var(--positive)]" : "text-[var(--negative)]",
    },
    {
      label: tx.kpiVolTitle,
      val: `${safeZero(analysis.annVolPct, 2).toFixed(2)}%`,
      sub: `${benchmark}: ${benchAnnVolPct.toFixed(2)}% · ${tx.kpiTeShort} ${safeZero(analysis.trackingErrorPct, 2).toFixed(2)}%`,
      tone: "text-[var(--text-primary)]",
    },
    {
      label: tx.kpiSharpeTitle,
      val: safeZero(analysis.sharpe, 2).toFixed(2),
      sub: `${tx.kpiSortinoShort}: ${safeZero(analysis.sortino, 2).toFixed(2)}`,
      tone: "text-[var(--text-primary)]",
    },
    {
      label: tx.kpiMaxDdTitle,
      val: `${safeZero(analysis.maxDrawdownPct, 2).toFixed(2)}%`,
      sub: `${tx.kpiCalmarShort}: ${safeZero(analysis.calmar, 2).toFixed(2)} · ${tx.kpiUnderwaterShort} ${analysis.maxUnderwaterDays}${t.kpiDays}`,
      tone: "text-[var(--negative)]",
    },
    {
      label: tx.kpiVarTitle,
      val: `${safeZero(analysis.var95Pct, 2).toFixed(2)}% / ${safeZero(analysis.var99Pct, 2).toFixed(2)}%`,
      sub: `${tx.kpiCvarShort}: ${safeZero(analysis.cvar95Pct, 2).toFixed(2)}% / ${safeZero(analysis.cvar99Pct, 2).toFixed(2)}% · ${tx.kpiParamShort} ${safeZero(analysis.paramVar95Pct, 2).toFixed(2)}%`,
      tone: "text-[var(--warning)]",
    },
    {
      label: tx.kpiIrTitle,
      val: ir.toFixed(2),
      sub: `${tx.kpiBenchDdShort}: ${safeZero(analysis.benchmarkMaxDrawdownPct, 2).toFixed(2)}%`,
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

  return (
    <div className="space-y-4">
      <section className="grid grid-cols-1 divide-y divide-[var(--border-subtle)] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] sm:grid-cols-2 sm:divide-x lg:grid-cols-3 xl:grid-cols-6 xl:divide-y-0">
        {primaryKpis.map((kpi) => (
          <div key={kpi.label} className="p-4">
            <div className="text-[13px] text-[var(--text-secondary)]">{kpi.label}</div>
            <div className={`tabular-nums mt-1 text-lg font-semibold ${kpi.tone}`}>{kpi.val}</div>
            <div className="tabular-nums mt-0.5 text-[13px] leading-snug text-[var(--text-muted)]">
              {kpi.sub}
            </div>
          </div>
        ))}
      </section>

      <section className="grid grid-cols-1 divide-y divide-[var(--border-subtle)] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] sm:grid-cols-2 sm:divide-x lg:grid-cols-4 lg:divide-y-0">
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
