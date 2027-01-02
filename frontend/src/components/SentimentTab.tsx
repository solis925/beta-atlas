"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { EChartsOption } from "echarts";
import { Check, Download, Layers, MessageSquarePlus, Plus, RotateCcw, Star } from "lucide-react";
import EChartBox from "./EChartBox";
import TickerQuickViewDrawer, { compute52wRangePct } from "./TickerQuickViewDrawer";
import type { FeedbackCategory } from "./FeedbackModal";
import {
  A11Y_LABELS,
  INDICATOR_I18N,
  TEXT,
  translateAssetName,
  translateRating,
  type Locale,
} from "@/lib/i18n";
import { SENTIMENT_EXTRA } from "@/lib/i18nSentiment";
import {
  createBaseChartConfig,
  formatTooltipCard,
  getChartPalette,
  getGaugeBandColors,
  getSentimentScoreColor,
  type ThemeMode,
} from "@/lib/theme";
import type {
  MetaPayload,
  RegimeAssetStat,
  ScannerAndCorrPayload,
  ScannerRow,
  SentimentHistoryPoint,
  SentimentPayload,
  UniversePricesPayload,
} from "@/lib/types";

interface SentimentTabProps {
  sentiment: SentimentPayload;
  scannerData: ScannerAndCorrPayload;
  meta?: MetaPayload;
  locale: Locale;
  theme?: ThemeMode;
  pricesData?: UniversePricesPayload | null;
  pricesLoading?: boolean;
  pricesError?: string | null;
  onEnsurePrices?: () => void;
  onRetryPrices?: () => void;
  onAddToPortfolio?: (ticker: string) => void;
  onAddTickersBatch?: (tickers: string[]) => void;
  onRequestFeedback?: (category?: FeedbackCategory, prefill?: string) => void;
}

type HistoryRange = "3M" | "6M" | "YTD" | "ALL";
type RegimeMetric = "ann_return_pct" | "ann_vol_pct" | "win_rate_pct";
type QuickFilter = "all" | "watchlist" | "oversold" | "overbought" | "vol_spike" | "near_high";

const WATCHLIST_STORAGE_KEY = "beta-atlas-watchlist";

const SENTIMENT_UI_COPY: Record<
  Locale,
  {
    watchlistFilter: string;
    watchlistSendBtn: string;
    watchlistToggleAria: string;
    requestMissingPrefix: string;
    requestMissingSuffix: string;
  }
> = {
  "zh-TW": {
    watchlistFilter: "關注清單",
    watchlistSendBtn: "將關注清單帶入組合",
    watchlistToggleAria: "切換關注清單星標",
    requestMissingPrefix: "找不到「",
    requestMissingSuffix: "」？許願新增 ETF / 個股",
  },
  "zh-CN": {
    watchlistFilter: "关注清单",
    watchlistSendBtn: "将关注清单带入组合",
    watchlistToggleAria: "切换关注清单星标",
    requestMissingPrefix: "找不到“",
    requestMissingSuffix: "”？许愿新增 ETF / 个股",
  },
  en: {
    watchlistFilter: "Watchlist",
    watchlistSendBtn: "Send Watchlist to Lab",
    watchlistToggleAria: "Toggle watchlist star",
    requestMissingPrefix: 'Missing "',
    requestMissingSuffix: '"? Request ETF / Stock',
  },
};

type SortField =
  | "ticker"
  | "last_close"
  | "chg_1d_pct"
  | "chg_5d_pct"
  | "chg_20d_pct"
  | "rsi_14"
  | "vol_zscore_20d"
  | "dist_52w_high_pct"
  | "dist_52w_low_pct";

function scoreColor(score: number, theme: ThemeMode): string {
  return getSentimentScoreColor(score, theme);
}

/** 計算對齊整數倍步長的 Y 軸上限/下限，徹底消滅 0/30/60/90/105% 等畸形頂端刻度 */
function computeCleanAxisBounds(minVal: number, maxVal: number, isWinRate: boolean) {
  if (isWinRate) {
    return { yMin: 0, yMax: 100, interval: 25 };
  }
  const span = Math.max(10, Math.max(maxVal, 0) - Math.min(minVal, 0));
  const rawStep = span / 4;
  const candidates = [5, 10, 15, 20, 25, 30, 50, 100];
  const step = candidates.find((c) => c >= rawStep) ?? Math.ceil(rawStep / 50) * 50;
  const yMax = Math.max(step, Math.ceil((Math.max(maxVal, 0) * 1.15) / step) * step);
  const yMin = minVal < 0 ? Math.floor((minVal * 1.18) / step) * step : 0;
  return { yMin, yMax, interval: step };
}

function matchesQuickFilter(
  row: ScannerRow,
  filter: QuickFilter,
  watchlist: Set<string>
): boolean {
  if (filter === "all") return true;
  if (filter === "watchlist") return watchlist.has(row.ticker);
  if (filter === "oversold") return row.rsi_14 !== null && row.rsi_14 <= 30;
  if (filter === "overbought") return row.rsi_14 !== null && row.rsi_14 >= 70;
  if (filter === "vol_spike")
    return row.vol_zscore_20d !== null && Math.abs(row.vol_zscore_20d) >= 2;
  if (filter === "near_high")
    return row.dist_52w_high_pct !== null && row.dist_52w_high_pct >= -5;
  return true;
}

function fmtPct(v: number | null, showPlus = true, digits = 2): string {
  if (v === null || Number.isNaN(v)) return "—";
  const rounded = Math.abs(v) < 1e-9 ? 0 : Number(v.toFixed(digits));
  const safe = rounded === 0 ? 0 : rounded;
  const sign = showPlus && safe > 0 ? "+" : "";
  return `${sign}${safe.toFixed(digits)}%`;
}

function bucketScoreAnchor(bucket: string): number {
  const b = bucket.toLowerCase();
  if (b === "extreme fear") return 12;
  if (b === "fear") return 35;
  if (b === "neutral") return 50;
  if (b === "greed") return 65;
  return 88;
}

function computeSmaSeries(history: SentimentHistoryPoint[], window = 20): (number | null)[] {
  const result: (number | null)[] = [];
  let sum = 0;
  for (let i = 0; i < history.length; i++) {
    sum += history[i].score;
    if (i >= window) {
      sum -= history[i - window].score;
    }
    if (i >= window - 1) {
      result.push(Number((sum / window).toFixed(2)));
    } else {
      result.push(null);
    }
  }
  return result;
}

function filterHistorySlice(
  history: SentimentHistoryPoint[],
  sma20: (number | null)[],
  range: HistoryRange
): { points: SentimentHistoryPoint[]; sma: (number | null)[] } {
  if (range === "ALL" || history.length === 0) {
    return { points: history, sma: sma20 };
  }
  const latestStr = history[history.length - 1].date;
  let cutoff = "";
  if (range === "YTD") {
    cutoff = `${latestStr.slice(0, 4)}-01-01`;
  } else {
    const dt = new Date(`${latestStr}T00:00:00Z`);
    dt.setUTCMonth(dt.getUTCMonth() - (range === "3M" ? 3 : 6));
    cutoff = dt.toISOString().slice(0, 10);
  }
  const startIdx = history.findIndex((p) => p.date >= cutoff);
  if (startIdx <= 0) {
    return { points: history, sma: sma20 };
  }
  return {
    points: history.slice(startIdx),
    sma: sma20.slice(startIdx),
  };
}

