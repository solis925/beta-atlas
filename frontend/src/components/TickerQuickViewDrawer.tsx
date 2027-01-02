"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { EChartsOption } from "echarts";
import { Plus, RefreshCw, X } from "lucide-react";
import EChartBox from "./EChartBox";
import {
  A11Y_LABELS,
  TEXT,
  translateAssetName,
  translateRating,
  type Locale,
} from "@/lib/i18n";
import { SENTIMENT_EXTRA } from "@/lib/i18nSentiment";
import { computeFxHedgeInsight, FX_HEDGE_COPY } from "@/lib/fxHedgeInsight";
import {
  createBaseChartConfig,
  formatTooltipCard,
  getChartPalette,
  getSentimentScoreColor,
  type ThemeMode,
} from "@/lib/theme";
import type { ScannerRow, UniversePricesPayload } from "@/lib/types";

export interface TickerQuickViewDrawerProps {
  row: ScannerRow | null;
  spyChg20dPct: number | null;
  sentimentScore: number;
  sentimentRating: string;
  pricesData: UniversePricesPayload | null;
  pricesLoading: boolean;
  pricesError: string | null;
  locale: Locale;
  theme: ThemeMode;
  onClose: () => void;
  onEnsurePrices?: () => void;
  onRetryPrices?: () => void;
  onAddToPortfolio?: (ticker: string) => void;
}

type DrawerRange = 60 | 252;

function computeRollingSma(values: (number | null)[], window: number): (number | null)[] {
  const out: (number | null)[] = new Array(values.length).fill(null);
  let sum = 0;
  let count = 0;
  for (let i = 0; i < values.length; i++) {
    const v = values[i];
    if (v !== null && Number.isFinite(v)) {
      sum += v;
      count += 1;
    }
    if (i >= window) {
      const old = values[i - window];
      if (old !== null && Number.isFinite(old)) {
        sum -= old;
        count -= 1;
      }
    }
    if (i >= window - 1 && count === window) {
      out[i] = Number((sum / window).toFixed(2));
    }
  }
  return out;
}

/** 由距 52W 高/低點反推收盤在 52W 區間內的精確位置 (0–100%) */
export function compute52wRangePct(
  distHighPct: number | null,
  distLowPct: number | null
): number | null {
  if (distHighPct === null || distLowPct === null) return null;
  const highFactor = 1 / (1 + distHighPct / 100);
  const lowFactor = 1 / (1 + distLowPct / 100);
  if (!Number.isFinite(highFactor) || !Number.isFinite(lowFactor)) return null;
  const span = highFactor - lowFactor;
  if (span <= 1e-9) return 50;
  const pct = ((1 - lowFactor) / span) * 100;
  return Math.max(0, Math.min(100, pct));
}

function fmtSigned(v: number | null, digits = 2): string {
  if (v === null || !Number.isFinite(v)) return "—";
  const safe = Math.abs(v) < 1e-9 ? 0 : Number(v.toFixed(digits));
  return `${safe > 0 ? "+" : ""}${safe.toFixed(digits)}%`;
}

export default function TickerQuickViewDrawer(props: TickerQuickViewDrawerProps) {
  if (!props.row) return null;
  return <DrawerBody {...props} row={props.row} />;
}

