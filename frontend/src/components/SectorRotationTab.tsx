"use client";

import { useEffect, useMemo, useState } from "react";
import type { EChartsOption } from "echarts";
import { Pause, Play } from "lucide-react";
import EChartBox from "./EChartBox";
import {
  QUADRANT_LABELS,
  SECTOR_SHORT_NAMES,
  TEXT,
  type Locale,
} from "@/lib/i18n";
import type { ScannerAndCorrPayload, SectorsRrgPayload } from "@/lib/types";

interface SectorRotationTabProps {
  sectorsData: SectorsRrgPayload;
  scannerAndCorr: ScannerAndCorrPayload;
  locale: Locale;
}

const SECTOR_COLORS: Record<string, string> = {
  XLK: "#6B9BF2",
  XLF: "#60A5FA",
  XLE: "#E5A84B",
  XLV: "#34D399",
  XLI: "#A78BFA",
  XLP: "#2DD4BF",
  XLY: "#F472B6",
  XLU: "#FBBF24",
  XLB: "#FB923C",
  XLRE: "#C084FC",
  XLC: "#22D3EE",
};

const QUADRANT_BADGE: Record<string, string> = {
  Leading: "text-[#34D399]",
  Weakening: "text-[#E5A84B]",
  Lagging: "text-[#F87171]",
  Improving: "text-[#EDEDEF]",
};

