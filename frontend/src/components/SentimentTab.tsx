"use client";

import { useMemo, useState } from "react";
import type { EChartsOption } from "echarts";
import EChartBox from "./EChartBox";
import {
  INDICATOR_I18N,
  TEXT,
  translateRating,
  type Locale,
} from "@/lib/i18n";
import type { ScannerAndCorrPayload, SentimentPayload } from "@/lib/types";

interface SentimentTabProps {
  sentiment: SentimentPayload;
  scannerData: ScannerAndCorrPayload;
  locale: Locale;
}

type SortField =
  | "ticker"
  | "last_close"
  | "chg_1d_pct"
  | "chg_5d_pct"
  | "chg_20d_pct"
  | "rsi_14"
  | "vol_zscore_20d"
  | "dist_52w_high_pct";

function scoreColor(score: number): string {
  if (score < 25) return "#F87171";
  if (score < 45) return "#F97316";
  if (score <= 55) return "#EAB308";
  if (score <= 75) return "#22C55E";
  return "#34D399";
}

function fmtPct(v: number | null, showPlus = true): string {
  if (v === null || Number.isNaN(v)) return "—";
  const sign = showPlus && v > 0 ? "+" : "";
  return `${sign}${v.toFixed(2)}%`;
}

export default function SentimentTab({ sentiment, scannerData, locale }: SentimentTabProps) {
  const [regimeMode, setRegimeMode] = useState<"lagged_1d" | "same_day">("lagged_1d");
  const [regimeTicker, setRegimeTicker] = useState<string>(
    sentiment.regime_stats?.tickers?.[0] ?? "SPY"
  );
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [searchTerm, setSearchTerm] = useState<string>("");
  const [sortField, setSortField] = useState<SortField>("vol_zscore_20d");
  const [sortAsc, setSortAsc] = useState<boolean>(false);

  const t = TEXT[locale].sentiment;
  const cur = sentiment.current;
  const localizedRating = translateRating(cur.rating, locale);

  const gaugeOption: EChartsOption = useMemo(
    () => ({
      backgroundColor: "transparent",
      series: [
        {
          type: "gauge",
          startAngle: 180,
          endAngle: 0,
          min: 0,
          max: 100,
          splitNumber: 4,
          radius: "92%",
          center: ["50%", "66%"],
          axisLine: {
            lineStyle: {
              width: 14,
              color: [
                [0.25, "#D96666"],
                [0.45, "#D98A4E"],
                [0.55, "#C9A84C"],
                [0.75, "#4E9F7E"],
                [1, "#34B38A"],
              ],
            },
          },
          pointer: {
            length: "58%",
            width: 3.5,
            itemStyle: { color: "#EDEDEF" },
          },
          axisTick: { show: false },
          splitLine: { length: 14, lineStyle: { color: "#101013", width: 2 } },
          axisLabel: {
            color: "#8B8D98",
            fontSize: 11,
            distance: 22,
            formatter: (v: number) => {
              if (v === 0 || v === 25 || v === 50 || v === 75 || v === 100) return String(v);
              return "";
            },
          },
          title: {
            offsetCenter: [0, "34%"],
            color: "#8B8D98",
            fontSize: 13,
          },
          detail: {
            valueAnimation: false,
            offsetCenter: [0, "10%"],
            fontSize: 34,
            fontWeight: 700,
            color: scoreColor(cur.score),
            formatter: (v: number) => `${v.toFixed(1)}`,
          },
          data: [{ value: cur.score, name: localizedRating }],
        },
      ],
    }),
    [cur.score, localizedRating]
  );

  const historyOption: EChartsOption = useMemo(() => {
    const dates = sentiment.history.map((h) => h.date);
    const scores = sentiment.history.map((h) => h.score);
    return {
      backgroundColor: "transparent",
      tooltip: {
        trigger: "axis",
        backgroundColor: "#141418",
        borderColor: "rgba(255,255,255,0.14)",
        textStyle: { color: "#EDEDEF", fontSize: 12 },
      },
      grid: { left: 42, right: 16, top: 18, bottom: 28 },
      xAxis: {
        type: "category",
        data: dates,
        axisLine: { lineStyle: { color: "rgba(255,255,255,0.06)" } },
        axisLabel: { color: "#8B8D98", fontSize: 11 },
      },
      yAxis: {
        type: "value",
        min: 0,
        max: 100,
        splitLine: { lineStyle: { color: "rgba(255,255,255,0.06)" } },
        axisLabel: { color: "#8B8D98", fontSize: 11 },
      },
      series: [
        {
          name: t.gaugeTitle,
          type: "line",
          data: scores,
          showSymbol: false,
          lineStyle: { width: 2, color: "#6B9BF2" },
          areaStyle: {
            color: {
              type: "linear",
              x: 0,
              y: 0,
              x2: 0,
              y2: 1,
              colorStops: [
                { offset: 0, color: "rgba(107, 155, 242, 0.28)" },
                { offset: 1, color: "rgba(107, 155, 242, 0.02)" },
              ],
            },
          },
          markLine: {
            silent: true,
            symbol: "none",
            lineStyle: { type: "dashed", width: 1 },
            data: [
              {
                yAxis: 75,
                lineStyle: { color: "#34D399" },
                label: { position: "insideEndTop", formatter: t.greedMark, color: "#34D399", fontSize: 11 },
              },
              {
                yAxis: 25,
                lineStyle: { color: "#F87171" },
                label: { position: "insideEndBottom", formatter: t.fearMark, color: "#F87171", fontSize: 11 },
              },
            ],
          },
        },
      ],
    };
  }, [sentiment.history, t]);

  const regimeChartOption: EChartsOption = useMemo(() => {
    const rows = sentiment.regime_stats?.[regimeMode] ?? [];
    const labels = rows.map((r) => `${translateRating(r.bucket, locale)}\n(n=${r.days})`);
    const values = rows.map((r) => r.assets?.[regimeTicker]?.ann_return_pct ?? 0);
    return {
      backgroundColor: "transparent",
      tooltip: {
        trigger: "axis",
        backgroundColor: "#141418",
        borderColor: "rgba(255,255,255,0.14)",
        textStyle: { color: "#EDEDEF", fontSize: 12 },
        formatter: (params: unknown) => {
          const item = Array.isArray(params) ? params[0] : params;
          const p = item as { dataIndex: number };
          const row = rows[p.dataIndex];
          const stat = row?.assets?.[regimeTicker];
          if (!row || !stat) return "";
          return [
            `<strong>${translateRating(row.bucket, locale)}</strong> (n=${row.days} ${t.daysSuffix})`,
            `${regimeTicker} ${t.annRetAxis}: ${stat.ann_return_pct ?? "N/A"}%`,
            `${regimeTicker} ${t.annVolLabel}: ${stat.ann_vol_pct ?? "N/A"}%`,
            `${regimeTicker} ${t.winRateLabel}: ${stat.win_rate_pct ?? "N/A"}%`,
          ].join("<br/>");
        },
      },
      grid: { left: 48, right: 16, top: 34, bottom: 44 },
      xAxis: {
        type: "category",
        data: labels,
        axisLine: { lineStyle: { color: "rgba(255,255,255,0.06)" } },
        axisLabel: { color: "#8B8D98", fontSize: 11, interval: 0 },
      },
      yAxis: {
        type: "value",
        name: t.annRetAxis,
        nameTextStyle: { color: "#8B8D98", fontSize: 11 },
        splitLine: { lineStyle: { color: "rgba(255,255,255,0.06)" } },
        axisLabel: { color: "#8B8D98", fontSize: 11, formatter: "{value}%" },
      },
      series: [
        {
          type: "bar",
          barWidth: "46%",
          data: values.map((v) => ({
            value: v,
            itemStyle: { color: v >= 0 ? "#34D399" : "#F87171", borderRadius: [4, 4, 0, 0] },
          })),
        },
      ],
    };
  }, [sentiment.regime_stats, regimeMode, regimeTicker, locale, t]);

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

  return (
    <div className="space-y-6">
      {/* Row 1: CNN Gauge + History */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-lg border border-white/[0.08] bg-[#101013] p-5 lg:col-span-5">
          <div className="flex items-baseline justify-between">
            <h2 className="text-base font-semibold text-[#EDEDEF]">{t.gaugeTitle}</h2>
            <span className="text-[13px] text-[#8B8D98]">{t.gaugeScale}</span>
          </div>

          <EChartBox option={gaugeOption} height={220} />

          <div className="mt-2 grid grid-cols-4 divide-x divide-white/[0.07] border-t border-white/[0.08] pt-4 text-center">
            {[
              { label: t.prevClose, val: cur.previous_close },
              { label: t.weekAgo, val: cur.previous_1_week },
              { label: t.monthAgo, val: cur.previous_1_month },
              { label: t.yearAgo, val: cur.previous_1_year },
            ].map((item) => (
              <div key={item.label} className="px-2">
                <div className="text-[13px] text-[#8B8D98]">{item.label}</div>
                <div className="tabular-nums mt-1 text-base font-semibold text-[#EDEDEF]">
                  {item.val !== null ? item.val.toFixed(1) : "—"}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-lg border border-white/[0.08] bg-[#101013] p-5 lg:col-span-7">
          <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-base font-semibold text-[#EDEDEF]">
              {t.trajTitle} ({sentiment.history.length} {t.trajDays})
            </h2>
            <span className="text-[13px] text-[#8B8D98]">{t.trajNote}</span>
          </div>
          <EChartBox option={historyOption} height={288} />
        </div>
      </section>

      {/* Row 2: 7 Underlying Indicators + Conditional Regime Stats */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-lg border border-white/[0.08] bg-[#101013] p-5 lg:col-span-6">
          <div className="mb-4 flex items-baseline justify-between">
            <h2 className="text-base font-semibold text-[#EDEDEF]">{t.driversTitle}</h2>
            <span className="text-[13px] text-[#8B8D98]">{t.driversSub}</span>
          </div>
          <div className="divide-y divide-white/[0.07]">
            {sentiment.indicators.map((ind) => {
              const sc = ind.score ?? 50;
              const barColor = scoreColor(sc);
              const loc = INDICATOR_I18N[locale][ind.key];
              return (
                <div key={ind.key} className="py-3 first:pt-0 last:pb-0">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <div className="text-sm font-medium text-[#EDEDEF]">{loc?.name ?? ind.name}</div>
                      <div className="text-[13px] text-[#8B8D98]">{loc?.desc ?? ind.description}</div>
                    </div>
                    <div className="text-right">
                      <div className="tabular-nums text-sm font-semibold" style={{ color: barColor }}>
                        {ind.score !== null ? ind.score.toFixed(1) : "—"}
                      </div>
                      <div className="text-[13px] text-[#8B8D98]">{translateRating(ind.rating, locale)}</div>
                    </div>
                  </div>
                  <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-white/[0.07]">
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

        <div className="rounded-lg border border-white/[0.08] bg-[#101013] p-5 lg:col-span-6">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-[#EDEDEF]">{t.regimeTitle}</h2>
              <p className="text-[13px] text-[#8B8D98]">
                {t.regimeWindow}: {sentiment.regime_stats?.window_start} – {sentiment.regime_stats?.window_end} (n=
                {sentiment.regime_stats?.sample_days ?? 0})
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Select asset for regime analysis"
                value={regimeTicker}
                onChange={(e) => setRegimeTicker(e.target.value)}
                className="rounded-lg border border-white/[0.12] bg-[#09090B] px-2.5 py-1.5 text-[13px] text-[#EDEDEF]"
              >
                {(sentiment.regime_stats?.tickers ?? ["SPY"]).map((tk) => (
                  <option key={tk} value={tk}>
                    {tk}
                  </option>
                ))}
              </select>
              <div className="inline-flex rounded-lg border border-white/[0.12] bg-[#09090B] p-0.5 text-[13px]">
                <button
                  type="button"
                  onClick={() => setRegimeMode("lagged_1d")}
                  className={`rounded-md px-2.5 py-1 transition-colors duration-150 ${
                    regimeMode === "lagged_1d" ? "bg-white/[0.08] text-[#EDEDEF]" : "text-[#8B8D98]"
                  }`}
                >
                  {t.nextDayBtn}
                </button>
                <button
                  type="button"
                  onClick={() => setRegimeMode("same_day")}
                  className={`rounded-md px-2.5 py-1 transition-colors duration-150 ${
                    regimeMode === "same_day" ? "bg-white/[0.08] text-[#EDEDEF]" : "text-[#8B8D98]"
                  }`}
                >
                  {t.sameDayBtn}
                </button>
              </div>
            </div>
          </div>

          <EChartBox option={regimeChartOption} height={330} />

          <p className="mt-2 text-[13px] text-[#8B8D98]">
            {regimeMode === "lagged_1d" ? t.regimeNextHint : t.regimeSameHint}
          </p>
        </div>
      </section>

      {/* Row 3: Daily Anomaly & Technical Scanner */}
      <section className="rounded-lg border border-white/[0.08] bg-[#101013] p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-[#EDEDEF]">
              {t.scannerTitle} ({scannerData.as_of})
            </h2>
            <p className="text-[13px] text-[#8B8D98]">{t.scannerSub}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter asset category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="rounded-lg border border-white/[0.12] bg-[#09090B] px-3 py-1.5 text-[13px] text-[#EDEDEF]"
            >
              <option value="all">
                {t.allCat} ({scannerData.scanner.length})
              </option>
              <option value="benchmark">{t.catBench}</option>
              <option value="sector">{t.catSector}</option>
              <option value="cross_asset">{t.catCross}</option>
              <option value="equity">{t.catEquity}</option>
            </select>
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder={t.searchPlaceholder}
              className="rounded-lg border border-white/[0.12] bg-[#09090B] px-3 py-1.5 text-[13px] text-[#EDEDEF] placeholder-[#8B8D98]"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-[13px]">
            <thead>
              <tr className="border-b border-white/[0.08] text-[#8B8D98]">
                {[
                  { key: "ticker", label: t.colAsset },
                  { key: "last_close", label: t.colClose },
                  { key: "chg_1d_pct", label: t.col1d },
                  { key: "chg_5d_pct", label: t.col5d },
                  { key: "chg_20d_pct", label: t.col20d },
                  { key: "rsi_14", label: t.colRsi },
                  { key: "vol_zscore_20d", label: t.colVolZ },
                  { key: "dist_52w_high_pct", label: t.col52w },
                ].map((col) => (
                  <th key={col.key} className="whitespace-nowrap px-3 py-2.5 font-medium">
                    <button
                      type="button"
                      onClick={() => handleSort(col.key as SortField)}
                      className="inline-flex items-center gap-1 hover:text-[#EDEDEF]"
                    >
                      {col.label}
                      {sortField === col.key ? (sortAsc ? " ↑" : " ↓") : ""}
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.07]">
              {filteredScanner.map((row) => {
                const rsiAlert =
                  row.rsi_14 !== null && (row.rsi_14 >= 70 || row.rsi_14 <= 30);
                const volAlert =
                  row.vol_zscore_20d !== null && Math.abs(row.vol_zscore_20d) >= 2;
                return (
                  <tr key={row.ticker} className="hover:bg-white/[0.04]">
                    <td className="px-3 py-2.5">
                      <div className="font-semibold text-[#EDEDEF]">{row.ticker}</div>
                      <div className="max-w-[200px] truncate text-[13px] text-[#8B8D98]">{row.name}</div>
                    </td>
                    <td className="tabular-nums px-3 py-2.5 text-[#EDEDEF]">
                      {row.last_close !== null ? row.last_close.toFixed(2) : "—"}
                    </td>
                    <td
                      className={`tabular-nums px-3 py-2.5 font-medium ${
                        (row.chg_1d_pct ?? 0) >= 0 ? "text-[#34D399]" : "text-[#F87171]"
                      }`}
                    >
                      {fmtPct(row.chg_1d_pct)}
                    </td>
                    <td
                      className={`tabular-nums px-3 py-2.5 ${
                        (row.chg_5d_pct ?? 0) >= 0 ? "text-[#34D399]" : "text-[#F87171]"
                      }`}
                    >
                      {fmtPct(row.chg_5d_pct)}
                    </td>
                    <td
                      className={`tabular-nums px-3 py-2.5 ${
                        (row.chg_20d_pct ?? 0) >= 0 ? "text-[#34D399]" : "text-[#F87171]"
                      }`}
                    >
                      {fmtPct(row.chg_20d_pct)}
                    </td>
                    <td
                      className={`tabular-nums px-3 py-2.5 ${
                        rsiAlert ? "font-semibold text-[#E5A84B]" : "text-[#EDEDEF]"
                      }`}
                    >
                      {row.rsi_14 !== null ? row.rsi_14.toFixed(1) : "—"}
                    </td>
                    <td
                      className={`tabular-nums px-3 py-2.5 ${
                        volAlert ? "font-semibold text-[#EDEDEF]" : "text-[#8B8D98]"
                      }`}
                    >
                      {row.vol_zscore_20d !== null
                        ? `${row.vol_zscore_20d > 0 ? "+" : ""}${row.vol_zscore_20d.toFixed(2)}σ`
                        : "—"}
                    </td>
                    <td className="tabular-nums px-3 py-2.5 text-[#8B8D98]">
                      {fmtPct(row.dist_52w_high_pct, false)}
                    </td>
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
