"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { EChartsOption } from "echarts";
import { Check, Download, Plus } from "lucide-react";
import EChartBox from "./EChartBox";
import {
  INDICATOR_I18N,
  TEXT,
  translateRating,
  type Locale,
} from "@/lib/i18n";
import { SENTIMENT_EXTRA } from "@/lib/i18nSentiment";
import { getChartPalette, type ThemeMode } from "@/lib/theme";
import type {
  RegimeAssetStat,
  ScannerAndCorrPayload,
  SentimentHistoryPoint,
  SentimentPayload,
} from "@/lib/types";

interface SentimentTabProps {
  sentiment: SentimentPayload;
  scannerData: ScannerAndCorrPayload;
  locale: Locale;
  theme?: ThemeMode;
  onAddToPortfolio?: (ticker: string) => void;
}

type HistoryRange = "3M" | "6M" | "YTD" | "ALL";
type RegimeMetric = "ann_return_pct" | "ann_vol_pct" | "win_rate_pct";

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
  if (theme === "light") {
    if (score < 25) return "#B91C1C";
    if (score < 45) return "#C2410C";
    if (score <= 55) return "#A16207";
    if (score <= 75) return "#047857";
    return "#065F46";
  }
  if (score < 25) return "#F87171";
  if (score < 45) return "#FB923C";
  if (score <= 55) return "#EBB152";
  if (score <= 75) return "#34D399";
  return "#2DD4BF";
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
  locale,
  theme = "dark",
  onAddToPortfolio,
}: SentimentTabProps) {
  const [historyRange, setHistoryRange] = useState<HistoryRange>("ALL");
  const [showSma20, setShowSma20] = useState<boolean>(true);
  const [regimeMode, setRegimeMode] = useState<"lagged_1d" | "same_day">("lagged_1d");
  const [regimeMetric, setRegimeMetric] = useState<RegimeMetric>("ann_return_pct");
  const [regimeTicker, setRegimeTicker] = useState<string>(
    sentiment.regime_stats?.tickers?.[0] ?? "SPY"
  );
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [searchTerm, setSearchTerm] = useState<string>("");
  const [sortField, setSortField] = useState<SortField>("vol_zscore_20d");
  const [sortAsc, setSortAsc] = useState<boolean>(false);
  const [isCompact, setIsCompact] = useState<boolean>(false);
  const [addedTicker, setAddedTicker] = useState<string | null>(null);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 639px)");
    const sync = () => setIsCompact(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  const t = TEXT[locale].sentiment;
  const tx = SENTIMENT_EXTRA[locale];
  const palette = useMemo(() => getChartPalette(theme), [theme]);
  const cur = sentiment.current;
  const localizedRating = translateRating(cur.rating, locale);

  const gaugeOption: EChartsOption = useMemo(() => {
    const arcWidth = isCompact ? 12 : 14;
    const bandColors: [number, string][] =
      theme === "light"
        ? [
            [0.25, "#DC2626"],
            [0.45, "#EA580C"],
            [0.55, "#CA8A04"],
            [0.75, "#16A34A"],
            [1, "#047857"],
          ]
        : [
            [0.25, "#D96666"],
            [0.45, "#D98A4E"],
            [0.55, "#C9A84C"],
            [0.75, "#4E9F7E"],
            [1, "#34B38A"],
          ];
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
          radius: isCompact ? "74%" : "82%",
          center: ["50%", "74%"],
          axisLine: {
            lineStyle: {
              width: arcWidth,
              color: bandColors,
            },
          },
          // 浮動游標指針停駐於半徑 62%–84%，絕不進入中央分數文字區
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
            fontSize: isCompact ? 11 : 12,
            distance: isCompact ? -20 : -22,
            formatter: (v: number) => {
              if (v === 0 || v === 25 || v === 50 || v === 75 || v === 100) return String(v);
              return "";
            },
          },
          title: {
            offsetCenter: [0, "14%"],
            color: palette.textSecondary,
            fontSize: 13,
            fontWeight: 500,
          },
          detail: {
            valueAnimation: false,
            offsetCenter: [0, "-16%"],
            fontSize: isCompact ? 30 : 34,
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

    return {
      backgroundColor: "transparent",
      tooltip: {
        trigger: "axis",
        backgroundColor: palette.tooltipBg,
        borderColor: palette.tooltipBorder,
        textStyle: { color: palette.text, fontSize: 12 },
        formatter: (params: unknown) => {
          const list = Array.isArray(params) ? params : [params];
          const first = list[0] as { dataIndex?: number } | undefined;
          const idx = first?.dataIndex ?? -1;
          const pt = visibleHistory[idx];
          if (!pt) return "";
          const smaVal = visibleSma20[idx];
          const lines = [
            `<div style="font-weight:600;margin-bottom:4px;">${pt.date}</div>`,
            `${tx.scoreLegend}: <strong style="color:${scoreColor(pt.score, theme)}">${pt.score.toFixed(1)}</strong> (${translateRating(pt.rating, locale)})`,
          ];
          if (showSma20 && smaVal !== null) {
            lines.push(`${tx.sma20Legend}: <strong>${smaVal.toFixed(1)}</strong>`);
          }
          return lines.join("<br/>");
        },
      },
      grid: { left: isCompact ? 36 : 42, right: isCompact ? 14 : 20, top: 24, bottom: 28 },
      xAxis: {
        type: "category",
        data: dates,
        axisLine: { lineStyle: { color: palette.axisLine } },
        axisLabel: { color: palette.textMuted, fontSize: 11, hideOverlap: true },
      },
      yAxis: {
        type: "value",
        min: 0,
        max: 100,
        interval: 25,
        splitLine: { lineStyle: { color: palette.gridLine } },
        axisLabel: { color: palette.textMuted, fontSize: 11 },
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
      return r.days > 0 && stat ? stat[regimeMetric] : null;
    });
    const validNums = rawValues.filter((v): v is number => v !== null);
    const maxVal = validNums.length > 0 ? Math.max(...validNums, 0) : 10;
    const minVal = validNums.length > 0 ? Math.min(...validNums, 0) : 0;
    const yMax =
      regimeMetric === "win_rate_pct"
        ? Math.min(100, Math.ceil(Math.max(maxVal, 65) / 10) * 10 + 10)
        : Math.ceil((maxVal * 1.22) / 5) * 5 || 10;
    const yMin =
      regimeMetric === "ann_return_pct" && minVal < 0
        ? Math.floor((minVal * 1.25) / 5) * 5
        : 0;

    return {
      backgroundColor: "transparent",
      tooltip: {
        trigger: "axis",
        axisPointer: { type: "shadow" },
        backgroundColor: palette.tooltipBg,
        borderColor: palette.tooltipBorder,
        textStyle: { color: palette.text, fontSize: 12 },
        formatter: (params: unknown) => {
          const item = Array.isArray(params) ? params[0] : params;
          const p = item as { dataIndex: number };
          const row = regimeRows[p.dataIndex];
          const stat = row?.assets?.[regimeTicker];
          if (!row) return "";
          if (row.days === 0 || !stat) {
            return [
              `<strong>${translateRating(row.bucket, locale)}</strong> (n=0)`,
              `<span style="color:${palette.textMuted}">${tx.noSampleTooltip}</span>`,
            ].join("<br/>");
          }
          return [
            `<strong>${translateRating(row.bucket, locale)}</strong> (n=${row.days} ${t.daysSuffix})`,
            `${regimeTicker} ${t.annRetAxis}: ${fmtPct(stat.ann_return_pct)}`,
            `${regimeTicker} ${t.annVolLabel}: ${fmtPct(stat.ann_vol_pct, false)}`,
            `${regimeTicker} ${t.winRateLabel}: ${fmtPct(stat.win_rate_pct, false, 1)}`,
          ].join("<br/>");
        },
      },
      grid: { left: isCompact ? 46 : 52, right: 16, top: 38, bottom: 48 },
      xAxis: {
        type: "category",
        data: labels,
        axisLine: { lineStyle: { color: palette.axisLine } },
        axisLabel: { color: palette.textMuted, fontSize: 11, interval: 0, lineHeight: 15 },
      },
      yAxis: {
        type: "value",
        name: metricAxisName,
        min: yMin,
        max: yMax,
        nameTextStyle: { color: palette.textMuted, fontSize: 11, padding: [0, 0, 4, 0] },
        splitLine: { lineStyle: { color: palette.gridLine } },
        axisLabel: { color: palette.textMuted, fontSize: 11, formatter: "{value}%" },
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
  }, [regimeRows, regimeMetric, regimeTicker, locale, t, tx, palette, isCompact]);

  const regimeTotalDays = useMemo(
    () => regimeRows.reduce((acc, r) => acc + r.days, 0),
    [regimeRows]
  );

  const filteredScanner = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const rows = scannerData.scanner.filter((r) => {
      if (categoryFilter !== "all" && r.category !== categoryFilter) return false;
      if (q && !r.ticker.toLowerCase().includes(q) && !r.name.toLowerCase().includes(q)) return false;
      return true;
    });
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
  }, [scannerData.scanner, categoryFilter, searchTerm, sortField, sortAsc]);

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
      window.setTimeout(() => {
        setAddedTicker((prev) => (prev === ticker ? null : prev));
      }, 1500);
    },
    [onAddToPortfolio]
  );

  return (
    <div className="space-y-6">
      {/* Row 1: CNN Gauge + History */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="flex flex-col justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 lg:col-span-5">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
            <h2 className="whitespace-nowrap text-base font-semibold text-[var(--text-primary)]">
              {t.gaugeTitle}
            </h2>
            <span className="tabular-nums text-[13px] text-[var(--text-muted)]">
              {t.gaugeScale}
            </span>
          </div>

          <EChartBox
            option={gaugeOption}
            height={224}
            theme={theme}
            exportName="cnn-fear-greed-gauge"
            exportLabel={tx.exportGauge}
          />

          <div className="mt-2 grid grid-cols-4 divide-x divide-[var(--border-subtle)] border-t border-[var(--border-subtle)] pt-4 text-center">
            {[
              { label: t.prevClose, val: cur.previous_close },
              { label: t.weekAgo, val: cur.previous_1_week },
              { label: t.monthAgo, val: cur.previous_1_month },
              { label: t.yearAgo, val: cur.previous_1_year },
            ].map((item) => (
              <div key={item.label} className="px-1.5 sm:px-2">
                <div className="text-[13px] text-[var(--text-muted)]">{item.label}</div>
                <div className="tabular-nums mt-1 text-base font-semibold text-[var(--text-primary)]">
                  {item.val !== null ? item.val.toFixed(1) : "—"}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 lg:col-span-7">
          <div className="mb-3 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-base font-semibold text-[var(--text-primary)]">
                {t.trajTitle}{" "}
                <span className="tabular-nums font-normal text-[var(--text-secondary)]">
                  ({visibleHistory.length} / {sentiment.history.length} {t.trajDays})
                </span>
              </h2>
              <p className="text-[13px] text-[var(--text-muted)]">{t.trajNote}</p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-0.5 text-[13px]">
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
                    onClick={() => setHistoryRange(item.id)}
                    className={`rounded-md px-2.5 py-1 font-medium transition-colors duration-150 ${
                      historyRange === item.id
                        ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs"
                        : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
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
        <div className="flex flex-col rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 lg:col-span-6">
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
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-elevated)]">
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${Math.min(100, Math.max(0, sc))}%`, backgroundColor: barColor }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 lg:col-span-6">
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
                  aria-label="Select asset for regime analysis"
                  value={regimeTicker}
                  onChange={(e) => setRegimeTicker(e.target.value)}
                  className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2.5 py-1 text-[13px] font-medium text-[var(--text-primary)]"
                >
                  {(sentiment.regime_stats?.tickers ?? ["SPY"]).map((tk) => (
                    <option key={tk} value={tk}>
                      {tk}
                    </option>
                  ))}
                </select>
                <div className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-0.5 text-[13px]">
                  <button
                    type="button"
                    onClick={() => setRegimeMode("lagged_1d")}
                    className={`rounded-md px-2.5 py-1 transition-colors duration-150 ${
                      regimeMode === "lagged_1d"
                        ? "bg-[var(--bg-surface)] font-medium text-[var(--text-primary)] shadow-xs"
                        : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    {t.nextDayBtn}
                  </button>
                  <button
                    type="button"
                    onClick={() => setRegimeMode("same_day")}
                    className={`rounded-md px-2.5 py-1 transition-colors duration-150 ${
                      regimeMode === "same_day"
                        ? "bg-[var(--bg-surface)] font-medium text-[var(--text-primary)] shadow-xs"
                        : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    {t.sameDayBtn}
                  </button>
                </div>
              </div>
            </div>

            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-0.5 text-[13px]">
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
                    onClick={() => setRegimeMetric(m.id)}
                    className={`rounded-md px-2.5 py-1 transition-colors duration-150 ${
                      regimeMetric === m.id
                        ? "bg-[var(--bg-surface)] font-medium text-[var(--text-primary)] shadow-xs"
                        : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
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

            {/* 5 體制明細格（n=0 顯示灰底斜紋空樣本提示） */}
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
              {regimeRows.map((row) => {
                const stat = row.assets?.[regimeTicker];
                const isEmpty = row.days === 0 || !stat || stat[regimeMetric] === null;
                const val = !isEmpty && stat ? stat[regimeMetric] : null;
                const share = regimeTotalDays > 0 ? (row.days / regimeTotalDays) * 100 : 0;
                const isCurrent = row.bucket.toLowerCase() === cur.rating.toLowerCase();
                const stripeBg =
                  theme === "light"
                    ? "repeating-linear-gradient(-45deg, rgba(17,19,24,0.03), rgba(17,19,24,0.03) 5px, rgba(17,19,24,0.08) 5px, rgba(17,19,24,0.08) 10px)"
                    : "repeating-linear-gradient(-45deg, rgba(255,255,255,0.02), rgba(255,255,255,0.02) 5px, rgba(255,255,255,0.07) 5px, rgba(255,255,255,0.07) 10px)";
                return (
                  <div
                    key={row.bucket}
                    className={`rounded-md border px-2 py-2 ${
                      isCurrent
                        ? "border-[var(--accent)]/60 bg-[var(--accent-soft)]"
                        : "border-[var(--border-subtle)] bg-[var(--bg-subtle)]"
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
                              ? (val ?? 0) >= 50
                                ? "text-[var(--positive)]"
                                : "text-[var(--negative)]"
                              : (val ?? 0) >= 0
                                ? "text-[var(--positive)]"
                                : "text-[var(--negative)]"
                      }`}
                    >
                      {isEmpty
                        ? tx.noSampleTag
                        : regimeMetric === "ann_return_pct"
                          ? fmtPct(val, true, 1)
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
            </p>
          </div>
        </div>
      </section>

      {/* Row 3: Daily Anomaly & Technical Scanner */}
      <section className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
        <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              {t.scannerTitle}{" "}
              <span className="tabular-nums font-normal text-[var(--text-secondary)]">
                ({scannerData.as_of})
              </span>
            </h2>
            <p className="text-[13px] text-[var(--text-muted)]">
              {t.scannerSub} ·{" "}
              <span className="tabular-nums">
                {tx.showingCountPrefix}
                {filteredScanner.length}/{scannerData.scanner.length}
                {tx.showingCountSuffix}
              </span>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter asset category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 py-1.5 text-[13px] text-[var(--text-primary)]"
            >
              <option value="all">
                {t.allCat} ({scannerData.scanner.length})
              </option>
              <option value="benchmark">{t.catBench}</option>
              <option value="sector">{t.catSector}</option>
              <option value="cross_asset">{t.catCross}</option>
              <option value="equity">{t.catEquity}</option>
              <option value="volatility">{tx.catVol}</option>
            </select>
            <input
              type="search"
              aria-label={t.searchPlaceholder}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder={t.searchPlaceholder}
              className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 py-1.5 text-[13px] text-[var(--text-primary)] placeholder-[var(--text-muted)]"
            />
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 py-1.5 text-[13px] font-medium text-[var(--text-primary)] transition-colors duration-150 hover:border-[var(--accent)] hover:text-[var(--accent)]"
            >
              <Download className="h-3.5 w-3.5" strokeWidth={1.7} />
              {tx.exportCsv}
            </button>
          </div>
        </div>

        <div className="max-h-[600px] overflow-auto rounded-lg border border-[var(--border-subtle)]">
          <table className="w-full border-collapse text-left text-[13px]">
            <thead className="sticky top-0 z-10 bg-[var(--bg-elevated)] shadow-[inset_0_-1px_0_var(--border-subtle)]">
              <tr className="text-[var(--text-secondary)]">
                {[
                  { key: "ticker", label: t.colAsset },
                  { key: "last_close", label: t.colClose },
                  { key: "chg_1d_pct", label: t.col1d },
                  { key: "chg_5d_pct", label: t.col5d },
                  { key: "chg_20d_pct", label: t.col20d },
                  { key: "rsi_14", label: t.colRsi },
                  { key: "vol_zscore_20d", label: t.colVolZ },
                  { key: "dist_52w_high_pct", label: t.col52w },
                  { key: "dist_52w_low_pct", label: tx.col52wLow },
                ].map((col) => (
                  <th key={col.key} className="whitespace-nowrap px-2.5 py-2.5 font-medium">
                    <button
                      type="button"
                      onClick={() => handleSort(col.key as SortField)}
                      className="inline-flex items-center gap-1 transition-colors duration-150 hover:text-[var(--text-primary)]"
                    >
                      {col.label}
                      {sortField === col.key ? (sortAsc ? " ↑" : " ↓") : ""}
                    </button>
                  </th>
                ))}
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
                return (
                  <tr
                    key={row.ticker}
                    className="transition-colors duration-100 hover:bg-[var(--bg-elevated)]/70"
                  >
                    <td className="min-w-[230px] px-2.5 py-2.5">
                      <div className="font-semibold text-[var(--text-primary)]">{row.ticker}</div>
                      <div
                        title={row.name}
                        className="max-w-[300px] truncate text-[13px] text-[var(--text-muted)]"
                      >
                        {row.name}
                      </div>
                    </td>
                    <td className="tabular-nums whitespace-nowrap px-2.5 py-2.5 text-[var(--text-primary)]">
                      {row.last_close !== null ? row.last_close.toFixed(2) : "—"}
                    </td>
                    <td
                      className={`tabular-nums whitespace-nowrap px-2.5 py-2.5 font-medium ${
                        (row.chg_1d_pct ?? 0) >= 0
                          ? "text-[var(--positive)]"
                          : "text-[var(--negative)]"
                      }`}
                    >
                      {fmtPct(row.chg_1d_pct)}
                    </td>
                    <td
                      className={`tabular-nums whitespace-nowrap px-2.5 py-2.5 ${
                        (row.chg_5d_pct ?? 0) >= 0
                          ? "text-[var(--positive)]"
                          : "text-[var(--negative)]"
                      }`}
                    >
                      {fmtPct(row.chg_5d_pct)}
                    </td>
                    <td
                      className={`tabular-nums whitespace-nowrap px-2.5 py-2.5 ${
                        (row.chg_20d_pct ?? 0) >= 0
                          ? "text-[var(--positive)]"
                          : "text-[var(--negative)]"
                      }`}
                    >
                      {fmtPct(row.chg_20d_pct)}
                    </td>
                    <td
                      className={`tabular-nums whitespace-nowrap px-2.5 py-2.5 ${
                        rsiAlert
                          ? "font-semibold text-[var(--warning)]"
                          : "text-[var(--text-primary)]"
                      }`}
                    >
                      {row.rsi_14 !== null ? row.rsi_14.toFixed(1) : "—"}
                    </td>
                    <td
                      className={`tabular-nums whitespace-nowrap px-2.5 py-2.5 ${
                        volAlert
                          ? "font-semibold text-[var(--text-primary)]"
                          : "text-[var(--text-muted)]"
                      }`}
                    >
                      {row.vol_zscore_20d !== null
                        ? `${row.vol_zscore_20d > 0 ? "+" : ""}${row.vol_zscore_20d.toFixed(2)}σ`
                        : "—"}
                    </td>
                    <td className="tabular-nums whitespace-nowrap px-2.5 py-2.5 text-[var(--text-secondary)]">
                      {fmtPct(row.dist_52w_high_pct, false)}
                    </td>
                    <td className="tabular-nums whitespace-nowrap px-2.5 py-2.5 text-[var(--text-secondary)]">
                      {fmtPct(row.dist_52w_low_pct, true)}
                    </td>
                    {onAddToPortfolio && (
                      <td className="whitespace-nowrap px-2.5 py-2.5 text-right">
                        {isInvestable ? (
                          <button
                            type="button"
                            onClick={() => handleAddClick(row.ticker)}
                            className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[13px] font-medium transition-colors duration-150 ${
                              isJustAdded
                                ? "border-[var(--positive)]/50 bg-[var(--positive)]/10 text-[var(--positive)]"
                                : "border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--accent)]"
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
      </section>
    </div>
  );
}