/** 防範 CSV Formula Injection 並正確雙引號跳脫 */
function sanitizeCsvCell(raw: string | number | null): string {
  if (raw === null || raw === undefined) return "";
  if (typeof raw === "number") {
    return Number.isFinite(raw) ? String(raw) : "";
  }
  let text = String(raw);
  if (/^[=+\-@\t\r]/.test(text)) {
    text = `'${text}`;
  }
  if (/[",\r\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

export default function SentimentTab({
  sentiment,
  scannerData,
  meta,
  locale,
  theme = "dark",
  pricesData = null,
  pricesLoading = false,
  pricesError = null,
  onEnsurePrices,
  onRetryPrices,
  onAddToPortfolio,
  onAddTickersBatch,
  onRequestFeedback,
}: SentimentTabProps) {
  const [historyRange, setHistoryRange] = useState<HistoryRange>("ALL");
  const [showSma20, setShowSma20] = useState<boolean>(true);
  const [regimeMode, setRegimeMode] = useState<"lagged_1d" | "same_day">("lagged_1d");
  const [regimeMetric, setRegimeMetric] = useState<RegimeMetric>("ann_return_pct");
  const [regimeTicker, setRegimeTicker] = useState<string>(
    sentiment.regime_stats?.tickers?.[0] ?? "SPY"
  );
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [quickFilter, setQuickFilter] = useState<QuickFilter>("all");
  const [searchTerm, setSearchTerm] = useState<string>("");
  const [sortField, setSortField] = useState<SortField>("vol_zscore_20d");
  const [sortAsc, setSortAsc] = useState<boolean>(false);
  const [isCompact, setIsCompact] = useState<boolean>(false);
  const [addedTicker, setAddedTicker] = useState<string | null>(null);
  const [drawerTicker, setDrawerTicker] = useState<string | null>(null);
  const [watchlist, setWatchlist] = useState<string[]>([]);
  const addTimerRef = useRef<number | null>(null);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(WATCHLIST_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setWatchlist(parsed.filter((v): v is string => typeof v === "string"));
        }
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  const toggleWatchlist = useCallback((ticker: string) => {
    setWatchlist((prev) => {
      const next = prev.includes(ticker) ? prev.filter((t) => t !== ticker) : [...prev, ticker];
      try {
        window.localStorage.setItem(WATCHLIST_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  const watchlistSet = useMemo(() => new Set(watchlist), [watchlist]);
  const uiCopy = SENTIMENT_UI_COPY[locale];

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 639px)");
    const sync = () => setIsCompact(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => {
      mq.removeEventListener("change", sync);
      if (addTimerRef.current !== null) {
        window.clearTimeout(addTimerRef.current);
      }
    };
  }, []);

  const t = TEXT[locale].sentiment;
  const tx = SENTIMENT_EXTRA[locale];
  const a11y = A11Y_LABELS[locale];
  const palette = useMemo(() => getChartPalette(theme), [theme]);
  const cur = sentiment.current;
  const localizedRating = translateRating(cur.rating, locale);

  const historyPercentile = useMemo(() => {
    if (sentiment.history.length === 0) return null;
    const below = sentiment.history.filter((p) => p.score < cur.score).length;
    return Math.round((below / sentiment.history.length) * 100);
  }, [sentiment.history, cur.score]);

  const spyChg20dPct = useMemo(
    () => scannerData.scanner.find((r) => r.ticker === "SPY")?.chg_20d_pct ?? null,
    [scannerData.scanner]
  );

  const drawerRow = useMemo(
    () => (drawerTicker ? scannerData.scanner.find((r) => r.ticker === drawerTicker) ?? null : null),
    [drawerTicker, scannerData.scanner]
  );

  const firstDateByTicker = useMemo(() => {
    const map = new Map<string, string>();
    for (const a of pricesData?.assets ?? []) {
      if (a.first_date) map.set(a.ticker, a.first_date);
    }
    return map;
  }, [pricesData?.assets]);

  const marketBreadth = useMemo(() => {
    const investable = scannerData.scanner.filter(
      (r) => r.ticker !== "^VIX" && r.category !== "volatility" && r.chg_1d_pct !== null
    );
    let advancers = 0;
    let decliners = 0;
    let overbought = 0;
    let oversold = 0;
    let topGainer: ScannerRow | null = null;
    let topLoser: ScannerRow | null = null;
    for (const r of investable) {
      const chg = r.chg_1d_pct ?? 0;
      if (chg > 0) advancers += 1;
      else if (chg < 0) decliners += 1;
      if (r.rsi_14 !== null && r.rsi_14 >= 70) overbought += 1;
      if (r.rsi_14 !== null && r.rsi_14 <= 30) oversold += 1;
      if (!topGainer || chg > (topGainer.chg_1d_pct ?? -Infinity)) topGainer = r;
      if (!topLoser || chg < (topLoser.chg_1d_pct ?? Infinity)) topLoser = r;
    }
    const total = Math.max(1, advancers + decliners);
    return {
      advancers,
      decliners,
      advPct: (advancers / total) * 100,
      overbought,
      oversold,
      topGainer,
      topLoser,
    };
  }, [scannerData.scanner]);

  const sentimentSpanText = useMemo(() => {
    const cov = meta?.data_coverage;
    const start = cov?.sentiment_start_date ?? sentiment.history[0]?.date;
    const end = cov?.sentiment_end_date ?? sentiment.history[sentiment.history.length - 1]?.date;
    const days = cov?.sentiment_days ?? sentiment.history.length;
    if (!start || !end) return t.trajNote;
    return `${tx.sentimentSpanLabel} ${start} – ${end} (${days} ${t.trajDays})`;
  }, [meta?.data_coverage, sentiment.history, t.trajDays, t.trajNote, tx.sentimentSpanLabel]);

  const gaugeOption: EChartsOption = useMemo(() => {
    const arcWidth = isCompact ? 12 : 14;
    const bandColors = getGaugeBandColors(theme);
    return {
      backgroundColor: "transparent",
      series: [
        {
          type: "gauge",
          startAngle: 180,
          endAngle: 0,
          min: 0,
          max: 100,
          splitNumber: 4,
          radius: isCompact ? "76%" : "86%",
          center: ["50%", "68%"],
          axisLine: {
            lineStyle: {
              width: arcWidth,
              color: bandColors,
            },
          },
          pointer: {
            icon: "path://M-4,0 L0,-24 L4,0 Z",
            length: "22%",
            width: isCompact ? 7 : 8,
            offsetCenter: [0, "-62%"],
            itemStyle: { color: palette.text },
          },
          axisTick: { show: false },
          splitLine: {
            distance: -arcWidth,
            length: arcWidth,
            lineStyle: { color: palette.surface, width: 2 },
          },
          axisLabel: {
            color: palette.textMuted,
            fontSize: 12,
            distance: isCompact ? -25 : -28,
            formatter: (v: number) => {
              if (v === 0 || v === 25 || v === 50 || v === 75 || v === 100) return String(v);
              return "";
            },
          },
          title: {
            offsetCenter: [0, "18%"],
            color: palette.textSecondary,
            fontSize: 13,
            fontWeight: 500,
          },
          detail: {
            valueAnimation: false,
            offsetCenter: [0, "-12%"],
            fontSize: isCompact ? 32 : 36,
            fontWeight: 700,
            color: scoreColor(cur.score, theme),
            formatter: (v: number) => `${v.toFixed(1)}`,
          },
          data: [{ value: cur.score, name: localizedRating }],
        },
      ],
    };
  }, [cur.score, isCompact, localizedRating, palette, theme]);

  const fullSma20 = useMemo(() => computeSmaSeries(sentiment.history, 20), [sentiment.history]);

  const { points: visibleHistory, sma: visibleSma20 } = useMemo(
    () => filterHistorySlice(sentiment.history, fullSma20, historyRange),
    [sentiment.history, fullSma20, historyRange]
  );

  const historyOption: EChartsOption = useMemo(() => {
    const dates = visibleHistory.map((h) => h.date);
    const scores = visibleHistory.map((h) => h.score);
    const isLight = theme === "light";
    const areaTop = isLight ? "rgba(29, 78, 216, 0.16)" : "rgba(117, 164, 245, 0.24)";
    const areaBottom = isLight ? "rgba(29, 78, 216, 0.01)" : "rgba(117, 164, 245, 0.02)";
    const greedZone = isLight ? "rgba(4, 120, 87, 0.06)" : "rgba(52, 211, 153, 0.06)";
    const fearZone = isLight ? "rgba(185, 28, 28, 0.06)" : "rgba(248, 113, 113, 0.06)";
    const labelPillBg = isLight ? "rgba(255, 255, 255, 0.88)" : "rgba(16, 16, 20, 0.84)";
    const greedText = isCompact ? tx.greedShort : t.greedMark;
    const fearText = isCompact ? tx.fearShort : t.fearMark;

    const base = createBaseChartConfig(theme, { trigger: "axis", axisPointerType: "line" });
    return {
      ...base,
      legend: undefined,
      tooltip: {
        ...base.tooltip,
        formatter: (params: unknown) => {
          const list = Array.isArray(params) ? params : [params];
          const first = list[0] as { dataIndex?: number } | undefined;
          const idx = first?.dataIndex ?? -1;
          const pt = visibleHistory[idx];
          if (!pt) return "";
          const smaVal = visibleSma20[idx];
          const rows = [
            {
              label: tx.scoreLegend,
              value: `${pt.score.toFixed(1)} (${translateRating(pt.rating, locale)})`,
              color: scoreColor(pt.score, theme),
              bold: true,
            },
          ];
          if (showSma20 && smaVal !== null) {
            rows.push({
              label: tx.sma20Legend,
              value: smaVal.toFixed(1),
              color: palette.warning,
              bold: false,
            });
          }
          return formatTooltipCard(pt.date, rows, theme);
        },
      },
      grid: { left: isCompact ? 38 : 42, right: isCompact ? 14 : 20, top: 24, bottom: 28 },
      xAxis: {
        type: "category",
        data: dates,
        axisLine: { lineStyle: { color: palette.axisLine } },
        axisLabel: { color: palette.textMuted, fontSize: 11.5, hideOverlap: true },
      },
      yAxis: {
        type: "value",
        min: 0,
        max: 100,
        interval: 25,
        splitLine: { lineStyle: { color: palette.gridLine } },
        axisLabel: { color: palette.textMuted, fontSize: 11.5 },
      },
      series: [
        {
          name: tx.scoreLegend,
          type: "line",
          data: scores,
          showSymbol: false,
          lineStyle: { width: 2, color: palette.accent },
          areaStyle: {
            color: {
              type: "linear",
              x: 0,
              y: 0,
              x2: 0,
              y2: 1,
              colorStops: [
                { offset: 0, color: areaTop },
                { offset: 1, color: areaBottom },
              ],
            },
          },
          markArea: {
            silent: true,
            data: [
              [{ yAxis: 75, itemStyle: { color: greedZone } }, { yAxis: 100 }],
              [{ yAxis: 0, itemStyle: { color: fearZone } }, { yAxis: 25 }],
            ],
          },
          markLine: {
            silent: true,
            animation: false,
            symbol: "none",
            lineStyle: { type: "dashed", width: 1 },
            data:
              dates.length > 0
                ? [
                    [
                      { coord: [0, 75], lineStyle: { color: palette.positive } },
                      {
                        coord: [Math.max(0, dates.length - 1), 75],
                        label: {
                          position: "insideEndTop",
                          distance: [0, 4],
                          formatter: greedText,
                          color: palette.positive,
                          backgroundColor: labelPillBg,
                          padding: [2, 6],
                          borderRadius: 4,
                          fontSize: 11,
                          fontWeight: 500,
                        },
                      },
                    ],
                    [
                      { coord: [0, 25], lineStyle: { color: palette.negative } },
                      {
                        coord: [Math.max(0, dates.length - 1), 25],
                        label: {
                          position: "insideEndBottom",
                          distance: [0, 4],
                          formatter: fearText,
                          color: palette.negative,
                          backgroundColor: labelPillBg,
                          padding: [2, 6],
                          borderRadius: 4,
                          fontSize: 11,
                          fontWeight: 500,
                        },
                      },
                    ],
                  ]
                : [],
          },
        },
        ...(showSma20
          ? [
              {
                name: tx.sma20Legend,
                type: "line" as const,
                data: visibleSma20,
                showSymbol: false,
                smooth: 0.15,
                lineStyle: { width: 1.75, type: "dashed" as const, color: palette.warning },
                z: 4,
              },
            ]
          : []),
      ],
    };
  }, [visibleHistory, visibleSma20, showSma20, theme, palette, isCompact, locale, t, tx]);

  const regimeRows = useMemo(
    () => sentiment.regime_stats?.[regimeMode] ?? [],
    [sentiment.regime_stats, regimeMode]
  );

  const hasSmallSampleBucket = useMemo(
    () => regimeRows.some((r) => r.days > 0 && r.days < 5),
    [regimeRows]
  );

  const regimeChartOption: EChartsOption = useMemo(() => {
    const labels = regimeRows.map((r) => `${translateRating(r.bucket, locale)}\n(n=${r.days})`);
    const metricAxisName =
      regimeMetric === "ann_return_pct"
        ? t.annRetAxis
        : regimeMetric === "ann_vol_pct"
          ? tx.annVolAxis
          : tx.winRateAxis;

    const rawValues = regimeRows.map((r) => {
      const stat: RegimeAssetStat | undefined = r.assets?.[regimeTicker];
      if (r.days <= 0 || !stat) return null;
      if (regimeMetric === "ann_return_pct" && r.days < 5) {
        return stat.mean_daily_pct ?? stat.ann_return_pct ?? null;
      }
      return stat[regimeMetric];
    });
    const validNums = rawValues.filter((v): v is number => v !== null);
    const maxVal = validNums.length > 0 ? Math.max(...validNums, 0) : 10;
    const minVal = validNums.length > 0 ? Math.min(...validNums, 0) : 0;
    const { yMin, yMax, interval } = computeCleanAxisBounds(
      minVal,
      maxVal,
      regimeMetric === "win_rate_pct"
    );
    const base = createBaseChartConfig(theme, { trigger: "axis", axisPointerType: "shadow" });

    return {
      ...base,
      legend: undefined,
      tooltip: {
        ...base.tooltip,
        formatter: (params: unknown) => {
          const item = Array.isArray(params) ? params[0] : params;
          const p = item as { dataIndex: number };
          const row = regimeRows[p.dataIndex];
          const stat = row?.assets?.[regimeTicker];
          if (!row) return "";
          const title = `${translateRating(row.bucket, locale)} (n=${row.days} ${t.daysSuffix})`;
          if (row.days === 0 || !stat) {
            return formatTooltipCard(title, [{ label: tx.noSampleTag, value: "—" }], theme, tx.noSampleTooltip);
          }
          const isSmall = row.days < 5;
          const rows = [
            isSmall && stat.mean_daily_pct != null
              ? { label: `${regimeTicker} ${tx.meanDailyLabel}`, value: fmtPct(stat.mean_daily_pct), bold: true }
              : { label: `${regimeTicker} ${t.annRetAxis}`, value: fmtPct(stat.ann_return_pct), bold: true },
            { label: `${regimeTicker} ${t.annVolLabel}`, value: fmtPct(stat.ann_vol_pct, false) },
            { label: `${regimeTicker} ${t.winRateLabel}`, value: fmtPct(stat.win_rate_pct, false, 1) },
          ];
          return formatTooltipCard(title, rows, theme, isSmall ? tx.smallSampleWarn : undefined);
        },
      },
      grid: { left: isCompact ? 48 : 54, right: 16, top: 38, bottom: 48 },
      xAxis: {
        type: "category",
        data: labels,
        axisLine: { lineStyle: { color: palette.axisLine } },
        axisLabel: { color: palette.textMuted, fontSize: 11.5, interval: 0, lineHeight: 16 },
      },
      yAxis: {
        type: "value",
        name: metricAxisName,
        min: yMin,
        max: yMax,
        interval,
        nameTextStyle: { color: palette.textMuted, fontSize: 11.5, padding: [0, 0, 4, 0] },
        splitLine: { lineStyle: { color: palette.gridLine } },
        axisLabel: { color: palette.textMuted, fontSize: 11.5, formatter: "{value}%" },
      },
      series: [
        {
          type: "bar",
          barWidth: isCompact ? "52%" : "44%",
          data: rawValues.map((v) => {
            if (v === null) {
              return {
                value: 0,
                itemStyle: { color: "transparent" },
                label: {
                  show: true,
                  position: "top" as const,
                  distance: 6,
                  formatter: tx.noSampleTag,
                  color: palette.textMuted,
                  backgroundColor: palette.elevated,
                  borderColor: palette.borderStrong,
                  borderWidth: 1,
                  borderRadius: 4,
                  padding: [3, 6],
                  fontSize: 11,
                },
              };
            }
            const barColor =
              regimeMetric === "ann_vol_pct"
                ? palette.accent
                : regimeMetric === "win_rate_pct"
                  ? v >= 50
                    ? palette.positive
                    : palette.negative
                  : v >= 0
                    ? palette.positive
                    : palette.negative;
            const isNeg = v < 0;
            const formatted =
              regimeMetric === "ann_return_pct"
                ? fmtPct(v, true, 1)
                : fmtPct(v, false, 1);
            return {
              value: v,
              itemStyle: {
                color: barColor,
                borderRadius: isNeg ? [0, 0, 4, 4] : [4, 4, 0, 0],
              },
              label: {
                show: true,
                position: isNeg ? ("bottom" as const) : ("top" as const),
                distance: 4,
                formatter: formatted,
                color: palette.textSecondary,
                fontSize: 11,
                fontWeight: 600,
              },
            };
          }),
          ...(regimeMetric === "win_rate_pct"
            ? {
                markLine: {
                  silent: true,
                  symbol: "none",
                  lineStyle: { type: "dashed" as const, color: palette.textMuted, width: 1 },
                  data: [
                    {
                      yAxis: 50,
                      label: {
                        position: "insideEndTop" as const,
                        formatter: tx.baseline50,
                        color: palette.textMuted,
                        fontSize: 11,
                      },
                    },
                  ],
                },
              }
            : {}),
        },
      ],
    };
  }, [regimeRows, regimeMetric, regimeTicker, locale, t, tx, palette, theme, isCompact]);

  const regimeTotalDays = useMemo(
    () => regimeRows.reduce((acc, r) => acc + r.days, 0),
    [regimeRows]
  );

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const r of scannerData.scanner) {
      counts[r.category] = (counts[r.category] ?? 0) + 1;
    }
    return counts;
  }, [scannerData.scanner]);

  const baseFilteredRows = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return scannerData.scanner.filter((r) => {
      if (categoryFilter !== "all" && r.category !== categoryFilter) return false;
      if (q) {
        const locName = translateAssetName(r.ticker, r.name, locale).toLowerCase();
        if (
          !r.ticker.toLowerCase().includes(q) &&
          !r.name.toLowerCase().includes(q) &&
          !locName.includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [scannerData.scanner, categoryFilter, searchTerm, locale]);

  const quickFilterCounts = useMemo<Record<QuickFilter, number>>(
    () => ({
      all: baseFilteredRows.length,
      watchlist: baseFilteredRows.filter((r) => matchesQuickFilter(r, "watchlist", watchlistSet)).length,
      oversold: baseFilteredRows.filter((r) => matchesQuickFilter(r, "oversold", watchlistSet)).length,
      overbought: baseFilteredRows.filter((r) => matchesQuickFilter(r, "overbought", watchlistSet)).length,
      vol_spike: baseFilteredRows.filter((r) => matchesQuickFilter(r, "vol_spike", watchlistSet)).length,
      near_high: baseFilteredRows.filter((r) => matchesQuickFilter(r, "near_high", watchlistSet)).length,
    }),
    [baseFilteredRows, watchlistSet]
  );

  const filteredScanner = useMemo(() => {
    const rows = baseFilteredRows.filter((r) => matchesQuickFilter(r, quickFilter, watchlistSet));
    rows.sort((a, b) => {
      const va = a[sortField];
      const vb = b[sortField];
      if (sortField === "ticker") {
        return sortAsc
          ? String(va).localeCompare(String(vb))
          : String(vb).localeCompare(String(va));
      }
      const na = typeof va === "number" ? va : -Infinity;
      const nb = typeof vb === "number" ? vb : -Infinity;
      return sortAsc ? na - nb : nb - na;
    });
    return rows;
  }, [baseFilteredRows, quickFilter, watchlistSet, sortField, sortAsc]);

  const investableWatchlist = useMemo(() => {
    const valid = new Set(
      scannerData.scanner
        .filter((r) => r.ticker !== "^VIX" && r.category !== "volatility")
        .map((r) => r.ticker)
    );
    return watchlist.filter((tk) => valid.has(tk));
  }, [scannerData.scanner, watchlist]);

  const handleResetFilters = useCallback(() => {
    setCategoryFilter("all");
    setQuickFilter("all");
    setSearchTerm("");
  }, []);

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortAsc((prev) => !prev);
    } else {
      setSortField(field);
      setSortAsc(field === "ticker");
    }
  };

  const handleExportCsv = useCallback(() => {
    const headers = [
      "Ticker",
      "Name",
      "Category",
      "Last Close",
      "1D %",
      "5D %",
      "20D %",
      "RSI(14)",
      "Vol Z(20D)",
      "Dist 52W High %",
      "Dist 52W Low %",
    ];
    const lines = [
      headers.map(sanitizeCsvCell).join(","),
      ...filteredScanner.map((r) =>
        [
          r.ticker,
          r.name,
          r.category,
          r.last_close,
          r.chg_1d_pct,
          r.chg_5d_pct,
          r.chg_20d_pct,
          r.rsi_14,
          r.vol_zscore_20d,
          r.dist_52w_high_pct,
          r.dist_52w_low_pct,
        ]
          .map(sanitizeCsvCell)
          .join(",")
      ),
    ];
    const blob = new Blob(["\uFEFF" + lines.join("\r\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `beta-atlas-scanner-${scannerData.as_of}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }, [filteredScanner, scannerData.as_of]);

  const handleAddClick = useCallback(
    (ticker: string) => {
      if (!onAddToPortfolio) return;
      onAddToPortfolio(ticker);
      setAddedTicker(ticker);
      if (addTimerRef.current !== null) {
        window.clearTimeout(addTimerRef.current);
      }
      addTimerRef.current = window.setTimeout(() => {
        setAddedTicker((prev) => (prev === ticker ? null : prev));
        addTimerRef.current = null;
      }, 1500);
    },
    [onAddToPortfolio]
  );

  return (
    <div className="space-y-6">
      {/* Row 0: Market Breadth & Regime Pulse Strip */}
      <section className="atlas-card flex flex-wrap items-center justify-between gap-x-5 gap-y-2.5 px-4 py-2.5 text-[13px]">
        <div className="flex min-w-[200px] flex-1 items-center gap-3">
          <div className="flex items-center gap-2 whitespace-nowrap">
            <span className="tabular-nums font-semibold text-[var(--positive)]">
              {tx.breadthAdvancers} {marketBreadth.advancers}
            </span>
            <span className="text-[var(--text-muted)]">/</span>
            <span className="tabular-nums font-semibold text-[var(--negative)]">
              {tx.breadthDecliners} {marketBreadth.decliners}
            </span>
          </div>
          <div className="hidden h-1.5 min-w-[72px] max-w-[140px] flex-1 overflow-hidden rounded-full bg-[var(--negative)]/45 sm:block">
            <div
              className="h-full rounded-l-full bg-[var(--positive)]"
              style={{ width: `${marketBreadth.advPct.toFixed(1)}%` }}
            />
          </div>
          <span className="hidden whitespace-nowrap text-[var(--text-muted)] md:inline">
            {tx.breadthOverbought}{" "}
            <strong className="tabular-nums text-[var(--text-primary)]">{marketBreadth.overbought}</strong>
            {" · "}
            {tx.breadthOversold}{" "}
            <strong className="tabular-nums text-[var(--text-primary)]">{marketBreadth.oversold}</strong>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {marketBreadth.topGainer && (
            <button
              type="button"
              onClick={() => setDrawerTicker(marketBreadth.topGainer!.ticker)}
              className="inline-flex items-center gap-1.5 rounded-md bg-[var(--bg-subtle)] px-2 py-0.5 transition-colors duration-150 hover:bg-[var(--bg-elevated)]"
            >
              <span className="text-[var(--text-muted)]">{tx.breadthTopGainer}</span>
              <span className="font-semibold text-[var(--text-primary)]">
                {marketBreadth.topGainer.ticker}
              </span>
              <span className="tabular-nums font-medium text-[var(--positive)]">
                {fmtPct(marketBreadth.topGainer.chg_1d_pct)}
              </span>
            </button>
          )}
          {marketBreadth.topLoser && (
            <button
              type="button"
              onClick={() => setDrawerTicker(marketBreadth.topLoser!.ticker)}
              className="inline-flex items-center gap-1.5 rounded-md bg-[var(--bg-subtle)] px-2 py-0.5 transition-colors duration-150 hover:bg-[var(--bg-elevated)]"
            >
              <span className="text-[var(--text-muted)]">{tx.breadthTopLoser}</span>
              <span className="font-semibold text-[var(--text-primary)]">
                {marketBreadth.topLoser.ticker}
              </span>
              <span className="tabular-nums font-medium text-[var(--negative)]">
                {fmtPct(marketBreadth.topLoser.chg_1d_pct)}
              </span>
            </button>
          )}
        </div>
      </section>

      {/* Row 1: CNN Gauge + History */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="atlas-card flex flex-col justify-between p-5 lg:col-span-5">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
            <h2 className="whitespace-nowrap text-base font-semibold text-[var(--text-primary)]">
              {t.gaugeTitle}
            </h2>
            <span className="tabular-nums text-[13px] text-[var(--text-muted)]">
              {historyPercentile !== null
                ? `${tx.percentileLabel} · ${tx.percentilePrefix}${historyPercentile}${tx.percentileSuffix}`
                : t.gaugeScale}
            </span>
          </div>

          <EChartBox
            option={gaugeOption}
            height={224}
            theme={theme}
            exportName="cnn-fear-greed-gauge"
            exportLabel={tx.exportGauge}
          />

          <div className="mt-2 grid grid-cols-4 divide-x divide-[var(--border-subtle)] border-t border-[var(--border-subtle)] pt-3.5 text-center">
            {[
              { label: t.prevClose, val: cur.previous_close },
              { label: t.weekAgo, val: cur.previous_1_week },
              { label: t.monthAgo, val: cur.previous_1_month },
              { label: t.yearAgo, val: cur.previous_1_year },
            ].map((item) => {
              const delta =
                item.val !== null ? Number((cur.score - item.val).toFixed(1)) : null;
              const deltaTone =
                delta === null || delta === 0
                  ? "text-[var(--text-muted)]"
                  : delta > 0
                    ? "text-[var(--positive)]"
                    : "text-[var(--negative)]";
              return (
                <div key={item.label} className="px-1.5 sm:px-2">
                  <div className="text-[13px] text-[var(--text-muted)]">{item.label}</div>
                  <div className="tabular-nums mt-1 text-base font-semibold text-[var(--text-primary)]">
                    {item.val !== null ? item.val.toFixed(1) : "—"}
                  </div>
                  <div className={`tabular-nums text-[13px] ${deltaTone}`}>
                    {delta !== null ? `${delta > 0 ? "+" : ""}${delta.toFixed(1)}` : "—"}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="atlas-card flex flex-col justify-between p-5 lg:col-span-7">
          <div className="mb-3 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-base font-semibold text-[var(--text-primary)]">
                {t.trajTitle}{" "}
                <span className="tabular-nums font-normal text-[var(--text-secondary)]">
                  ({visibleHistory.length} / {sentiment.history.length} {t.trajDays})
                </span>
              </h2>
              <p className="tabular-nums text-[13px] text-[var(--text-muted)]">{sentimentSpanText}</p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-0.5 text-[13px]">
                {(
                  [
                    { id: "3M", label: tx.range3m },
                    { id: "6M", label: tx.range6m },
                    { id: "YTD", label: tx.rangeYtd },
                    { id: "ALL", label: tx.rangeAll },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={historyRange === item.id}
                    onClick={() => setHistoryRange(item.id)}
                    className={`rounded-md px-2.5 py-1 font-medium transition-colors duration-150 ${
                      historyRange === item.id
                        ? "atlas-tab-active"
                        : "border border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                aria-pressed={showSma20}
                onClick={() => setShowSma20((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[13px] font-medium transition-colors duration-150 ${
                  showSma20
                    ? "border-[var(--warning)]/50 bg-[var(--warning)]/10 text-[var(--text-primary)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                <span
                  className="inline-block h-0.5 w-3 border-t-2 border-dashed"
                  style={{ borderColor: palette.warning }}
                />
                {tx.sma20Toggle}
              </button>
            </div>
          </div>

          <EChartBox
            option={historyOption}
            height={284}
            theme={theme}
            exportName={`cnn-sentiment-history-${historyRange.toLowerCase()}`}
            exportLabel={tx.exportHistory}
          />
        </div>
      </section>

      {/* Row 2: 7 Underlying Indicators + Conditional Regime Stats */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="atlas-card flex flex-col p-5 lg:col-span-6">
          <div className="mb-4 flex items-baseline justify-between gap-2">
            <h2 className="text-base font-semibold text-[var(--text-primary)]">{t.driversTitle}</h2>
            <span className="text-[13px] text-[var(--text-muted)]">{t.driversSub}</span>
          </div>
          <div className="divide-y divide-[var(--border-subtle)]">
            {sentiment.indicators.map((ind) => {
              const sc = ind.score ?? 50;
              const barColor = scoreColor(sc, theme);
              const loc = INDICATOR_I18N[locale][ind.key];
              return (
                <div key={ind.key} className="py-3 first:pt-0 last:pb-0">
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-[var(--text-primary)]">
                        {loc?.name ?? ind.name}
                      </div>
                      <div className="text-[13px] text-[var(--text-secondary)]">
                        {loc?.desc ?? ind.description}
                      </div>
                    </div>
                    <div className="shrink-0 text-right">
                      <div className="tabular-nums text-sm font-semibold" style={{ color: barColor }}>
                        {ind.score !== null ? ind.score.toFixed(1) : "—"}
                      </div>
                      <div className="text-[13px] text-[var(--text-muted)]">
                        {translateRating(ind.rating, locale)}
                      </div>
                    </div>
                  </div>
                  <div className="relative mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-elevated)]">
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${Math.min(100, Math.max(0, sc))}%`, backgroundColor: barColor }}
                    />
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-y-0 left-1/2 w-px bg-[var(--text-muted)]/55"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="atlas-card flex flex-col justify-between p-5 lg:col-span-6">
          <div>
            <div className="mb-3 flex flex-col gap-2.5 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <h2 className="text-base font-semibold text-[var(--text-primary)]">{t.regimeTitle}</h2>
                <p className="tabular-nums text-[13px] text-[var(--text-muted)]">
                  {t.regimeWindow}: {sentiment.regime_stats?.window_start} –{" "}
                  {sentiment.regime_stats?.window_end} (n=
                  {sentiment.regime_stats?.sample_days ?? 0})
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label={a11y.regimeAssetSelect}
                  value={regimeTicker}
                  onChange={(e) => setRegimeTicker(e.target.value)}
                  className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-2.5 py-1 text-[13px] font-medium text-[var(--text-primary)]"
                >
                  {(sentiment.regime_stats?.tickers ?? ["SPY"]).map((tk) => (
                    <option key={tk} value={tk}>
                      {tk}
                    </option>
                  ))}
                </select>
                <div className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-0.5 text-[13px]">
                  <button
                    type="button"
                    aria-pressed={regimeMode === "lagged_1d"}
                    onClick={() => setRegimeMode("lagged_1d")}
                    className={`rounded-md px-2.5 py-1 transition-colors duration-150 ${
                      regimeMode === "lagged_1d"
                        ? "atlas-tab-active"
                        : "border border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    {t.nextDayBtn}
                  </button>
                  <button
                    type="button"
                    aria-pressed={regimeMode === "same_day"}
                    onClick={() => setRegimeMode("same_day")}
                    className={`rounded-md px-2.5 py-1 transition-colors duration-150 ${
                      regimeMode === "same_day"
                        ? "atlas-tab-active"
                        : "border border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    {t.sameDayBtn}
                  </button>
                </div>
              </div>
            </div>

            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-0.5 text-[13px]">
                {(
                  [
                    { id: "ann_return_pct", label: tx.metricAnnRet },
                    { id: "ann_vol_pct", label: tx.metricAnnVol },
                    { id: "win_rate_pct", label: tx.metricWinRate },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    aria-pressed={regimeMetric === m.id}
                    onClick={() => setRegimeMetric(m.id)}
                    className={`rounded-md px-2.5 py-1 transition-colors duration-150 ${
                      regimeMetric === m.id
                        ? "atlas-tab-active"
                        : "border border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            <EChartBox
              option={regimeChartOption}
              height={268}
              theme={theme}
              exportName={`sentiment-regime-${regimeTicker.toLowerCase()}-${regimeMetric}`}
              exportLabel={tx.exportRegime}
            />
          </div>

          <div className="mt-3 space-y-2.5 border-t border-[var(--border-subtle)] pt-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[13px]">
              <span className="font-medium text-[var(--text-secondary)]">{tx.regimeDistTitle}</span>
              <span className="tabular-nums text-[var(--text-muted)]">
                {tx.currentRegimeTag}:{" "}
                <strong className="font-medium text-[var(--text-primary)]">{localizedRating}</strong>{" "}
                · n={regimeTotalDays} {t.daysSuffix}
              </span>
            </div>

            {/* 5 區間樣本佔比橫向條 */}
            <div className="flex h-2 w-full overflow-hidden rounded-full bg-[var(--bg-elevated)]">
              {regimeRows.map((row) => {
                const share = regimeTotalDays > 0 ? (row.days / regimeTotalDays) * 100 : 0;
                if (share <= 0) return null;
                return (
                  <div
                    key={row.bucket}
                    title={`${translateRating(row.bucket, locale)}: ${row.days} (${share.toFixed(0)}%)`}
                    style={{
                      width: `${share}%`,
                      backgroundColor: scoreColor(bucketScoreAnchor(row.bucket), theme),
                    }}
                  />
                );
              })}
            </div>

            {/* 5 體制明細格（n=0 顯示斜紋空樣本；n<5 顯示日均與小樣本保護） */}
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
              {regimeRows.map((row) => {
                const stat = row.assets?.[regimeTicker];
                const isSmall = row.days > 0 && row.days < 5;
                const val =
                  row.days === 0 || !stat
                    ? null
                    : regimeMetric === "ann_return_pct" && isSmall
                      ? (stat.mean_daily_pct ?? stat.ann_return_pct ?? null)
                      : stat[regimeMetric];
                const isEmpty = val === null;
                const share = regimeTotalDays > 0 ? (row.days / regimeTotalDays) * 100 : 0;
                const isCurrent = row.bucket.toLowerCase() === cur.rating.toLowerCase();
                const stripeBg =
                  theme === "light"
                    ? "repeating-linear-gradient(-45deg, rgba(17,19,24,0.03), rgba(17,19,24,0.03) 5px, rgba(17,19,24,0.08) 5px, rgba(17,19,24,0.08) 10px)"
                    : "repeating-linear-gradient(-45deg, rgba(255,255,255,0.02), rgba(255,255,255,0.02) 5px, rgba(255,255,255,0.07) 5px, rgba(255,255,255,0.07) 10px)";
                return (
                  <div
                    key={row.bucket}
                    className={`rounded-md px-2.5 py-2 ${
                      isCurrent
                        ? "border border-[var(--accent)]/60 bg-[var(--accent-soft)]"
                        : "atlas-subpanel"
                    }`}
                    style={isEmpty ? { backgroundImage: stripeBg } : undefined}
                  >
                    <div className="flex items-center justify-between gap-1 text-[13px] text-[var(--text-secondary)]">
                      <span className="truncate font-medium">{translateRating(row.bucket, locale)}</span>
                    </div>
                    <div
                      className={`tabular-nums mt-0.5 text-[13px] font-semibold ${
                        isEmpty
                          ? "text-[var(--text-muted)]"
                          : regimeMetric === "ann_vol_pct"
                            ? "text-[var(--accent)]"
                            : regimeMetric === "win_rate_pct"
                              ? val >= 50
                                ? "text-[var(--positive)]"
                                : "text-[var(--negative)]"
                              : val >= 0
                                ? "text-[var(--positive)]"
                                : "text-[var(--negative)]"
                      }`}
                    >
                      {isEmpty
                        ? tx.noSampleTag
                        : regimeMetric === "ann_return_pct"
                          ? fmtPct(val, true, isSmall ? 2 : 1)
                          : fmtPct(val, false, 1)}
                    </div>
                    <div className="tabular-nums text-[13px] text-[var(--text-muted)]">
                      n={row.days} · {share.toFixed(0)}%
                    </div>
                  </div>
                );
              })}
            </div>

            <p className="text-[13px] text-[var(--text-muted)]">
              {regimeMode === "lagged_1d" ? t.regimeNextHint : t.regimeSameHint}
              {hasSmallSampleBucket && regimeMetric === "ann_return_pct"
                ? ` · ${tx.smallSampleWarn}`
                : ""}
            </p>
          </div>
        </div>
      </section>

      {/* Row 3: Daily Anomaly & Technical Scanner */}
      <section className="atlas-card p-5">
        <div className="mb-3 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              {t.scannerTitle}{" "}
              <span className="tabular-nums font-normal text-[var(--text-secondary)]">
                ({scannerData.as_of})
              </span>
            </h2>
            <p className="text-[13px] text-[var(--text-muted)]">
              {tx.scannerSpanNote} ·{" "}
              <span className="tabular-nums">
                {tx.showingCountPrefix}
                {filteredScanner.length}/{scannerData.scanner.length}
                {tx.showingCountSuffix}
              </span>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label={a11y.scannerCategorySelect}
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-3 py-1.5 text-[13px] text-[var(--text-primary)]"
            >
              <option value="all">
                {t.allCat} ({scannerData.scanner.length})
              </option>
              <option value="benchmark">
                {t.catBench} ({categoryCounts.benchmark ?? 0})
              </option>
              <option value="sector">
                {t.catSector} ({categoryCounts.sector ?? 0})
              </option>
              <option value="cross_asset">
                {t.catCross} ({categoryCounts.cross_asset ?? 0})
              </option>
              <option value="international">
                {t.catInternational} ({categoryCounts.international ?? 0})
              </option>
              <option value="thematic">
                {t.catThematic} ({categoryCounts.thematic ?? 0})
              </option>
              <option value="equity">
                {t.catEquity} ({categoryCounts.equity ?? 0})
              </option>
              <option value="volatility">
                {tx.catVol} ({categoryCounts.volatility ?? 0})
              </option>
            </select>
            <input
              type="search"
              aria-label={a11y.searchInput}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder={t.searchPlaceholder}
              className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-3 py-1.5 text-[13px] text-[var(--text-primary)] placeholder-[var(--text-muted)]"
            />
            <button
              type="button"
              disabled={filteredScanner.length === 0}
              aria-label={a11y.exportCsv}
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-3 py-1.5 text-[13px] font-medium text-[var(--text-primary)] transition-colors duration-150 hover:border-[var(--accent)] hover:text-[var(--accent)] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Download className="h-3.5 w-3.5" strokeWidth={1.7} />
              {tx.exportCsv}
            </button>
          </div>
        </div>

        {/* 一鍵異常快篩膠囊 + 我的關注清單（與類別／搜尋 AND 聯動） */}
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-[13px]">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: "all" as const, label: tx.quickFilterAll },
                { id: "watchlist" as const, label: `★ ${uiCopy.watchlistFilter}` },
                { id: "oversold" as const, label: tx.quickFilterOversold },
                { id: "overbought" as const, label: tx.quickFilterOverbought },
                { id: "vol_spike" as const, label: tx.quickFilterVolSpike },
                { id: "near_high" as const, label: tx.quickFilterNearHigh },
              ]
            ).map((qf) => {
              const active = quickFilter === qf.id;
              return (
                <button
                  key={qf.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setQuickFilter(qf.id)}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 transition-colors duration-150 ${
                    active
                      ? "border-[var(--accent)] bg-[var(--accent-soft)] font-medium text-[var(--accent)]"
                      : "border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <span>{qf.label}</span>
                  <span className="tabular-nums text-[var(--text-muted)]">
                    {quickFilterCounts[qf.id]}
                  </span>
                </button>
              );
            })}
          </div>

          {onAddTickersBatch && investableWatchlist.length > 0 && (
            <button
              type="button"
              onClick={() => onAddTickersBatch(investableWatchlist)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--accent)]/60 bg-[var(--accent-soft)] px-2.5 py-1 font-medium text-[var(--accent)] transition-colors duration-150 hover:border-[var(--accent)]"
            >
              <Layers className="h-3.5 w-3.5" strokeWidth={1.7} />
              <span>
                {uiCopy.watchlistSendBtn} ({investableWatchlist.length})
              </span>
            </button>
          )}
        </div>

        {filteredScanner.length === 0 ? (
          <div className="atlas-subpanel flex flex-col items-center justify-center gap-2.5 px-6 py-12 text-center">
            <p className="text-sm font-semibold text-[var(--text-primary)]">{tx.emptyTitle}</p>
            <p className="text-[13px] text-[var(--text-muted)]">{tx.emptyHint}</p>
            <div className="mt-1 flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={handleResetFilters}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-1.5 text-[13px] font-medium text-[var(--text-primary)] transition-colors duration-150 hover:border-[var(--accent)] hover:text-[var(--accent)]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                {tx.resetFiltersBtn}
              </button>
              {onRequestFeedback && searchTerm.trim().length > 0 && (
                <button
                  type="button"
                  onClick={() => onRequestFeedback("ticker", searchTerm.trim())}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--accent)]/60 bg-[var(--accent-soft)] px-3 py-1.5 text-[13px] font-medium text-[var(--accent)] transition-colors duration-150 hover:border-[var(--accent)]"
                >
                  <MessageSquarePlus className="h-3.5 w-3.5" />
                  <span>
                    {uiCopy.requestMissingPrefix}
                    {searchTerm.trim()}
                    {uiCopy.requestMissingSuffix}
                  </span>
                </button>
              )}
            </div>
          </div>
        ) : (
        <div className="atlas-scroll-fade max-h-[600px] overflow-auto rounded-lg border border-[var(--border-subtle)]">
          <table className="w-full border-collapse text-left text-[13px]">
            <thead className="sticky top-0 z-10 bg-[var(--bg-elevated)] shadow-[inset_0_-1px_0_var(--border-subtle)]">
              <tr className="text-[var(--text-secondary)]">
                {[
                  { key: "ticker", label: t.colAsset, alignRight: false },
                  { key: "last_close", label: t.colClose, alignRight: true },
                  { key: "chg_1d_pct", label: t.col1d, alignRight: true },
                  { key: "chg_5d_pct", label: t.col5d, alignRight: true },
                  { key: "chg_20d_pct", label: t.col20d, alignRight: true },
                  { key: "rsi_14", label: t.colRsi, alignRight: true },
                  { key: "vol_zscore_20d", label: t.colVolZ, alignRight: true },
                  { key: "dist_52w_high_pct", label: t.col52w, alignRight: true },
                  { key: "dist_52w_low_pct", label: tx.col52wLow, alignRight: true },
                ].map((col) => (
                  <th
                    key={col.key}
                    aria-sort={
                      sortField === col.key ? (sortAsc ? "ascending" : "descending") : "none"
                    }
                    className={`whitespace-nowrap px-2.5 py-2.5 font-medium ${
                      col.alignRight ? "text-right" : "text-left"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => handleSort(col.key as SortField)}
                      className={`inline-flex items-center gap-1 transition-colors duration-150 hover:text-[var(--text-primary)] ${
                        col.alignRight ? "justify-end" : ""
                      }`}
                    >
                      {col.label}
                      {sortField === col.key ? (sortAsc ? " ↑" : " ↓") : ""}
                    </button>
                  </th>
                ))}
                <th className="whitespace-nowrap px-2.5 py-2.5 text-left font-medium">
                  {tx.col52wRange}
                </th>
                {onAddToPortfolio && (
                  <th className="whitespace-nowrap px-2.5 py-2.5 text-right font-medium">
                    {tx.colAction}
                  </th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)] bg-[var(--bg-surface)]">
              {filteredScanner.map((row) => {
                const rsiAlert =
                  row.rsi_14 !== null && (row.rsi_14 >= 70 || row.rsi_14 <= 30);
                const volAlert =
                  row.vol_zscore_20d !== null && Math.abs(row.vol_zscore_20d) >= 2;
                const isInvestable = row.ticker !== "^VIX" && row.category !== "volatility";
                const isJustAdded = addedTicker === row.ticker;
                const isStarred = watchlistSet.has(row.ticker);
                const range52w = compute52wRangePct(row.dist_52w_high_pct, row.dist_52w_low_pct);
                const displayName = translateAssetName(row.ticker, row.name, locale);
                const firstYear = (row.first_date ?? firstDateByTicker.get(row.ticker))?.slice(0, 4);
                return (
                  <tr
                    key={row.ticker}
                    tabIndex={0}
                    onClick={() => setDrawerTicker(row.ticker)}
                    onKeyDown={(e) => {
                      if (e.target !== e.currentTarget) return;
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setDrawerTicker(row.ticker);
                      }
                    }}
                    className="cursor-pointer transition-colors duration-100 hover:bg-[var(--bg-elevated)]/70 focus-visible:bg-[var(--bg-elevated)]/70"
                  >
                    <td className="min-w-[215px] px-2.5 py-2.5">
                      <div className="flex items-start gap-2">
                        <button
                          type="button"
                          aria-pressed={isStarred}
                          aria-label={`${row.ticker} ${uiCopy.watchlistToggleAria}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleWatchlist(row.ticker);
                          }}
                          className={`mt-0.5 shrink-0 rounded p-0.5 transition-colors duration-150 ${
                            isStarred
                              ? "text-[var(--warning)]"
                              : "text-[var(--text-muted)]/60 hover:text-[var(--text-primary)]"
                          }`}
                        >
                          <Star
                            className="h-3.5 w-3.5"
                            strokeWidth={1.8}
                            fill={isStarred ? "currentColor" : "none"}
                          />
                        </button>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="font-semibold text-[var(--text-primary)]">
                              {row.ticker}
                            </span>
                            {firstYear && (
                              <span className="tabular-nums text-[13px] text-[var(--text-muted)]">
                                · {firstYear}
                              </span>
                            )}
                          </div>
                          <div
                            title={displayName}
                            className="max-w-[225px] truncate text-[13px] text-[var(--text-muted)]"
                          >
                            {displayName}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="atlas-num-col px-2.5 py-2.5 text-[var(--text-primary)]">
                      {row.last_close !== null ? row.last_close.toFixed(2) : "—"}
                    </td>
                    <td
                      className={`atlas-num-col px-2.5 py-2.5 font-medium ${
                        (row.chg_1d_pct ?? 0) >= 0
                          ? "text-[var(--positive)]"
                          : "text-[var(--negative)]"
                      }`}
                    >
                      {fmtPct(row.chg_1d_pct)}
                    </td>
                    <td
                      className={`atlas-num-col px-2.5 py-2.5 ${
                        (row.chg_5d_pct ?? 0) >= 0
                          ? "text-[var(--positive)]"
                          : "text-[var(--negative)]"
                      }`}
                    >
                      {fmtPct(row.chg_5d_pct)}
                    </td>
                    <td
                      className={`atlas-num-col px-2.5 py-2.5 ${
                        (row.chg_20d_pct ?? 0) >= 0
                          ? "text-[var(--positive)]"
                          : "text-[var(--negative)]"
                      }`}
                    >
                      {fmtPct(row.chg_20d_pct)}
                    </td>
                    <td
                      className={`atlas-num-col px-2.5 py-2.5 ${
                        rsiAlert
                          ? "font-semibold text-[var(--warning)]"
                          : "text-[var(--text-primary)]"
                      }`}
                    >
                      {row.rsi_14 !== null ? row.rsi_14.toFixed(1) : "—"}
                    </td>
                    <td
                      className={`atlas-num-col px-2.5 py-2.5 ${
                        volAlert
                          ? "font-semibold text-[var(--text-primary)]"
                          : "text-[var(--text-muted)]"
                      }`}
                    >
                      {row.vol_zscore_20d !== null
                        ? `${row.vol_zscore_20d > 0 ? "+" : ""}${row.vol_zscore_20d.toFixed(2)}σ`
                        : "—"}
                    </td>
                    <td className="atlas-num-col px-2.5 py-2.5 text-[var(--text-secondary)]">
                      {fmtPct(row.dist_52w_high_pct, false)}
                    </td>
                    <td className="atlas-num-col px-2.5 py-2.5 text-[var(--text-secondary)]">
                      {fmtPct(row.dist_52w_low_pct, true)}
                    </td>
                    <td className="min-w-[110px] px-2.5 py-2.5">
                      {range52w !== null ? (
                        <div className="flex items-center gap-2">
                          <div className="relative h-1.5 flex-1 rounded-full bg-[var(--bg-elevated)]">
                            <div
                              className="h-full rounded-full bg-[var(--accent)]/60"
                              style={{ width: `${range52w}%` }}
                            />
                            <span
                              className="absolute top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border border-[var(--bg-surface)] bg-[var(--accent)]"
                              style={{ left: `${range52w}%` }}
                            />
                          </div>
                          <span className="tabular-nums w-8 text-right text-[13px] text-[var(--text-muted)]">
                            {range52w.toFixed(0)}%
                          </span>
                        </div>
                      ) : (
                        <span className="text-[var(--text-muted)]">—</span>
                      )}
                    </td>
                    {onAddToPortfolio && (
                      <td className="whitespace-nowrap px-2.5 py-2.5 text-right">
                        {isInvestable ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleAddClick(row.ticker);
                            }}
                            className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[13px] font-medium transition-colors duration-150 ${
                              isJustAdded
                                ? "border-[var(--positive)]/50 bg-[var(--positive)]/10 text-[var(--positive)]"
                                : "border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--accent)]"
                            }`}
                          >
                            {isJustAdded ? (
                              <Check className="h-3.5 w-3.5" strokeWidth={2} />
                            ) : (
                              <Plus className="h-3.5 w-3.5" strokeWidth={1.8} />
                            )}
                            {isJustAdded ? tx.addedFeedback : tx.addToPortfolio}
                          </button>
                        ) : (
                          <span className="text-[13px] text-[var(--text-muted)]">
                            {tx.nonInvestable}
                          </span>
                        )}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        )}
      </section>

      <TickerQuickViewDrawer
        row={drawerRow}
        spyChg20dPct={spyChg20dPct}
        sentimentScore={cur.score}
        sentimentRating={cur.rating}
        pricesData={pricesData}
        pricesLoading={pricesLoading}
        pricesError={pricesError}
        locale={locale}
        theme={theme}
        onClose={() => setDrawerTicker(null)}
        onEnsurePrices={onEnsurePrices}
        onRetryPrices={onRetryPrices}
        onAddToPortfolio={onAddToPortfolio}
      />
    </div>
  );
}
