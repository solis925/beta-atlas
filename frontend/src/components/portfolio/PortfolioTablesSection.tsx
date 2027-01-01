"use client";

import {
  MONTH_LABELS_BY_LOCALE,
  STRESS_SCENARIO_LABELS,
  TEXT,
  translateRating,
  type Locale,
} from "@/lib/i18n";
import { safeZero, type BenchmarkKey, type PortfolioAnalysisResult } from "@/lib/riskEngine";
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
}: {
  analysis: PortfolioAnalysisResult;
  benchmark: BenchmarkKey;
  locale: Locale;
}) {
  const t = TEXT[locale].portfolio;
  return (
    <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 lg:col-span-7">
      <div className="mb-3">
        <h3 className="text-base font-semibold text-[var(--text-primary)]">{t.stressTitle}</h3>
        <p className="text-[13px] text-[var(--text-secondary)]">{t.stressSub}</p>
      </div>
      <div className="divide-y divide-[var(--border-subtle)]">
        {analysis.stressTests.map((st) => (
          <div key={st.id} className="py-3 first:pt-0 last:pb-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-sm font-semibold text-[var(--text-primary)]">
                  {STRESS_SCENARIO_LABELS[locale][st.id] ?? st.name}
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
                    <div className="text-[13px] text-[var(--text-secondary)]">{benchmark}</div>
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
        ))}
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
      <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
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
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-[13px]">
            <thead>
              <tr className="border-b border-[var(--border-subtle)] text-[var(--text-secondary)]">
                <th className="py-2 font-medium">{t.colBucket}</th>
                <th className="px-2 py-2 font-medium">{t.colDays}</th>
                <th className="px-2 py-2 font-medium">{t.colAnnRet}</th>
                <th className="px-2 py-2 font-medium">{t.colAnnVol}</th>
                <th className="pl-2 py-2 font-medium">{t.colWinRate}</th>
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
                    <td className="py-2 text-[var(--text-primary)]">
                      {translateRating(r.bucket, locale)}
                    </td>
                    <td className="tabular-nums px-2 py-2 text-[var(--text-secondary)]">{r.days}</td>
                    <td className={`tabular-nums px-2 py-2 font-medium ${retTone}`}>
                      {!empty ? `${safeZero(r.annReturnPct!, 2).toFixed(2)}%` : "—"}
                    </td>
                    <td
                      className={`tabular-nums px-2 py-2 ${
                        r.days === 0 || r.annVolPct === null
                          ? "text-[var(--text-muted)]"
                          : "text-[var(--text-primary)]"
                      }`}
                    >
                      {r.days > 0 && r.annVolPct !== null ? `${safeZero(r.annVolPct, 2).toFixed(2)}%` : "—"}
                    </td>
                    <td
                      className={`tabular-nums pl-2 py-2 ${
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

      <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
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
              <div>
                <div className="text-[var(--text-secondary)]">{t.colWinRate}</div>
                <div
                  className={`tabular-nums font-semibold ${
                    rs.winRatePct !== null ? "text-[var(--positive)]" : "text-[var(--text-muted)]"
                  }`}
                >
                  {rs.winRatePct !== null ? `${safeZero(rs.winRatePct, 1).toFixed(1)}%` : "—"}
                </div>
              </div>
              <div>
                <div className="text-[var(--text-secondary)]">{t.medianLabel}</div>
                <div
                  className={`tabular-nums font-semibold ${
                    rs.medianReturnPct !== null ? "text-[var(--text-primary)]" : "text-[var(--text-muted)]"
                  }`}
                >
                  {rs.medianReturnPct !== null ? `${safeZero(rs.medianReturnPct, 2).toFixed(2)}%` : "—"}
                </div>
              </div>
              <div>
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
    <section className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
      <h3 className="mb-3 text-base font-semibold text-[var(--text-primary)]">{t.heatmapTitle}</h3>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-center text-[13px]">
          <thead>
            <tr className="border-b border-[var(--border-subtle)] text-[var(--text-secondary)]">
              <th className="py-2 pr-3 text-left font-medium">{t.colYear}</th>
              {monthLabels.map((m) => (
                <th key={m} className="px-1.5 py-2 font-medium">
                  {m}
                </th>
              ))}
              <th className="pl-2 py-2 font-semibold text-[var(--text-primary)]">YTD</th>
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
