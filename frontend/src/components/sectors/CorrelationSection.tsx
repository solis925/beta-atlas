"use client";

import { useMemo, useState } from "react";
import type { EChartsOption } from "echarts";
import { X } from "lucide-react";
import EChartBox from "../EChartBox";
import { A11Y_LABELS, TEXT, type Locale } from "@/lib/i18n";
import { SECTORS_EXTRA } from "@/lib/i18nSectors";
import {
  CHART_FONT_FAMILY,
  createBaseChartConfig,
  formatTooltipCard,
  getChartPalette,
  getHeatmapTextColor,
  type ThemeMode,
} from "@/lib/theme";
import type { ScannerAndCorrPayload } from "@/lib/types";

export type CorrViewMode =
  | "recent_60d"
  | "full_20y"
  | "high_vix_20y"
  | "delta_60_20y"
  | "delta_vix_20y";

interface CorrelationSectionProps {
  correlations: ScannerAndCorrPayload["correlations"];
  priceSpan?: { start: string; end: string };
  locale: Locale;
  theme: ThemeMode;
}

function readCell(matrix: (number | null)[][], i: number, j: number): number | null {
  const v = matrix[i]?.[j];
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}

function fmtCorr(val: number | null, signed = false): string {
  if (val === null || !Number.isFinite(val)) return "—";
  const safe = Math.abs(val) < 0.005 ? 0 : val;
  return `${signed && safe > 0 ? "+" : ""}${safe.toFixed(2)}`;
}

function getDeltaTextColor(val: number, theme: ThemeMode): string {
  if (theme === "dark") return "#EDEDEF";
  return Math.abs(val) >= 0.38 ? "#FFFFFF" : "#111318";
}

