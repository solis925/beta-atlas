"use client";

import {
  MONTH_LABELS_BY_LOCALE,
  STRESS_SCENARIO_LABELS,
  TEXT,
  translateBenchmark,
  translateRating,
  translateRebalanceMode,
  type Locale,
} from "@/lib/i18n";
import { PORTFOLIO_EXTRA_TEXT } from "@/lib/i18nPortfolio";
import {
  safeZero,
  type BenchmarkKey,
  type PortfolioAnalysisResult,
  type RebalanceComparisonRow,
  type RebalanceMode,
} from "@/lib/riskEngine";
import type { ThemeMode } from "@/lib/theme";

function heatmapCellClass(val: number | null, theme: ThemeMode): string {
  if (val === null) return "bg-transparent text-[var(--text-muted)]";
  const rounded = safeZero(val, 1);
  if (rounded === 0) {
    return "bg-[var(--bg-subtle)] text-[var(--text-secondary)]";
  }
  if (theme === "light") {
    if (rounded >= 6) return "bg-[#059669]/22 text-[#065F46]";
    if (rounded >= 2) return "bg-[#10B981]/16 text-[#047857]";
    if (rounded > 0) return "bg-[#10B981]/10 text-[#065F46]";
    if (rounded <= -6) return "bg-[#DC2626]/22 text-[#991B1B]";
    if (rounded <= -2) return "bg-[#EF4444]/15 text-[#B91C1C]";
    return "bg-[#EF4444]/10 text-[#991B1B]";
  }
  if (rounded >= 6) return "bg-[#1A4D3E] text-[#D1FAE5]";
  if (rounded >= 2) return "bg-[#153A2F] text-[#A7F3D0]";
  if (rounded > 0) return "bg-[#122620] text-[#86EFAC]";
  if (rounded <= -6) return "bg-[#5C2424] text-[#FEE2E2]";
  if (rounded <= -2) return "bg-[#3F1A1A] text-[#FECACA]";
  return "bg-[#261414] text-[#FCA5A5]";
}