export default function SectorRotationTab({
  sectorsData,
  scannerAndCorr,
  locale,
}: SectorRotationTabProps) {
  const maxSteps = sectorsData.sectors[0]?.trail.length ?? 26;
  const [tailWeeks, setTailWeeks] = useState<number>(12);
  const [endStep, setEndStep] = useState<number>(Math.max(1, maxSteps));
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [selectedSector, setSelectedSector] = useState<string>(
    sectorsData.sectors[0]?.ticker ?? "XLK"
  );
  const [corrWindow, setCorrWindow] = useState<"recent_60d" | "full_20y" | "high_vix_20y">(
    "recent_60d"
  );

  const t = TEXT[locale].sectors;

  useEffect(() => {
    if (!isPlaying) return;
    const timer = window.setInterval(() => {
      setEndStep((prev) => (prev >= maxSteps ? Math.min(4, maxSteps) : prev + 1));
    }, 360);
    return () => window.clearInterval(timer);
  }, [isPlaying, maxSteps]);

  const currentAsOfWeek =
    sectorsData.sectors[0]?.trail[Math.min(endStep - 1, maxSteps - 1)]?.date ?? sectorsData.as_of;

  const rrgOption: EChartsOption = useMemo(() => {
    const startIdx = Math.max(0, endStep - tailWeeks);
    let minX = 97;
    let maxX = 103;
    let minY = 97;
    let maxY = 103;

    const series: EChartsOption["series"] = [];

    for (const sec of sectorsData.sectors) {
      const slice = sec.trail.slice(startIdx, endStep);
      if (slice.length === 0) continue;

      const coords = slice.map((p) => {
        if (p.rs_ratio < minX) minX = p.rs_ratio;
        if (p.rs_ratio > maxX) maxX = p.rs_ratio;
        if (p.rs_momentum < minY) minY = p.rs_momentum;
        if (p.rs_momentum > maxY) maxY = p.rs_momentum;
        return [p.rs_ratio, p.rs_momentum, p.date];
      });

      const color = SECTOR_COLORS[sec.ticker] ?? "#6B9BF2";
      const isFocused = sec.ticker === selectedSector;
      const head = coords[coords.length - 1];

      series.push({
        name: `${sec.ticker} trail`,
        type: "line",
        data: coords.map((c) => [c[0], c[1]]),
        showSymbol: true,
        symbolSize: 4,
        smooth: 0.25,
        silent: false,
        lineStyle: {
          width: isFocused ? 2.6 : 1.2,
          color,
          opacity: isFocused ? 1 : 0.28,
        },
        itemStyle: {
          color,
          opacity: isFocused ? 1 : 0.35,
        },
        z: isFocused ? 6 : 2,
      });

      series.push({
        name: sec.ticker,
        type: "scatter",
        data: [head],
        symbolSize: isFocused ? 13 : 9,
        itemStyle: {
          color,
          borderColor: "#09090B",
          borderWidth: 1.5,
          opacity: isFocused ? 1 : 0.8,
        },
        labelLayout: { moveOverlap: "shiftY", hideOverlap: true },
        label: {
          show: true,
          position: "right",
          distance: 6,
          formatter: sec.ticker,
          color: isFocused ? "#EDEDEF" : "#A1A1AA",
          fontWeight: isFocused ? 600 : 400,
          fontSize: isFocused ? 12 : 11,
        },
        z: isFocused ? 10 : 5,
      });
    }

    const padX = Math.max(0.5, (maxX - minX) * 0.14);
    const padY = Math.max(0.5, (maxY - minY) * 0.14);
    const xMin = Math.floor(Math.min(98, minX - padX));
    const xMax = Math.ceil(Math.max(102, maxX + padX));
    const yMin = Math.floor(Math.min(98, minY - padY));
    const yMax = Math.ceil(Math.max(102, maxY + padY));

    if (Array.isArray(series) && series.length > 0) {
      const first = series[0] as Record<string, unknown>;
      first.markArea = {
        silent: true,
        data: [
          [
            { coord: [100, 100], itemStyle: { color: "rgba(52, 211, 153, 0.035)" } },
            { coord: [xMax, yMax] },
          ],
          [
            { coord: [100, yMin], itemStyle: { color: "rgba(229, 168, 75, 0.03)" } },
            { coord: [xMax, 100] },
          ],
          [
            { coord: [xMin, yMin], itemStyle: { color: "rgba(248, 113, 113, 0.03)" } },
            { coord: [100, 100] },
          ],
          [
            { coord: [xMin, 100], itemStyle: { color: "rgba(107, 155, 242, 0.035)" } },
            { coord: [100, yMax] },
          ],
        ],
      };
      first.markLine = {
        silent: true,
        symbol: "none",
        label: { show: false },
        lineStyle: { color: "rgba(255,255,255,0.22)", type: "dashed", width: 1 },
        data: [{ xAxis: 100 }, { yAxis: 100 }],
      };
    }

    return {
      backgroundColor: "transparent",
      tooltip: {
        trigger: "item",
        backgroundColor: "#141418",
        borderColor: "rgba(255,255,255,0.14)",
        textStyle: { color: "#EDEDEF", fontSize: 12 },
        formatter: (params: unknown) => {
          const p = params as { seriesName: string; value: [number, number, string?] };
          const ticker = p.seriesName.replace(" trail", "");
          const val = p.value;
          if (!Array.isArray(val)) return "";
          const sName = SECTOR_SHORT_NAMES[locale][ticker] ?? ticker;
          return `<strong>${ticker} · ${sName}</strong>${val[2] ? ` (${val[2]})` : ""}<br/>RS-Ratio: ${val[0].toFixed(
            2
          )}<br/>RS-Momentum: ${val[1].toFixed(2)}`;
        },
      },
      grid: { left: 58, right: 28, top: 32, bottom: 52 },
      xAxis: {
        type: "value",
        name: t.rsRatioAxis,
        nameLocation: "middle",
        nameGap: 30,
        nameTextStyle: { color: "#8B8D98", fontSize: 12 },
        min: xMin,
        max: xMax,
        splitNumber: 4,
        splitLine: { lineStyle: { color: "rgba(255,255,255,0.06)" } },
        axisLabel: { color: "#8B8D98", fontSize: 11, hideOverlap: true },
      },
      yAxis: {
        type: "value",
        name: t.rsMomAxis,
        nameLocation: "middle",
        nameGap: 40,
        nameTextStyle: { color: "#8B8D98", fontSize: 12 },
        min: yMin,
        max: yMax,
        splitNumber: 4,
        splitLine: { lineStyle: { color: "rgba(255,255,255,0.06)" } },
        axisLabel: { color: "#8B8D98", fontSize: 11, hideOverlap: true },
      },
      graphic: [
        { type: "text", right: 38, top: 40, style: { text: t.qLeading, fill: "#34D399", font: "600 11px sans-serif" } },
        { type: "text", right: 38, bottom: 62, style: { text: t.qWeakening, fill: "#E5A84B", font: "600 11px sans-serif" } },
        { type: "text", left: 68, bottom: 62, style: { text: t.qLagging, fill: "#F87171", font: "600 11px sans-serif" } },
        { type: "text", left: 68, top: 40, style: { text: t.qImproving, fill: "#6B9BF2", font: "600 11px sans-serif" } },
      ],
      series,
    };
  }, [sectorsData.sectors, endStep, tailWeeks, selectedSector, locale, t]);

  const focusedSectorObj = useMemo(
    () => sectorsData.sectors.find((s) => s.ticker === selectedSector) ?? sectorsData.sectors[0],
    [sectorsData.sectors, selectedSector]
  );

  const relCurveOption: EChartsOption = useMemo(() => {
    if (!focusedSectorObj) return {};
    return {
      backgroundColor: "transparent",
      tooltip: {
        trigger: "axis",
        backgroundColor: "#141418",
        borderColor: "rgba(255,255,255,0.14)",
        textStyle: { color: "#EDEDEF", fontSize: 12 },
      },
      grid: { left: 44, right: 16, top: 18, bottom: 28 },
      xAxis: {
        type: "category",
        data: focusedSectorObj.rel_60d_dates,
        axisLine: { lineStyle: { color: "rgba(255,255,255,0.06)" } },
        axisLabel: { color: "#8B8D98", fontSize: 11 },
      },
      yAxis: {
        type: "value",
        scale: true,
        splitLine: { lineStyle: { color: "rgba(255,255,255,0.06)" } },
        axisLabel: { color: "#8B8D98", fontSize: 11 },
      },
      series: [
        {
          name: `${focusedSectorObj.ticker} / SPY`,
          type: "line",
          data: focusedSectorObj.rel_60d_curve,
          showSymbol: false,
          lineStyle: { width: 2.2, color: SECTOR_COLORS[focusedSectorObj.ticker] ?? "#6B9BF2" },
          markLine: {
            silent: true,
            symbol: "none",
            lineStyle: { color: "#475569", type: "dashed" },
            data: [{ yAxis: 100, label: { position: "insideEndTop", formatter: "100", color: "#8B8D98", fontSize: 11 } }],
          },
        },
      ],
    };
  }, [focusedSectorObj]);

  const corrView = scannerAndCorr.correlations[corrWindow];
  const corrLabel =
    corrWindow === "recent_60d"
      ? t.corrLabel60d
      : corrWindow === "full_20y"
      ? t.corrLabel20y
      : t.corrLabelVix;

  const corrOption: EChartsOption = useMemo(() => {
    const tickers = scannerAndCorr.correlations.tickers;
    const points: [number, number, number][] = [];
    for (let i = 0; i < tickers.length; i++) {
      for (let j = 0; j < tickers.length; j++) {
        const val = corrView.matrix[i]?.[j] ?? 0;
        points.push([j, tickers.length - 1 - i, val]);
      }
    }
    return {
      backgroundColor: "transparent",
      tooltip: {
        position: "top",
        backgroundColor: "#141418",
        borderColor: "rgba(255,255,255,0.14)",
        textStyle: { color: "#EDEDEF", fontSize: 12 },
        formatter: (params: unknown) => {
          const p = params as { value: [number, number, number] };
          const xTicker = tickers[p.value[0]];
          const yTicker = tickers[tickers.length - 1 - p.value[1]];
          return `${yTicker} vs ${xTicker}: <strong>${p.value[2].toFixed(3)}</strong>`;
        },
      },
      grid: { left: 56, right: 20, top: 18, bottom: 38 },
      xAxis: {
        type: "category",
        data: tickers,
        axisLabel: { color: "#EDEDEF", fontSize: 12 },
        axisLine: { lineStyle: { color: "rgba(255,255,255,0.06)" } },
      },
      yAxis: {
        type: "category",
        data: [...tickers].reverse(),
        axisLabel: { color: "#EDEDEF", fontSize: 12 },
        axisLine: { lineStyle: { color: "rgba(255,255,255,0.06)" } },
      },
      visualMap: {
        show: false,
        min: -1,
        max: 1,
        inRange: {
          color: ["#9F3A3A", "#5C2626", "#1C1C22", "#1B4A3C", "#2A7A62"],
        },
      },
      series: [
        {
          type: "heatmap",
          data: points,
          label: {
            show: true,
            color: "#EDEDEF",
            fontSize: 12,
            formatter: (params: unknown) => {
              const p = params as { value: [number, number, number] };
              return p.value[2].toFixed(2);
            },
          },
          itemStyle: { borderColor: "#09090B", borderWidth: 2 },
        },
      ],
    };
  }, [corrView, scannerAndCorr.correlations.tickers]);

  return (
    <div className="space-y-6">
      {/* Row 1: Interactive RRG + Focused Sector Drill-down */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-lg border border-white/[0.08] bg-[#101013] p-5 lg:col-span-8">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-[#EDEDEF]">{t.rrgTitle}</h2>
              <p className="text-[13px] text-[#8B8D98]">
                {t.weekEnding}{" "}
                <span className="tabular-nums text-[#EDEDEF]">{currentAsOfWeek}</span> · {t.clickHint}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-lg border border-white/[0.12] bg-[#09090B] p-0.5 text-[13px]">
                {[4, 8, 12, 26].map((w) => (
                  <button
                    key={w}
                    type="button"
                    onClick={() => setTailWeeks(w)}
                    className={`rounded-md px-2.5 py-1 transition-colors duration-150 ${
                      tailWeeks === w ? "bg-white/[0.08] text-[#EDEDEF]" : "text-[#8B8D98]"
                    }`}
                  >
                    {w}W
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => {
                  if (!isPlaying && endStep >= maxSteps) {
                    setEndStep(Math.min(4, maxSteps));
                  }
                  setIsPlaying((prev) => !prev);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.12] bg-[#09090B] px-3 py-1.5 text-[13px] text-[#EDEDEF] hover:border-white/[0.26]"
              >
                {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                {isPlaying ? t.pause : t.replay}
              </button>
            </div>
          </div>

          <EChartBox
            option={rrgOption}
            height={420}
            onPointClick={(params: unknown) => {
              const p = params as { seriesName?: string };
              if (p.seriesName) {
                const tk = p.seriesName.replace(" trail", "");
                if (SECTOR_COLORS[tk]) setSelectedSector(tk);
              }
            }}
          />

          <div className="mt-3 flex items-center gap-3">
            <span className="shrink-0 whitespace-nowrap text-[13px] text-[#8B8D98]">{t.timeline}</span>
            <input
              aria-label="RRG timeline week slider"
              type="range"
              min={Math.min(4, maxSteps)}
              max={maxSteps}
              value={endStep}
              onChange={(e) => {
                setIsPlaying(false);
                setEndStep(Number(e.target.value));
              }}
              className="atlas-slider w-full"
            />
            <span className="tabular-nums shrink-0 whitespace-nowrap text-[13px] text-[#EDEDEF]">
              {t.weekPrefix} {endStep}/{maxSteps}
            </span>
          </div>
        </div>

        <div className="rounded-lg border border-white/[0.08] bg-[#101013] p-5 lg:col-span-4">
          {focusedSectorObj && (
            <>
              <div className="mb-3 flex items-baseline justify-between">
                <div>
                  <h2 className="text-base font-semibold text-[#EDEDEF]">
                    {focusedSectorObj.ticker} {t.relStrengthTitle}
                  </h2>
                  <p className="text-[13px] text-[#8B8D98]">
                    {SECTOR_SHORT_NAMES[locale][focusedSectorObj.ticker] ?? focusedSectorObj.name}
                  </p>
                </div>
                <span className={`text-sm font-semibold ${QUADRANT_BADGE[focusedSectorObj.quadrant] ?? ""}`}>
                  {QUADRANT_LABELS[locale][focusedSectorObj.quadrant] ?? focusedSectorObj.quadrant}
                </span>
              </div>

              <div className="mb-4 grid grid-cols-3 divide-x divide-white/[0.07] border-y border-white/[0.08] py-2.5 text-center">
                {[
                  { label: t.vsSpy1m, val: focusedSectorObj.rel_1m_pct },
                  { label: t.vsSpy3m, val: focusedSectorObj.rel_3m_pct },
                  { label: t.vsSpyYtd, val: focusedSectorObj.rel_ytd_pct },
                ].map((m) => (
                  <div key={m.label}>
                    <div className="text-[13px] text-[#8B8D98]">{m.label}</div>
                    <div
                      className={`tabular-nums mt-0.5 text-sm font-semibold ${
                        (m.val ?? 0) >= 0 ? "text-[#34D399]" : "text-[#F87171]"
                      }`}
                    >
                      {m.val !== null ? `${m.val > 0 ? "+" : ""}${m.val.toFixed(2)}%` : "—"}
                    </div>
                  </div>
                ))}
              </div>

              <EChartBox option={relCurveOption} height={220} />

              <div className="mt-4 divide-y divide-white/[0.07] border-t border-white/[0.08] text-[13px]">
                <div className="flex justify-between py-2 text-[#8B8D98]">
                  <span>{t.latestRatio}</span>
                  <span className="tabular-nums font-medium text-[#EDEDEF]">
                    {focusedSectorObj.rs_ratio.toFixed(2)}
                  </span>
                </div>
                <div className="flex justify-between py-2 text-[#8B8D98]">
                  <span>{t.latestMom}</span>
                  <span className="tabular-nums font-medium text-[#EDEDEF]">
                    {focusedSectorObj.rs_momentum.toFixed(2)}
                  </span>
                </div>
              </div>
            </>
          )}
        </div>
      </section>

      {/* Row 2: 11-Sector Table + Cross-Asset Correlation Matrix */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-lg border border-white/[0.08] bg-[#101013] p-5 lg:col-span-6">
          <h2 className="mb-3 text-base font-semibold text-[#EDEDEF]">{t.summaryTitle}</h2>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-[13px]">
              <thead>
                <tr className="border-b border-white/[0.08] text-[#8B8D98]">
                  <th className="py-2 pr-3 font-medium">{t.colSector}</th>
                  <th className="px-2 py-2 font-medium">{t.colQuad}</th>
                  <th className="px-2 py-2 font-medium">RS-Ratio</th>
                  <th className="px-2 py-2 font-medium">RS-Mom</th>
                  <th className="pl-2 py-2 font-medium">{t.colAlpha3m}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.07]">
                {sectorsData.sectors.map((sec) => (
                  <tr
                    key={sec.ticker}
                    onClick={() => setSelectedSector(sec.ticker)}
                    className={`cursor-pointer transition-colors duration-150 hover:bg-white/[0.04] ${
                      sec.ticker === selectedSector ? "bg-white/[0.08]" : ""
                    }`}
                  >
                    <td className="py-2.5 pr-3">
                      <span className="font-semibold text-[#EDEDEF]">{sec.ticker}</span>{" "}
                      <span className="text-[#8B8D98]">
                        {SECTOR_SHORT_NAMES[locale][sec.ticker] ?? sec.name.replace(/ Select( Sector)? SPDR$/, "")}
                      </span>
                    </td>
                    <td className={`px-2 py-2.5 font-medium ${QUADRANT_BADGE[sec.quadrant] ?? ""}`}>
                      {QUADRANT_LABELS[locale][sec.quadrant] ?? sec.quadrant}
                    </td>
                    <td className="tabular-nums px-2 py-2.5 text-[#EDEDEF]">{sec.rs_ratio.toFixed(2)}</td>
                    <td className="tabular-nums px-2 py-2.5 text-[#EDEDEF]">{sec.rs_momentum.toFixed(2)}</td>
                    <td
                      className={`tabular-nums pl-2 py-2.5 font-medium ${
                        (sec.rel_3m_pct ?? 0) >= 0 ? "text-[#34D399]" : "text-[#F87171]"
                      }`}
                    >
                      {sec.rel_3m_pct !== null
                        ? `${sec.rel_3m_pct > 0 ? "+" : ""}${sec.rel_3m_pct.toFixed(2)}%`
                        : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-lg border border-white/[0.08] bg-[#101013] p-5 lg:col-span-6">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-[#EDEDEF]">{t.corrTitle}</h2>
              <p className="text-[13px] text-[#8B8D98]">
                {corrLabel} · {corrView.sample_days.toLocaleString()} {t.corrSubSuffix}
              </p>
            </div>
            <div className="inline-flex rounded-lg border border-white/[0.12] bg-[#09090B] p-0.5 text-[13px]">
              {[
                { key: "recent_60d", label: t.corr60d },
                { key: "full_20y", label: t.corr20y },
                { key: "high_vix_20y", label: t.corrVix },
              ].map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setCorrWindow(opt.key as typeof corrWindow)}
                  className={`rounded-md px-2.5 py-1 transition-colors duration-150 ${
                    corrWindow === opt.key ? "bg-white/[0.08] text-[#EDEDEF]" : "text-[#8B8D98]"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <EChartBox option={corrOption} height={350} />
        </div>
      </section>
    </div>
  );
}