export default function CorrelationSection({
  correlations,
  priceSpan,
  locale,
  theme,
}: CorrelationSectionProps) {
  const [corrWindow, setCorrWindow] = useState<CorrViewMode>("recent_60d");
  const [selectedPair, setSelectedPair] = useState<[string, string] | null>(null);

  const t = TEXT[locale].sectors;
  const tx = SECTORS_EXTRA[locale];
  const a11y = A11Y_LABELS[locale];
  const palette = useMemo(() => getChartPalette(theme), [theme]);
  const tickers = correlations.tickers;
  const isDelta = corrWindow === "delta_60_20y" || corrWindow === "delta_vix_20y";

  const activeMatrix = useMemo<(number | null)[][]>(() => {
    if (corrWindow === "recent_60d") return correlations.recent_60d.matrix;
    if (corrWindow === "full_20y") return correlations.full_20y.matrix;
    if (corrWindow === "high_vix_20y") return correlations.high_vix_20y.matrix;
    const target =
      corrWindow === "delta_60_20y"
        ? correlations.recent_60d.matrix
        : correlations.high_vix_20y.matrix;
    const base = correlations.full_20y.matrix;
    return tickers.map((_, i) =>
      tickers.map((__, j) => {
        if (i === j) return 0;
        const a = readCell(target, i, j);
        const b = readCell(base, i, j);
        return a !== null && b !== null ? Number((a - b).toFixed(4)) : null;
      })
    );
  }, [corrWindow, correlations, tickers]);

  const subtitleMeta = useMemo(() => {
    if (corrWindow === "recent_60d") {
      return { label: t.corrLabel60d, days: correlations.recent_60d.sample_days };
    }
    if (corrWindow === "full_20y") {
      return { label: t.corrLabel20y, days: correlations.full_20y.sample_days };
    }
    if (corrWindow === "high_vix_20y") {
      return { label: t.corrLabelVix, days: correlations.high_vix_20y.sample_days };
    }
    if (corrWindow === "delta_60_20y") {
      return { label: tx.corrDeltaLabel60, days: correlations.recent_60d.sample_days };
    }
    return { label: tx.corrDeltaLabelVix, days: correlations.high_vix_20y.sample_days };
  }, [corrWindow, correlations, t, tx]);

  const corrOption: EChartsOption = useMemo(() => {
    const baseCfg = createBaseChartConfig(theme, { trigger: "item" });
    const deltaScale =
      theme === "light"
        ? ["#1D4ED8", "#60A5FA", "#DBEAFE", "#F1F3F6", "#FEE2E2", "#DC2626", "#991B1B"]
        : ["#1E3A8A", "#1D4ED8", "#172554", "#18181D", "#451A1A", "#991B1B", "#DC2626"];

    const points = [];
    for (let i = 0; i < tickers.length; i++) {
      for (let j = 0; j < tickers.length; j++) {
        const val = activeMatrix[i]?.[j] ?? null;
        if (val === null) {
          points.push({
            value: [j, tickers.length - 1 - i, "-"],
            itemStyle: { color: palette.elevated },
            label: { color: palette.textMuted },
          });
        } else {
          const textColor = isDelta
            ? getDeltaTextColor(val, theme)
            : getHeatmapTextColor(val, theme);
          points.push({
            value: [j, tickers.length - 1 - i, val],
            label: { color: textColor },
          });
        }
      }
    }

    return {
      ...baseCfg,
      legend: undefined,
      tooltip: {
        ...baseCfg.tooltip,
        position: "top",
        formatter: (params: unknown) => {
          const p = params as { value: [number, number, number | string] };
          const xTicker = tickers[p.value[0]];
          const yTicker = tickers[tickers.length - 1 - p.value[1]];
          const raw = p.value[2];
          const numVal = typeof raw === "number" && Number.isFinite(raw) ? raw : null;
          return formatTooltipCard(
            `${yTicker} × ${xTicker}`,
            [
              {
                label: isDelta ? tx.corrPairDeltaLabel : subtitleMeta.label,
                value: numVal === null ? tx.corrMissingVal : fmtCorr(numVal, isDelta),
                bold: true,
              },
            ],
            theme,
            xTicker !== yTicker ? tx.corrPairHint : undefined
          );
        },
      },
      grid: { left: 52, right: 14, top: 12, bottom: 68 },
      xAxis: {
        type: "category",
        data: tickers,
        axisLabel: { color: palette.text, fontSize: 11, fontFamily: CHART_FONT_FAMILY },
        axisLine: { lineStyle: { color: palette.axisLine } },
      },
      yAxis: {
        type: "category",
        data: [...tickers].reverse(),
        axisLabel: { color: palette.text, fontSize: 11, fontFamily: CHART_FONT_FAMILY },
        axisLine: { lineStyle: { color: palette.axisLine } },
      },
      visualMap: {
        show: true,
        type: "continuous",
        min: isDelta ? -0.8 : -1,
        max: isDelta ? 0.8 : 1,
        orient: "horizontal",
        left: "center",
        bottom: 6,
        itemWidth: 12,
        itemHeight: 164,
        text: isDelta ? ["+0.8", "-0.8"] : ["+1.0", "-1.0"],
        textStyle: { color: palette.textSecondary, fontSize: 11, fontFamily: CHART_FONT_FAMILY },
        inRange: { color: isDelta ? deltaScale : palette.heatmapScale },
      },
      series: [
        {
          type: "heatmap",
          data: points,
          label: {
            show: true,
            fontSize: 11,
            fontFamily: CHART_FONT_FAMILY,
            formatter: (params: unknown) => {
              const p = params as { value: [number, number, number | string] };
              const raw = p.value[2];
              if (typeof raw !== "number" || !Number.isFinite(raw)) return "—";
              return fmtCorr(raw, isDelta);
            },
          },
          itemStyle: { borderColor: palette.surface, borderWidth: 2, borderRadius: 2 },
        },
      ],
    };
  }, [activeMatrix, isDelta, palette, subtitleMeta.label, theme, tickers, tx]);

  const pairDetail = useMemo(() => {
    if (!selectedPair) return null;
    const [a, b] = selectedPair;
    const ia = tickers.indexOf(a);
    const ib = tickers.indexOf(b);
    if (ia < 0 || ib < 0 || ia === ib) return null;
    const r60 = readCell(correlations.recent_60d.matrix, ia, ib);
    const r20y = readCell(correlations.full_20y.matrix, ia, ib);
    const rvix = readCell(correlations.high_vix_20y.matrix, ia, ib);
    const d60 = r60 !== null && r20y !== null ? r60 - r20y : null;
    const dvix = rvix !== null && r20y !== null ? rvix - r20y : null;
    const primaryDelta = corrWindow === "delta_vix_20y" || corrWindow === "high_vix_20y" ? dvix : d60;
    const verdict =
      primaryDelta === null
        ? { text: tx.corrMissingVal, tone: "text-[var(--text-muted)]" }
        : primaryDelta >= 0.2
          ? { text: tx.corrBreakdownAlert, tone: "text-[var(--warning)]" }
          : primaryDelta <= -0.2
            ? { text: tx.corrDiversifyImproved, tone: "text-[var(--positive)]" }
            : { text: tx.corrRegimeStable, tone: "text-[var(--text-secondary)]" };
    return { a, b, r60, r20y, rvix, d60, dvix, verdict };
  }, [selectedPair, tickers, correlations, corrWindow, tx]);

  const corrPairInsights = useMemo(() => {
    const readPair = (a: string, b: string): number | null => {
      const ia = tickers.indexOf(a);
      const ib = tickers.indexOf(b);
      if (ia < 0 || ib < 0) return null;
      return readCell(activeMatrix, ia, ib);
    };
    const spyTlt = readPair("SPY", "TLT");
    const spyGld = readPair("SPY", "GLD");
    const spyVix = readPair("SPY", "^VIX");

    const classify = (val: number | null, isVix: boolean) => {
      if (val === null) return { tag: "—", tone: "text-[var(--text-muted)]" };
      if (isDelta) {
        if (val >= 0.2) return { tag: tx.corrBreakdownAlert, tone: "text-[var(--warning)]" };
        if (val <= -0.2) return { tag: tx.corrDiversifyImproved, tone: "text-[var(--positive)]" };
        return { tag: tx.corrRegimeStable, tone: "text-[var(--text-secondary)]" };
      }
      if (isVix) {
        return val <= -0.6
          ? { tag: tx.vixStrongInverse, tone: "text-[var(--positive)]" }
          : { tag: tx.vixModInverse, tone: "text-[var(--text-secondary)]" };
      }
      if (val <= -0.15) return { tag: tx.hedgeActive, tone: "text-[var(--positive)]" };
      if (val >= 0.2) return { tag: tx.coMovePos, tone: "text-[var(--warning)]" };
      return { tag: tx.lowCorrNeutral, tone: "text-[var(--text-secondary)]" };
    };

    return [
      { key: "spy-tlt", pair: ["SPY", "TLT"] as [string, string], label: tx.pairStockBond, val: spyTlt, ...classify(spyTlt, false) },
      { key: "spy-gld", pair: ["SPY", "GLD"] as [string, string], label: tx.pairStockGold, val: spyGld, ...classify(spyGld, false) },
      { key: "spy-vix", pair: ["SPY", "^VIX"] as [string, string], label: tx.pairStockVix, val: spyVix, ...classify(spyVix, true) },
    ];
  }, [activeMatrix, isDelta, tickers, tx]);

  const viewButtons: { key: CorrViewMode; label: string }[] = [
    { key: "recent_60d", label: t.corr60d },
    { key: "full_20y", label: t.corr20y },
    { key: "high_vix_20y", label: t.corrVix },
    { key: "delta_60_20y", label: tx.corrDelta60vs20y },
    { key: "delta_vix_20y", label: tx.corrDeltaVixVs20y },
  ];

  return (
    <div className="atlas-card flex flex-col justify-between p-5 lg:col-span-5">
      <div>
        <div className="mb-3 space-y-2.5">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-[var(--text-primary)]">{t.corrTitle}</h2>
              {priceSpan && (
                <span
                  title={tx.corr20ySpanNote}
                  className="tabular-nums rounded-md bg-[var(--bg-subtle)] px-2 py-0.5 text-[13px] text-[var(--text-secondary)]"
                >
                  20Y: {priceSpan.start.slice(0, 4)}–{priceSpan.end.slice(0, 4)}
                </span>
              )}
            </div>
            <p className="mt-0.5 text-[13px] text-[var(--text-secondary)]">
              {subtitleMeta.label} ·{" "}
              <span className="tabular-nums">{subtitleMeta.days.toLocaleString()}</span>{" "}
              {t.corrSubSuffix}
              {corrWindow !== "recent_60d" && priceSpan && (
                <span className="text-[var(--text-muted)]">
                  {" · "}
                  {tx.corr20ySpanNote}
                </span>
              )}
            </p>
          </div>
          <div
            role="group"
            aria-label={t.corrTitle}
            className="flex flex-wrap gap-1 rounded-lg bg-[var(--bg-subtle)] p-1 text-[13px]"
          >
            {viewButtons.map((opt) => {
              const active = corrWindow === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setCorrWindow(opt.key)}
                  className={`rounded-md px-2 py-1 font-medium transition-colors duration-150 ${
                    active
                      ? "atlas-tab-active text-[var(--text-primary)]"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        <EChartBox
          option={corrOption}
          height={325}
          theme={theme}
          exportName={`beta-atlas-corr-${corrWindow}`}
          exportLabel={tx.exportCorrPng}
          onPointClick={(params: unknown) => {
            const p = params as { value?: [number, number, unknown] };
            if (!Array.isArray(p.value)) return;
            const xTicker = tickers[p.value[0]];
            const yTicker = tickers[tickers.length - 1 - p.value[1]];
            if (xTicker && yTicker && xTicker !== yTicker) {
              setSelectedPair([yTicker, xTicker]);
            }
          }}
        />
      </div>

      {/* 點擊熱力圖非對角線格展開的三體制配對詳情卡 */}
      {pairDetail && (
        <div className="atlas-subpanel mt-3 p-3 text-[13px]">
          <div className="mb-2 flex items-center justify-between gap-2">
            <div className="font-semibold text-[var(--text-primary)]">
              {pairDetail.a} × {pairDetail.b}{" "}
              <span className="font-normal text-[var(--text-muted)]">· {tx.corrPairDetailTitle}</span>
            </div>
            <button
              type="button"
              aria-label={a11y.closeDialog}
              title={tx.corrPairClose}
              onClick={() => setSelectedPair(null)}
              className="rounded p-1 text-[var(--text-muted)] transition-colors duration-150 hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-md bg-[var(--bg-surface)] px-2.5 py-1.5">
              <div className="text-[var(--text-muted)]">{t.corr60d}</div>
              <div className="tabular-nums font-semibold text-[var(--text-primary)]">
                {fmtCorr(pairDetail.r60, true)}
              </div>
              <div className="tabular-nums text-[var(--text-muted)]">
                Δ {fmtCorr(pairDetail.d60, true)}
              </div>
            </div>
            <div className="rounded-md bg-[var(--bg-surface)] px-2.5 py-1.5">
              <div className="text-[var(--text-muted)]">{t.corr20y}</div>
              <div className="tabular-nums font-semibold text-[var(--text-primary)]">
                {fmtCorr(pairDetail.r20y, true)}
              </div>
              <div className="text-[var(--text-muted)]">—</div>
            </div>
            <div className="rounded-md bg-[var(--bg-surface)] px-2.5 py-1.5">
              <div className="text-[var(--text-muted)]">{t.corrVix}</div>
              <div className="tabular-nums font-semibold text-[var(--text-primary)]">
                {fmtCorr(pairDetail.rvix, true)}
              </div>
              <div className="tabular-nums text-[var(--text-muted)]">
                Δ {fmtCorr(pairDetail.dvix, true)}
              </div>
            </div>
          </div>
          <div className={`mt-2 font-medium ${pairDetail.verdict.tone}`}>{pairDetail.verdict.text}</div>
        </div>
      )}

      {/* 關鍵跨資產配對讀數摘要條（點擊即可開啟該對的三體制詳情） */}
      <div className="mt-3 border-t border-[var(--border-subtle)] pt-3">
        <div className="mb-2 flex items-center justify-between gap-2 text-[13px]">
          <span className="font-medium text-[var(--text-secondary)]">{tx.corrInsightTitle}</span>
          <span className="hidden text-[var(--text-muted)] sm:inline">{tx.corrPairHint}</span>
        </div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          {corrPairInsights.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setSelectedPair(item.pair)}
              className="atlas-subpanel px-3 py-2 text-left transition-colors duration-150 hover:bg-[var(--bg-elevated)]"
            >
              <div className="text-[13px] leading-snug text-[var(--text-muted)]">{item.label}</div>
              <div className="tabular-nums mt-0.5 text-sm font-semibold text-[var(--text-primary)]">
                {fmtCorr(item.val, true)}
              </div>
              <div className={`mt-0.5 text-[13px] font-medium leading-snug ${item.tone}`}>
                {item.tag}
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