function DrawerBody({
  row,
  spyChg20dPct,
  sentimentScore,
  sentimentRating,
  pricesData,
  pricesLoading,
  pricesError,
  locale,
  theme,
  onClose,
  onEnsurePrices,
  onRetryPrices,
  onAddToPortfolio,
}: Omit<TickerQuickViewDrawerProps, "row"> & { row: ScannerRow }) {
  const [range, setRange] = useState<DrawerRange>(60);
  const drawerRef = useRef<HTMLDivElement | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const prevFocusRef = useRef<HTMLElement | null>(null);

  const tx = SENTIMENT_EXTRA[locale];
  const ts = TEXT[locale].sentiment;
  const a11y = A11Y_LABELS[locale];
  const palette = useMemo(() => getChartPalette(theme), [theme]);

  useEffect(() => {
    onEnsurePrices?.();
  }, [onEnsurePrices]);

  useEffect(() => {
    prevFocusRef.current = document.activeElement as HTMLElement | null;
    const raf = window.requestAnimationFrame(() => closeBtnRef.current?.focus());
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener("keydown", onKey);
      const prev = prevFocusRef.current;
      if (prev && prev.isConnected && typeof prev.focus === "function") {
        prev.focus();
      }
    };
  }, [onClose]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "Tab" || !drawerRef.current) return;
    const focusable = Array.from(
      drawerRef.current.querySelectorAll<HTMLElement>(
        'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'
      )
    );
    if (focusable.length === 0) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    const active = document.activeElement as HTMLElement | null;
    if (e.shiftKey && (!active || active === first || !drawerRef.current.contains(active))) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && (!active || active === last || !drawerRef.current.contains(active))) {
      e.preventDefault();
      first.focus();
    }
  };

  const chartSeries = useMemo(() => {
    if (!pricesData) return null;
    const raw = pricesData.series[row.ticker];
    if (!raw || raw.length === 0) return null;
    const sma20All = computeRollingSma(raw, 20);
    const sma50All = computeRollingSma(raw, 50);
    const end = Math.min(pricesData.dates.length, raw.length);
    const start = Math.max(0, end - range);
    return {
      dates: pricesData.dates.slice(start, end),
      close: raw.slice(start, end),
      sma20: sma20All.slice(start, end),
      sma50: sma50All.slice(start, end),
    };
  }, [pricesData, row.ticker, range]);

  const chartOption: EChartsOption = useMemo(() => {
    if (!chartSeries) return {};
    const base = createBaseChartConfig(theme, { trigger: "axis", axisPointerType: "line" });
    return {
      ...base,
      tooltip: {
        ...base.tooltip,
        formatter: (params: unknown) => {
          const list = Array.isArray(params) ? params : [params];
          const idx = (list[0] as { dataIndex?: number } | undefined)?.dataIndex ?? -1;
          if (idx < 0 || !chartSeries.dates[idx]) return "";
          const rows = [
            {
              label: tx.drawerPriceSeries,
              value:
                chartSeries.close[idx] !== null ? chartSeries.close[idx]!.toFixed(2) : "—",
              color: palette.accent,
              bold: true,
            },
          ];
          if (chartSeries.sma20[idx] !== null) {
            rows.push({
              label: tx.drawerSma20,
              value: chartSeries.sma20[idx]!.toFixed(2),
              color: palette.warning,
              bold: false,
            });
          }
          if (chartSeries.sma50[idx] !== null) {
            rows.push({
              label: tx.drawerSma50,
              value: chartSeries.sma50[idx]!.toFixed(2),
              color: palette.neutral,
              bold: false,
            });
          }
          return formatTooltipCard(chartSeries.dates[idx], rows, theme);
        },
      },
      grid: { left: 48, right: 16, top: 34, bottom: 26 },
      xAxis: {
        type: "category",
        data: chartSeries.dates,
        axisLine: { lineStyle: { color: palette.axisLine } },
        axisLabel: {
          color: palette.textMuted,
          fontSize: 11.5,
          hideOverlap: true,
          formatter: (v: string) => (v.length >= 10 ? v.slice(5) : v),
        },
      },
      yAxis: {
        type: "value",
        scale: true,
        splitLine: { lineStyle: { color: palette.gridLine } },
        axisLabel: { color: palette.textMuted, fontSize: 11.5 },
      },
      series: [
        {
          name: tx.drawerPriceSeries,
          type: "line",
          data: chartSeries.close,
          showSymbol: false,
          lineStyle: { width: 2, color: palette.accent },
          itemStyle: { color: palette.accent },
          areaStyle: {
            color: {
              type: "linear",
              x: 0,
              y: 0,
              x2: 0,
              y2: 1,
              colorStops: [
                { offset: 0, color: palette.equityAreaTop },
                { offset: 1, color: palette.equityAreaBottom },
              ],
            },
          },
        },
        {
          name: tx.drawerSma20,
          type: "line",
          data: chartSeries.sma20,
          showSymbol: false,
          lineStyle: { width: 1.5, type: "dashed", color: palette.warning },
          itemStyle: { color: palette.warning },
        },
        {
          name: tx.drawerSma50,
          type: "line",
          data: chartSeries.sma50,
          showSymbol: false,
          lineStyle: { width: 1.3, type: "dotted", color: palette.neutral },
          itemStyle: { color: palette.neutral },
        },
      ],
    };
  }, [chartSeries, palette, theme, tx]);

  const range52w = compute52wRangePct(row.dist_52w_high_pct, row.dist_52w_low_pct);
  const relSpy20d =
    row.chg_20d_pct !== null && spyChg20dPct !== null
      ? Number((row.chg_20d_pct - spyChg20dPct).toFixed(2))
      : null;
  const isInvestable = row.ticker !== "^VIX" && row.category !== "volatility";

  const rsiDesc =
    row.rsi_14 === null
      ? "—"
      : row.rsi_14 >= 70
        ? tx.drawerRsiOverbought
        : row.rsi_14 <= 30
          ? tx.drawerRsiOversold
          : tx.drawerRsiNeutral;
  const rsiTone =
    row.rsi_14 !== null && (row.rsi_14 >= 70 || row.rsi_14 <= 30)
      ? "text-[var(--warning)]"
      : "text-[var(--text-secondary)]";

  const volSpike = row.vol_zscore_20d !== null && Math.abs(row.vol_zscore_20d) >= 2;
  const sentColor = getSentimentScoreColor(sentimentScore, theme);
  const assetMeta = useMemo(
    () => pricesData?.assets.find((a) => a.ticker === row.ticker) ?? null,
    [pricesData?.assets, row.ticker]
  );
  const fxInsight = useMemo(
    () => computeFxHedgeInsight(pricesData, row.ticker),
    [pricesData, row.ticker]
  );
  const fxCopy = fxInsight ? FX_HEDGE_COPY[fxInsight.pair.pairKey][locale] : null;
  const displayAssetName = translateAssetName(row.ticker, row.name, locale);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/55 backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={drawerRef}
        role="dialog"
        aria-modal="true"
        aria-label={`${row.ticker} ${tx.drawerTitleSuffix}`}
        onKeyDown={handleKeyDown}
        className="atlas-view-enter flex h-full w-full max-w-lg flex-col border-l border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[var(--border-subtle)] px-5 py-4">
          <div className="min-w-0">
            <div className="flex items-baseline gap-2.5">
              <h2 className="text-lg font-semibold tracking-tight text-[var(--text-primary)]">
                {row.ticker}
              </h2>
              <span className="tabular-nums text-base font-semibold text-[var(--text-primary)]">
                {row.last_close !== null ? row.last_close.toFixed(2) : "—"}
              </span>
              <span
                className={`tabular-nums text-[13px] font-medium ${
                  (row.chg_1d_pct ?? 0) >= 0 ? "text-[var(--positive)]" : "text-[var(--negative)]"
                }`}
              >
                {fmtSigned(row.chg_1d_pct)}
              </span>
            </div>
            <p className="mt-0.5 truncate text-[13px] text-[var(--text-secondary)]" title={displayAssetName}>
              {displayAssetName}
              {(assetMeta?.first_date ?? row.first_date) && (
                <span className="tabular-nums ml-2 text-[var(--text-muted)]">
                  · {tx.firstDateCol} {assetMeta?.first_date ?? row.first_date}
                </span>
              )}
            </p>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label={tx.drawerCloseAria}
            title={a11y.closeDialog}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] transition-colors duration-150 hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" strokeWidth={1.7} />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
          {/* Range toggle + Price Chart */}
          <div>
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <span className="text-[13px] font-medium text-[var(--text-secondary)]">
                {tx.drawerPriceSeries} · {tx.drawerSma20} / {tx.drawerSma50}
              </span>
              <div className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-0.5 text-[13px]">
                {([
                  { id: 60 as const, label: tx.drawerRange60d },
                  { id: 252 as const, label: tx.drawerRange1y },
                ]).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={range === opt.id}
                    onClick={() => setRange(opt.id)}
                    className={`rounded-md px-2.5 py-0.5 transition-colors duration-150 ${
                      range === opt.id
                        ? "atlas-tab-active"
                        : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {pricesLoading && !chartSeries && (
              <div className="atlas-subpanel flex h-[220px] items-center justify-center text-[13px] text-[var(--text-secondary)]">
                {tx.drawerLoading}
              </div>
            )}
            {pricesError && !chartSeries && (
              <div className="atlas-subpanel flex h-[220px] flex-col items-center justify-center gap-2.5 px-4 text-center text-[13px] text-[var(--negative)]">
                <span>{tx.drawerLoadFail}</span>
                {onRetryPrices && (
                  <button
                    type="button"
                    onClick={onRetryPrices}
                    aria-label={a11y.retryLoad}
                    className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-1 text-[13px] text-[var(--text-primary)] transition-colors duration-150 hover:border-[var(--accent)]"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    {tx.drawerRetry}
                  </button>
                )}
              </div>
            )}
            {chartSeries && (
              <EChartBox
                option={chartOption}
                height={230}
                theme={theme}
                exportName={`beta-atlas-${row.ticker.toLowerCase()}-${range}d`}
                exportLabel={a11y.exportPng}
              />
            )}
          </div>

          {/* 52W Range Bar */}
          <div className="atlas-subpanel p-3.5">
            <div className="flex items-center justify-between text-[13px]">
              <span className="font-medium text-[var(--text-secondary)]">{tx.col52wRange}</span>
              <span className="tabular-nums text-[var(--text-primary)]">
                {range52w !== null ? `${range52w.toFixed(0)}%` : "—"}
              </span>
            </div>
            <div className="relative mt-2.5 h-2 w-full rounded-full bg-[var(--bg-elevated)]">
              {range52w !== null && (
                <>
                  <div
                    className="h-full rounded-full bg-[var(--accent)]/60"
                    style={{ width: `${range52w}%` }}
                  />
                  <span
                    className="absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[var(--bg-surface)] bg-[var(--accent)]"
                    style={{ left: `${range52w}%` }}
                  />
                </>
              )}
            </div>
            <div className="mt-2 flex items-center justify-between text-[13px] text-[var(--text-muted)]">
              <span className="tabular-nums">
                {tx.rangeLowLabel}: {fmtSigned(row.dist_52w_low_pct)}
              </span>
              <span className="tabular-nums">
                {tx.rangeHighLabel}: {fmtSigned(row.dist_52w_high_pct)}
              </span>
            </div>
          </div>

          {/* Technical Momentum + Relative + Sentiment Context */}
          <div className="grid grid-cols-2 gap-2.5 text-[13px]">
            <div className="atlas-subpanel p-3">
              <div className="text-[var(--text-muted)]">{ts.col5d} / {ts.col20d}</div>
              <div className="tabular-nums mt-1 font-semibold">
                <span className={(row.chg_5d_pct ?? 0) >= 0 ? "text-[var(--positive)]" : "text-[var(--negative)]"}>
                  {fmtSigned(row.chg_5d_pct)}
                </span>
                <span className="mx-1 text-[var(--text-muted)]">/</span>
                <span className={(row.chg_20d_pct ?? 0) >= 0 ? "text-[var(--positive)]" : "text-[var(--negative)]"}>
                  {fmtSigned(row.chg_20d_pct)}
                </span>
              </div>
            </div>
            <div className="atlas-subpanel p-3">
              <div className="text-[var(--text-muted)]">{tx.drawerRelSpyLabel}</div>
              <div
                className={`tabular-nums mt-1 font-semibold ${
                  relSpy20d === null
                    ? "text-[var(--text-muted)]"
                    : relSpy20d >= 0
                      ? "text-[var(--positive)]"
                      : "text-[var(--negative)]"
                }`}
              >
                {fmtSigned(relSpy20d)}
              </div>
            </div>
            <div className="atlas-subpanel p-3">
              <div className="flex items-center justify-between text-[var(--text-muted)]">
                <span>{ts.colRsi}</span>
                <span className="tabular-nums font-semibold text-[var(--text-primary)]">
                  {row.rsi_14 !== null ? row.rsi_14.toFixed(1) : "—"}
                </span>
              </div>
              <div className={`mt-1 ${rsiTone}`}>{rsiDesc}</div>
            </div>
            <div className="atlas-subpanel p-3">
              <div className="flex items-center justify-between text-[var(--text-muted)]">
                <span>{ts.colVolZ}</span>
                <span className="tabular-nums font-semibold text-[var(--text-primary)]">
                  {row.vol_zscore_20d !== null
                    ? `${row.vol_zscore_20d > 0 ? "+" : ""}${row.vol_zscore_20d.toFixed(2)}σ`
                    : "—"}
                </span>
              </div>
              <div className={`mt-1 ${volSpike ? "font-medium text-[var(--warning)]" : "text-[var(--text-secondary)]"}`}>
                {volSpike ? tx.drawerVolSpike : tx.drawerVolNormal}
              </div>
            </div>
          </div>

          {fxInsight && fxCopy && (
            <div className="rounded-lg border border-[var(--accent)]/35 bg-[var(--accent-soft)]/50 p-3.5 text-[13px]">
              <div className="flex flex-wrap items-baseline justify-between gap-1">
                <span className="font-semibold text-[var(--text-primary)]">{fxCopy.title}</span>
                <span className="tabular-nums text-[var(--text-muted)]">
                  {fxInsight.startDate.slice(0, 4)}–{fxInsight.endDate.slice(0, 4)} ({fxInsight.years}Y)
                </span>
              </div>
              <p className="mt-0.5 text-[var(--text-secondary)]">{fxCopy.sub}</p>
              <div className="mt-2.5 grid grid-cols-3 gap-2">
                <div className="rounded-md bg-[var(--bg-surface)]/80 px-2.5 py-2">
                  <div className="text-[var(--text-muted)]">{fxCopy.cumLabel}</div>
                  <div
                    className={`tabular-nums mt-0.5 font-semibold ${
                      fxInsight.cumSpreadPct >= 0
                        ? "text-[var(--positive)]"
                        : "text-[var(--negative)]"
                    }`}
                  >
                    {fmtSigned(fxInsight.cumSpreadPct, 1)}
                  </div>
                </div>
                <div className="rounded-md bg-[var(--bg-surface)]/80 px-2.5 py-2">
                  <div className="text-[var(--text-muted)]">{fxCopy.cagrLabel}</div>
                  <div
                    className={`tabular-nums mt-0.5 font-semibold ${
                      fxInsight.cagrSpreadPct >= 0
                        ? "text-[var(--positive)]"
                        : "text-[var(--negative)]"
                    }`}
                  >
                    {fmtSigned(fxInsight.cagrSpreadPct, 2)}
                  </div>
                </div>
                <div className="rounded-md bg-[var(--bg-surface)]/80 px-2.5 py-2">
                  <div className="text-[var(--text-muted)]">{fxCopy.volLabel}</div>
                  <div className="tabular-nums mt-0.5 font-semibold text-[var(--text-primary)]">
                    {fmtSigned(fxInsight.volDiffPct, 2)}
                  </div>
                </div>
              </div>
            </div>
          )}

          <div className="atlas-subpanel flex items-center justify-between px-3.5 py-2.5 text-[13px]">
            <span className="text-[var(--text-secondary)]">{tx.drawerSentimentContext}</span>
            <span className="tabular-nums font-semibold" style={{ color: sentColor }}>
              {sentimentScore.toFixed(1)} · {translateRating(sentimentRating, locale)}
            </span>
          </div>
        </div>

        {/* Footer Action */}
        <div className="flex items-center justify-between gap-3 border-t border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-5 py-3.5">
          {isInvestable && onAddToPortfolio ? (
            <button
              type="button"
              onClick={() => {
                onAddToPortfolio(row.ticker);
                onClose();
              }}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-[var(--accent)]/60 bg-[var(--accent-soft)] px-4 py-2 text-[13px] font-medium text-[var(--accent)] transition-colors duration-150 hover:border-[var(--accent)]"
            >
              <Plus className="h-4 w-4" />
              <span>
                {row.ticker} · {tx.addToPortfolio}
              </span>
            </button>
          ) : (
            <span className="w-full text-center text-[13px] text-[var(--text-muted)]">
              {tx.nonInvestable}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