export function StressTestsCard({
  analysis,
  benchmark,
  locale,
  selectedStressId = null,
  onToggleStress,
}: {
  analysis: PortfolioAnalysisResult;
  benchmark: BenchmarkKey;
  locale: Locale;
  selectedStressId?: string | null;
  onToggleStress?: (id: string) => void;
}) {
  const t = TEXT[locale].portfolio;
  const tx = PORTFOLIO_EXTRA_TEXT[locale];
  const benchShort = translateBenchmark(benchmark, locale, true);
  const clickHint =
    locale === "zh-TW"
      ? "點擊任一危機可於上方淨值與回撤圖高亮區間"
      : locale === "zh-CN"
        ? "点击任一危机可在上方净值与回撤图高亮区间"
        : "Click any crisis to highlight it on the equity & drawdown charts";
  return (
    <div className="atlas-card p-5 lg:col-span-7">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-base font-semibold text-[var(--text-primary)]">{t.stressTitle}</h3>
          <p className="text-[13px] text-[var(--text-secondary)]">
            {t.stressSub}
            {onToggleStress ? ` · ${clickHint}` : ""}
          </p>
        </div>
        {analysis.txCostBps > 0 && (
          <span className="atlas-subpanel px-2.5 py-1 text-[12px] text-[var(--text-secondary)]">
            {tx.stressTxCostNote} ({analysis.txCostBps} bps)
          </span>
        )}
      </div>
      <div className="divide-y divide-[var(--border-subtle)]">
        {analysis.stressTests.map((st) => {
          const isSelected = selectedStressId === st.id;
          const clickable = Boolean(onToggleStress && st.applicable);
          return (
            <div
              key={st.id}
              onClick={() => clickable && onToggleStress?.(st.id)}
              role={clickable ? "button" : undefined}
              tabIndex={clickable ? 0 : undefined}
              aria-pressed={clickable ? isSelected : undefined}
              onKeyDown={(e) => {
                if (clickable && (e.key === "Enter" || e.key === " ")) {
                  e.preventDefault();
                  onToggleStress?.(st.id);
                }
              }}
              className={`rounded-md px-2 py-2.5 transition-colors duration-150 ${
                clickable ? "cursor-pointer hover:bg-[var(--bg-subtle)]/70" : ""
              } ${isSelected ? "bg-[var(--negative)]/10 ring-1 ring-[var(--negative)]/40" : ""}`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
                    <span>{STRESS_SCENARIO_LABELS[locale][st.id] ?? st.name}</span>
                    {isSelected && (
                      <span className="rounded bg-[var(--negative)]/18 px-1.5 py-0.5 text-[11px] font-medium text-[var(--negative)]">
                        {locale === "zh-TW" ? "已標註" : locale === "zh-CN" ? "已标注" : "Pinned"}
                      </span>
                    )}
                  </div>
                  <div className="tabular-nums text-[13px] text-[var(--text-secondary)]">
                    {st.period} · {t.weightCovered}{" "}
                    <span className="tabular-nums font-medium text-[var(--text-primary)]">
                      {safeZero(st.coveredWeightPct, 1).toFixed(1)}%
                    </span>
                  </div>
                </div>
                {st.applicable ? (
                  <div className="flex items-center gap-5 text-right">
                    <div>
                      <div className="text-[13px] text-[var(--text-secondary)]">{t.portRet}</div>
                      <div
                        className={`tabular-nums text-sm font-semibold ${
                          st.portfolioReturnPct === null
                            ? "text-[var(--text-muted)]"
                            : safeZero(st.portfolioReturnPct, 2) >= 0
                              ? "text-[var(--positive)]"
                              : "text-[var(--negative)]"
                        }`}
                      >
                        {st.portfolioReturnPct !== null ? `${safeZero(st.portfolioReturnPct, 2).toFixed(2)}%` : "—"}
                      </div>
                    </div>
                    <div>
                      <div className="text-[13px] text-[var(--text-secondary)]">{benchShort}</div>
                      <div
                        className={`tabular-nums text-sm font-semibold ${
                          st.benchmarkReturnPct === null
                            ? "text-[var(--text-muted)]"
                            : safeZero(st.benchmarkReturnPct, 2) >= 0
                              ? "text-[var(--positive)]"
                              : "text-[var(--negative)]"
                        }`}
                      >
                        {st.benchmarkReturnPct !== null ? `${safeZero(st.benchmarkReturnPct, 2).toFixed(2)}%` : "—"}
                      </div>
                    </div>
                    <div>
                      <div className="text-[13px] text-[var(--text-secondary)]">{t.maxDdShort}</div>
                      <div className="tabular-nums text-sm font-semibold text-[var(--negative)]">
                        {st.maxDrawdownPct !== null ? `${safeZero(st.maxDrawdownPct, 2).toFixed(2)}%` : "—"}
                      </div>
                    </div>
                  </div>
                ) : (
                  <span className="text-[13px] text-[var(--warning)]">{t.notApplicable}</span>
                )}
              </div>
              {st.excludedTickers.length > 0 && (
                <div className="mt-1.5 text-[13px] text-[var(--warning)]">
                  {t.excludedPrefix}{" "}
                  <span className="tabular-nums">
                    {st.excludedTickers.map((e) => `${e.ticker} (${e.firstDate ?? "N/A"})`).join(", ")}
                  </span>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function RebalanceComparisonCard({
  rows,
  activeMode,
  locale,
  onSelectMode,
}: {
  rows: RebalanceComparisonRow[];
  activeMode: RebalanceMode;
  locale: Locale;
  onSelectMode: (mode: RebalanceMode) => void;
}) {
  const t = TEXT[locale].portfolio;
  const tx = PORTFOLIO_EXTRA_TEXT[locale];
  if (rows.length === 0) return null;
  return (
    <div className="atlas-card p-5 lg:col-span-5">
      <div className="mb-3">
        <h3 className="text-base font-semibold text-[var(--text-primary)]">{tx.rebalCmpTitle}</h3>
        <p className="text-[13px] text-[var(--text-secondary)]">{tx.rebalCmpSub}</p>
      </div>
      <div className="atlas-scroll-fade">
        <table className="w-full border-collapse text-left text-[13px]">
          <thead>
            <tr className="border-b border-[var(--border-subtle)] text-[var(--text-secondary)]">
              <th className="py-2 pr-2 font-medium">{t.rebalLabel}</th>
              <th className="atlas-num-col px-1.5 py-2 font-medium">CAGR</th>
              <th className="atlas-num-col px-1.5 py-2 font-medium">Sharpe</th>
              <th className="atlas-num-col px-1.5 py-2 font-medium">MaxDD</th>
              <th className="atlas-num-col px-1.5 py-2 font-medium">{tx.rebalCmpColTurnover}</th>
              <th className="atlas-num-col pl-1.5 py-2 font-medium">{tx.rebalCmpColCostDrag}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-subtle)]">
            {rows.map((r) => {
              const isActive = r.mode === activeMode;
              return (
                <tr
                  key={r.mode}
                  onClick={() => onSelectMode(r.mode)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      onSelectMode(r.mode);
                    }
                  }}
                  className={`cursor-pointer transition-colors duration-150 ${
                    isActive
                      ? "bg-[var(--accent-soft)]/80"
                      : "hover:bg-[var(--bg-subtle)]/70"
                  }`}
                >
                  <td className="py-2.5 pr-2 font-medium text-[var(--text-primary)]">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span>{translateRebalanceMode(r.mode, locale)}</span>
                      {isActive && (
                        <span className="rounded bg-[var(--accent)]/20 px-1.5 py-0.5 text-[11px] font-medium text-[var(--accent)]">
                          {tx.rebalCmpActiveBadge}
                        </span>
                      )}
                    </div>
                  </td>
                  <td
                    className={`atlas-num-col px-1.5 py-2.5 font-semibold ${
                      r.cagrPct >= 0 ? "text-[var(--positive)]" : "text-[var(--negative)]"
                    }`}
                  >
                    {safeZero(r.cagrPct, 2).toFixed(2)}%
                  </td>
                  <td className="atlas-num-col px-1.5 py-2.5 text-[var(--text-primary)]">
                    {safeZero(r.sharpe, 2).toFixed(2)}
                  </td>
                  <td className="atlas-num-col px-1.5 py-2.5 text-[var(--negative)]">
                    {safeZero(r.maxDrawdownPct, 2).toFixed(2)}%
                  </td>
                  <td className="atlas-num-col px-1.5 py-2.5 text-[var(--text-secondary)]">
                    {safeZero(r.annualTurnoverPct, 1).toFixed(1)}%
                  </td>
                  <td className="atlas-num-col pl-1.5 py-2.5 text-[var(--warning)]">
                    {safeZero(r.totalCostDragPct, 2) === 0
                      ? "0.00%"
                      : `-${safeZero(r.totalCostDragPct, 2).toFixed(2)}%`}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function RegimeAndRollingColumn({
  analysis,
  locale,
}: {
  analysis: PortfolioAnalysisResult;
  locale: Locale;
}) {
  const t = TEXT[locale].portfolio;
  return (
    <div className="space-y-6 lg:col-span-6">
      <div className="atlas-card p-5">
        <div className="mb-3">
          <h3 className="text-base font-semibold text-[var(--text-primary)]">{t.regimePortTitle}</h3>
          <p className="text-[13px] text-[var(--text-secondary)]">
            {t.regimePortSubPrefix}{" "}
            <span className="tabular-nums font-medium text-[var(--text-primary)]">
              {analysis.regimeAttribution.sampleDays}
            </span>{" "}
            {t.regimePortSubSuffix}
          </p>
        </div>
        <div className="atlas-scroll-fade">
          <table className="w-full border-collapse text-left text-[13px]">
            <thead>
              <tr className="border-b border-[var(--border-subtle)] text-[var(--text-secondary)]">
                <th className="py-2 pr-2 font-medium">{t.colBucket}</th>
                <th className="atlas-num-col px-2 py-2 font-medium">{t.colDays}</th>
                <th className="atlas-num-col px-2 py-2 font-medium">{t.colAnnRet}</th>
                <th className="atlas-num-col px-2 py-2 font-medium">{t.colAnnVol}</th>
                <th className="atlas-num-col pl-2 py-2 font-medium">{t.colWinRate}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {analysis.regimeAttribution.rows.map((r) => {
                const empty = r.days === 0 || r.annReturnPct === null;
                const retTone = empty
                  ? "text-[var(--text-muted)]"
                  : safeZero(r.annReturnPct!, 2) >= 0
                    ? "text-[var(--positive)]"
                    : "text-[var(--negative)]";
                return (
                  <tr key={r.bucket}>
                    <td className="py-2 pr-2 text-[var(--text-primary)]">
                      {translateRating(r.bucket, locale)}
                    </td>
                    <td className="atlas-num-col px-2 py-2 text-[var(--text-secondary)]">{r.days}</td>
                    <td className={`atlas-num-col px-2 py-2 font-medium ${retTone}`}>
                      {!empty ? `${safeZero(r.annReturnPct!, 2).toFixed(2)}%` : "—"}
                    </td>
                    <td
                      className={`atlas-num-col px-2 py-2 ${
                        r.days === 0 || r.annVolPct === null
                          ? "text-[var(--text-muted)]"
                          : "text-[var(--text-primary)]"
                      }`}
                    >
                      {r.days > 0 && r.annVolPct !== null ? `${safeZero(r.annVolPct, 2).toFixed(2)}%` : "—"}
                    </td>
                    <td
                      className={`atlas-num-col pl-2 py-2 ${
                        r.days === 0 || r.winRatePct === null
                          ? "text-[var(--text-muted)]"
                          : "text-[var(--text-primary)]"
                      }`}
                    >
                      {r.days > 0 && r.winRatePct !== null ? `${safeZero(r.winRatePct, 1).toFixed(1)}%` : "—"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="atlas-card p-5">
        <h3 className="mb-3 text-base font-semibold text-[var(--text-primary)]">{t.rollingTitle}</h3>
        <div className="divide-y divide-[var(--border-subtle)]">
          {analysis.rollingStats.map((rs, i) => (
            <div
              key={rs.horizonLabel}
              className="grid grid-cols-2 gap-3 py-3 text-[13px] first:pt-0 last:pb-0 sm:grid-cols-4"
            >
              <div>
                <div className="font-semibold text-[var(--text-primary)]">
                  {i === 0 ? t.rolling1Y : t.rolling3Y}
                </div>
                <div className="tabular-nums text-[var(--text-secondary)]">
                  {rs.windowsCount} {t.windowsSuffix}
                </div>
              </div>
              <div className="sm:text-right">
                <div className="text-[var(--text-secondary)]">{t.colWinRate}</div>
                <div
                  className={`tabular-nums font-semibold ${
                    rs.winRatePct !== null ? "text-[var(--positive)]" : "text-[var(--text-muted)]"
                  }`}
                >
                  {rs.winRatePct !== null ? `${safeZero(rs.winRatePct, 1).toFixed(1)}%` : "—"}
                </div>
              </div>
              <div className="sm:text-right">
                <div className="text-[var(--text-secondary)]">{t.medianLabel}</div>
                <div
                  className={`tabular-nums font-semibold ${
                    rs.medianReturnPct !== null ? "text-[var(--text-primary)]" : "text-[var(--text-muted)]"
                  }`}
                >
                  {rs.medianReturnPct !== null ? `${safeZero(rs.medianReturnPct, 2).toFixed(2)}%` : "—"}
                </div>
              </div>
              <div className="sm:text-right">
                <div className="text-[var(--text-secondary)]">{t.worstBestLabel}</div>
                <div
                  className={`tabular-nums font-medium ${
                    rs.worstReturnPct !== null && rs.bestReturnPct !== null
                      ? "text-[var(--text-primary)]"
                      : "text-[var(--text-muted)]"
                  }`}
                >
                  {rs.worstReturnPct !== null && rs.bestReturnPct !== null
                    ? `${safeZero(rs.worstReturnPct, 2).toFixed(2)}% / ${safeZero(rs.bestReturnPct, 2).toFixed(2)}%`
                    : "—"}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function MonthlyHeatmapSection({
  analysis,
  locale,
  theme,
}: {
  analysis: PortfolioAnalysisResult;
  locale: Locale;
  theme: ThemeMode;
}) {
  const t = TEXT[locale].portfolio;
  const monthLabels = MONTH_LABELS_BY_LOCALE[locale];
  return (
    <section id="portfolio-calendar" className="atlas-card scroll-mt-24 p-5">
      <h3 className="mb-3 text-base font-semibold text-[var(--text-primary)]">{t.heatmapTitle}</h3>
      <div className="atlas-scroll-fade">
        <table className="w-full border-collapse text-center text-[13px]">
          <thead>
            <tr className="border-b border-[var(--border-subtle)] text-[var(--text-secondary)]">
              <th className="py-2 pr-3 text-left font-medium">{t.colYear}</th>
              {monthLabels.map((m) => (
                <th key={m} className="px-1.5 py-2 font-medium">
                  {m}
                </th>
              ))}
              <th className="whitespace-nowrap py-2 pl-2 font-semibold text-[var(--text-primary)]">
                {t.colAnnual}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-subtle)]">
            {analysis.monthlyHeatmap.map((row) => (
              <tr key={row.year}>
                <td className="tabular-nums py-1.5 pr-3 text-left font-semibold text-[var(--text-primary)]">
                  {row.year}
                </td>
                {row.months.map((val, idx) => {
                  const formatted = val !== null ? safeZero(val, 1).toFixed(1) : "—";
                  return (
                    <td key={idx} className="p-0.5">
                      <div className={`tabular-nums rounded px-1.5 py-1 ${heatmapCellClass(val, theme)}`}>
                        {formatted}
                      </div>
                    </td>
                  );
                })}
                <td className="p-0.5">
                  <div
                    className={`tabular-nums rounded px-2 py-1 font-semibold ${heatmapCellClass(row.ytd, theme)}`}
                  >
                    {row.ytd !== null ? safeZero(row.ytd, 1).toFixed(1) : "—"}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
