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
  if (score < 25) return "#EF4444";
  if (score < 45) return "#F97316";
  if (score <= 55) return "#EAB308";
  if (score <= 75) return "#22C55E";
  return "#10B981";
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
              width: 18,
              color: [
                [0.25, "#EF4444"],
                [0.45, "#F97316"],
                [0.55, "#EAB308"],
                [0.75, "#22C55E"],
                [1, "#10B981"],
              ],
            },
          },
          pointer: {
            length: "62%",
            width: 5,
            itemStyle: { color: "#F3F4F6" },
          },
          axisTick: { show: false },
          splitLine: { length: 10, lineStyle: { color: "#0B0F17", width: 2 } },
          axisLabel: {
            color: "#9CA3AF",
            fontSize: 11,
            distance: 22,
            formatter: (v: number) => {
              if (v === 0 || v === 25 || v === 50 || v === 75 || v === 100) return String(v);
              return "";
            },
          },
          title: {
            offsetCenter: [0, "34%"],
            color: "#9CA3AF",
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
        backgroundColor: "#111827",
        borderColor: "#334155",
        textStyle: { color: "#F3F4F6", fontSize: 12 },
      },
      grid: { left: 42, right: 16, top: 18, bottom: 28 },
      xAxis: {
        type: "category",
        data: dates,
        axisLine: { lineStyle: { color: "#1F2937" } },
        axisLabel: { color: "#9CA3AF", fontSize: 11 },
      },
      yAxis: {
        type: "value",
        min: 0,
        max: 100,
        splitLine: { lineStyle: { color: "#1F2937" } },
        axisLabel: { color: "#9CA3AF", fontSize: 11 },
      },
      series: [
        {
          name: t.gaugeTitle,
          type: "line",
          data: scores,
          showSymbol: false,
          lineStyle: { width: 2, color: "#38BDF8" },
          areaStyle: {
            color: {
              type: "linear",
              x: 0,
              y: 0,
              x2: 0,
              y2: 1,
              colorStops: [
                { offset: 0, color: "rgba(56, 189, 248, 0.28)" },
                { offset: 1, color: "rgba(56, 189, 248, 0.02)" },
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
                lineStyle: { color: "#10B981" },
                label: { position: "insideEndTop", formatter: t.greedMark, color: "#10B981", fontSize: 11 },
              },
              {
                yAxis: 25,
                lineStyle: { color: "#EF4444" },
                label: { position: "insideEndBottom", formatter: t.fearMark, color: "#EF4444", fontSize: 11 },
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
        backgroundColor: "#111827",
        borderColor: "#334155",
        textStyle: { color: "#F3F4F6", fontSize: 12 },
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
        axisLine: { lineStyle: { color: "#1F2937" } },
        axisLabel: { color: "#9CA3AF", fontSize: 11, interval: 0 },
      },
      yAxis: {
        type: "value",
        name: t.annRetAxis,
        nameTextStyle: { color: "#9CA3AF", fontSize: 11 },
        splitLine: { lineStyle: { color: "#1F2937" } },
        axisLabel: { color: "#9CA3AF", fontSize: 11, formatter: "{value}%" },
      },
      series: [
        {
          type: "bar",
          barWidth: "46%",
          data: values.map((v) => ({
            value: v,
            itemStyle: { color: v >= 0 ? "#10B981" : "#EF4444", borderRadius: [4, 4, 0, 0] },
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
        <div className="rounded-xl border border-[#1F2937] bg-[#111827] p-5 lg:col-span-5">
          <div className="flex items-baseline justify-between">
            <h2 className="text-base font-semibold text-[#F3F4F6]">{t.gaugeTitle}</h2>
            <span className="text-[13px] text-[#9CA3AF]">{t.gaugeScale}</span>
          </div>

          <EChartBox option={gaugeOption} height={220} />

          <div className="mt-2 grid grid-cols-4 divide-x divide-[#1F2937] border-t border-[#1F2937] pt-4 text-center">
            {[
              { label: t.prevClose, val: cur.previous_close },
              { label: t.weekAgo, val: cur.previous_1_week },
              { label: t.monthAgo, val: cur.previous_1_month },
              { label: t.yearAgo, val: cur.previous_1_year },
            ].map((item) => (
              <div key={item.label} className="px-2">
                <div className="text-[13px] text-[#9CA3AF]">{item.label}</div>
                <div className="tabular-nums mt-1 text-base font-semibold text-[#F3F4F6]">
                  {item.val !== null ? item.val.toFixed(1) : "—"}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-[#1F2937] bg-[#111827] p-5 lg:col-span-7">
          <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-base font-semibold text-[#F3F4F6]">
              {t.trajTitle} ({sentiment.history.length} {t.trajDays})
            </h2>
            <span className="text-[13px] text-[#9CA3AF]">{t.trajNote}</span>
          </div>
          <EChartBox option={historyOption} height={288} />
        </div>
      </section>

      {/* Row 2: 7 Underlying Indicators + Conditional Regime Stats */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-[#1F2937] bg-[#111827] p-5 lg:col-span-6">
          <div className="mb-4 flex items-baseline justify-between">
            <h2 className="text-base font-semibold text-[#F3F4F6]">{t.driversTitle}</h2>
            <span className="text-[13px] text-[#9CA3AF]">{t.driversSub}</span>
          </div>
          <div className="divide-y divide-[#1F2937]">
            {sentiment.indicators.map((ind) => {
              const sc = ind.score ?? 50;
              const barColor = scoreColor(sc);
              const loc = INDICATOR_I18N[locale][ind.key];
              return (
                <div key={ind.key} className="py-3 first:pt-0 last:pb-0">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <div className="text-sm font-medium text-[#F3F4F6]">{loc?.name ?? ind.name}</div>
                      <div className="text-[13px] text-[#9CA3AF]">{loc?.desc ?? ind.description}</div>
                    </div>
                    <div className="text-right">
                      <div className="tabular-nums text-sm font-semibold" style={{ color: barColor }}>
                        {ind.score !== null ? ind.score.toFixed(1) : "—"}
                      </div>
                      <div className="text-[13px] text-[#9CA3AF]">{translateRating(ind.rating, locale)}</div>
                    </div>
                  </div>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#1F2937]">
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

        <div className="rounded-xl border border-[#1F2937] bg-[#111827] p-5 lg:col-span-6">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-[#F3F4F6]">{t.regimeTitle}</h2>
              <p className="text-[13px] text-[#9CA3AF]">
                {t.regimeWindow}: {sentiment.regime_stats?.window_start} – {sentiment.regime_stats?.window_end} (n=
                {sentiment.regime_stats?.sample_days ?? 0})
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Select asset for regime analysis"
                value={regimeTicker}
                onChange={(e) => setRegimeTicker(e.target.value)}
                className="rounded-lg border border-[#334155] bg-[#0B0F17] px-2.5 py-1.5 text-[13px] text-[#F3F4F6]"
              >
                {(sentiment.regime_stats?.tickers ?? ["SPY"]).map((tk) => (
                  <option key={tk} value={tk}>
                    {tk}
                  </option>
                ))}
              </select>
              <div className="inline-flex rounded-lg border border-[#334155] bg-[#0B0F17] p-0.5 text-[13px]">
                <button
                  type="button"
                  onClick={() => setRegimeMode("lagged_1d")}
                  className={`rounded-md px-2.5 py-1 transition-colors duration-150 ${
                    regimeMode === "lagged_1d" ? "bg-[#172031] text-[#38BDF8]" : "text-[#9CA3AF]"
                  }`}
                >
                  {t.nextDayBtn}
                </button>
                <button
                  type="button"
                  onClick={() => setRegimeMode("same_day")}
                  className={`rounded-md px-2.5 py-1 transition-colors duration-150 ${
                    regimeMode === "same_day" ? "bg-[#172031] text-[#38BDF8]" : "text-[#9CA3AF]"
                  }`}
                >
                  {t.sameDayBtn}
                </button>
              </div>
            </div>
          </div>

          <EChartBox option={regimeChartOption} height={330} />

          <p className="mt-2 text-[13px] text-[#9CA3AF]">
            {regimeMode === "lagged_1d" ? t.regimeNextHint : t.regimeSameHint}
          </p>
        </div>
      </section>

      {/* Row 3: Daily Anomaly & Technical Scanner */}
      <section className="rounded-xl border border-[#1F2937] bg-[#111827] p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-[#F3F4F6]">
              {t.scannerTitle} ({scannerData.as_of})
            </h2>
            <p className="text-[13px] text-[#9CA3AF]">{t.scannerSub}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter asset category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="rounded-lg border border-[#334155] bg-[#0B0F17] px-3 py-1.5 text-[13px] text-[#F3F4F6]"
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
              className="rounded-lg border border-[#334155] bg-[#0B0F17] px-3 py-1.5 text-[13px] text-[#F3F4F6] placeholder-[#9CA3AF]"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-[13px]">
            <thead>
              <tr className="border-b border-[#1F2937] text-[#9CA3AF]">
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
                      className="inline-flex items-center gap-1 hover:text-[#F3F4F6]"
                    >
                      {col.label}
                      {sortField === col.key ? (sortAsc ? " ↑" : " ↓") : ""}
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1F2937]">
              {filteredScanner.map((row) => {
                const rsiAlert =
                  row.rsi_14 !== null && (row.rsi_14 >= 70 || row.rsi_14 <= 30);
                const volAlert =
                  row.vol_zscore_20d !== null && Math.abs(row.vol_zscore_20d) >= 2;
                return (
                  <tr key={row.ticker} className="hover:bg-[#172031]/70">
                    <td className="px-3 py-2.5">
                      <div className="font-semibold text-[#F3F4F6]">{row.ticker}</div>
                      <div className="max-w-[200px] truncate text-[13px] text-[#9CA3AF]">{row.name}</div>
                    </td>
                    <td className="tabular-nums px-3 py-2.5 text-[#F3F4F6]">
                      {row.last_close !== null ? row.last_close.toFixed(2) : "—"}
                    </td>
                    <td
                      className={`tabular-nums px-3 py-2.5 font-medium ${
                        (row.chg_1d_pct ?? 0) >= 0 ? "text-[#10B981]" : "text-[#EF4444]"
                      }`}
                    >
                      {fmtPct(row.chg_1d_pct)}
                    </td>
                    <td
                      className={`tabular-nums px-3 py-2.5 ${
                        (row.chg_5d_pct ?? 0) >= 0 ? "text-[#10B981]" : "text-[#EF4444]"
                      }`}
                    >
                      {fmtPct(row.chg_5d_pct)}
                    </td>
                    <td
                      className={`tabular-nums px-3 py-2.5 ${
                        (row.chg_20d_pct ?? 0) >= 0 ? "text-[#10B981]" : "text-[#EF4444]"
                      }`}
                    >
                      {fmtPct(row.chg_20d_pct)}
                    </td>
                    <td
                      className={`tabular-nums px-3 py-2.5 ${
                        rsiAlert ? "font-semibold text-[#F59E0B]" : "text-[#F3F4F6]"
                      }`}
                    >
                      {row.rsi_14 !== null ? row.rsi_14.toFixed(1) : "—"}
                    </td>
                    <td
                      className={`tabular-nums px-3 py-2.5 ${
                        volAlert ? "font-semibold text-[#38BDF8]" : "text-[#9CA3AF]"
                      }`}
                    >
                      {row.vol_zscore_20d !== null
                        ? `${row.vol_zscore_20d > 0 ? "+" : ""}${row.vol_zscore_20d.toFixed(2)}σ`
                        : "—"}
                    </td>
                    <td className="tabular-nums px-3 py-2.5 text-[#9CA3AF]">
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
