"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { EChartsOption } from "echarts";
import { Pause, Play, Plus, SkipForward } from "lucide-react";
import EChartBox from "./EChartBox";
import CorrelationSection from "./sectors/CorrelationSection";
import QuadrantBreadthBar from "./sectors/QuadrantBreadthBar";
import SectorSummaryTable from "./sectors/SectorSummaryTable";
import {
  QUADRANT_ORDER,
  SECTOR_ORDER,
  clampTrailDate,
  computeEvenAxisBounds,
  computeRrgLabelOffsets,
  computeStepSnapshot,
  csvEscapeText,
  formatSignedPct,
  getLongestTrailDate,
  getQuadrantColor,
  getSectorColor,
  sliceAndRebaseCurve,
  type QuadrantKey,
  type RelWindow,
  type SectorStepSnapshot,
  type SortKey,
} from "./sectors/sectorUtils";
import {
  A11Y_LABELS,
  QUADRANT_LABELS,
  SECTOR_SHORT_NAMES,
  TEXT,
  type Locale,
} from "@/lib/i18n";
import { SECTORS_EXTRA } from "@/lib/i18nSectors";
import {
  CHART_FONT_FAMILY,
  createBaseChartConfig,
  formatTooltipCard,
  getChartPalette,
  type ThemeMode,
} from "@/lib/theme";
import type {
  MetaPayload,
  ScannerAndCorrPayload,
  SectorRrgItem,
  SectorsRrgPayload,
} from "@/lib/types";

interface SectorRotationTabProps {
  sectorsData: SectorsRrgPayload;
  scannerAndCorr: ScannerAndCorrPayload;
  meta?: MetaPayload;
  locale: Locale;
  theme?: ThemeMode;
  onAddToPortfolio?: (ticker: string) => void;
  onAddTickersBatch?: (tickers: string[]) => void;
}

export default function SectorRotationTab({
  sectorsData,
  scannerAndCorr,
  meta,
  locale,
  theme = "dark",
  onAddToPortfolio,
  onAddTickersBatch,
}: SectorRotationTabProps) {
  const maxSteps = Math.max(
    1,
    sectorsData.sectors.reduce((m, s) => Math.max(m, s.trail.length), 0)
  );
  const canReplay = maxSteps > 1;
  const [tailWeeks, setTailWeeks] = useState<number>(12);
  const [endStep, setEndStep] = useState<number>(maxSteps);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState<boolean>(false);
  const [selectedSector, setSelectedSector] = useState<string>(
    sectorsData.sectors[0]?.ticker ?? "XLK"
  );
  const [activeQuadrant, setActiveQuadrant] = useState<QuadrantKey | null>(null);
  const [compareSector, setCompareSector] = useState<string>("");
  const [relWindow, setRelWindow] = useState<RelWindow>(60);
  const [sortKey, setSortKey] = useState<SortKey>("rs_ratio");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");

  const t = TEXT[locale].sectors;
  const tx = SECTORS_EXTRA[locale];
  const a11y = A11Y_LABELS[locale];
  const palette = useMemo(() => getChartPalette(theme), [theme]);

  useEffect(() => {
    setEndStep((prev) => (prev > maxSteps ? maxSteps : prev));
  }, [maxSteps]);

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setPrefersReducedMotion(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    if (!isPlaying || !canReplay) return;
    const intervalMs = prefersReducedMotion ? 1400 : 380;
    const timer = window.setInterval(() => {
      setEndStep((prev) => (prev >= maxSteps ? Math.min(4, maxSteps) : prev + 1));
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [isPlaying, canReplay, maxSteps, prefersReducedMotion]);

  const currentAsOfWeek = useMemo(
    () => getLongestTrailDate(sectorsData.sectors, endStep, sectorsData.as_of),
    [sectorsData.sectors, endStep, sectorsData.as_of]
  );
  const isLatestStep = endStep >= maxSteps;
  const hasPartialWeek = useMemo(
    () => isLatestStep && sectorsData.sectors.some((s) => s.is_partial_week === true),
    [isLatestStep, sectorsData.sectors]
  );

  const sectorSnapshots = useMemo(() => {
    const map: Record<string, SectorStepSnapshot> = {};
    for (const sec of sectorsData.sectors) {
      map[sec.ticker] = computeStepSnapshot(sec, endStep, maxSteps, isLatestStep);
    }
    return map;
  }, [sectorsData.sectors, endStep, maxSteps, isLatestStep]);

  const quadrantTickers = useMemo(() => {
    const groups: Record<QuadrantKey, string[]> = {
      Leading: [],
      Improving: [],
      Weakening: [],
      Lagging: [],
    };
    for (const sec of sectorsData.sectors) {
      const q = sectorSnapshots[sec.ticker]?.quadrant ?? "Leading";
      if (QUADRANT_ORDER.includes(q)) groups[q].push(sec.ticker);
    }
    return groups;
  }, [sectorsData.sectors, sectorSnapshots]);

  const sortedSectors = useMemo(() => {
    const list = [...sectorsData.sectors];
    list.sort((a, b) => {
      const av =
        sortKey === "rs_ratio"
          ? (sectorSnapshots[a.ticker]?.rsRatio ?? a.rs_ratio)
          : sortKey === "rs_momentum"
            ? (sectorSnapshots[a.ticker]?.rsMomentum ?? a.rs_momentum)
            : (a[sortKey] ?? -Infinity);
      const bv =
        sortKey === "rs_ratio"
          ? (sectorSnapshots[b.ticker]?.rsRatio ?? b.rs_ratio)
          : sortKey === "rs_momentum"
            ? (sectorSnapshots[b.ticker]?.rsMomentum ?? b.rs_momentum)
            : (b[sortKey] ?? -Infinity);
      return sortDir === "desc" ? bv - av : av - bv;
    });
    return list;
  }, [sectorsData.sectors, sectorSnapshots, sortKey, sortDir]);

  const handleSort = useCallback(
    (key: SortKey) => {
      if (sortKey === key) {
        setSortDir((prev) => (prev === "desc" ? "asc" : "desc"));
      } else {
        setSortKey(key);
        setSortDir("desc");
      }
    },
    [sortKey]
  );

  const handleExportCsv = useCallback(() => {
    const headers = [
      "Ticker", "Sector", "Quadrant", "Prev_Quadrant", "Weeks_In_Quadrant",
      "RS_Ratio", "RS_Momentum", "Rel_1M_Pct", "Rel_3M_Pct", "Rel_YTD_Pct",
    ];
    const rows = sortedSectors.map((sec: SectorRrgItem) => {
      const snap = sectorSnapshots[sec.ticker];
      const sectorName = SECTOR_SHORT_NAMES[locale][sec.ticker] ?? sec.name;
      return [
        csvEscapeText(sec.ticker),
        csvEscapeText(sectorName),
        csvEscapeText(snap?.quadrant ?? sec.quadrant),
        csvEscapeText(snap?.prevQuad ?? sec.quadrant),
        String(snap?.weeksInQuadrant ?? 1),
        (snap?.rsRatio ?? sec.rs_ratio).toFixed(3),
        (snap?.rsMomentum ?? sec.rs_momentum).toFixed(3),
        sec.rel_1m_pct !== null ? sec.rel_1m_pct.toFixed(2) : "",
        sec.rel_3m_pct !== null ? sec.rel_3m_pct.toFixed(2) : "",
        sec.rel_ytd_pct !== null ? sec.rel_ytd_pct.toFixed(2) : "",
      ].join(",");
    });
    const csv = `\uFEFF${headers.join(",")}\n${rows.join("\n")}\n`;
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `beta-atlas-sectors-${currentAsOfWeek}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, [currentAsOfWeek, locale, sectorSnapshots, sortedSectors]);

  const rrgOption: EChartsOption = useMemo(() => {
    const baseCfg = createBaseChartConfig(theme, { trigger: "item" });
    const stepsFromEnd = Math.max(0, maxSteps - endStep);
    let minX = 98.5;
    let maxX = 101.5;
    let minY = 98.5;
    let maxY = 101.5;

    const prepared: {
      sec: SectorRrgItem;
      coords: [number, number, string][];
      head: [number, number, string];
    }[] = [];

    for (const sec of sectorsData.sectors) {
      const sliceEnd = Math.max(1, sec.trail.length - stepsFromEnd);
      const sliceStart = Math.max(0, sliceEnd - tailWeeks);
      const slice = sec.trail.slice(sliceStart, sliceEnd);
      if (slice.length === 0) continue;
      const coords: [number, number, string][] = slice.map((p) => {
        if (p.rs_ratio < minX) minX = p.rs_ratio;
        if (p.rs_ratio > maxX) maxX = p.rs_ratio;
        if (p.rs_momentum < minY) minY = p.rs_momentum;
        if (p.rs_momentum > maxY) maxY = p.rs_momentum;
        return [p.rs_ratio, p.rs_momentum, clampTrailDate(p.date, sectorsData.as_of)];
      });
      prepared.push({ sec, coords, head: coords[coords.length - 1] });
    }

    const xBounds = computeEvenAxisBounds(minX, maxX);
    const yBounds = computeEvenAxisBounds(minY, maxY);
    const { min: xMin, max: xMax, interval: xInterval } = xBounds;
    const { min: yMin, max: yMax, interval: yInterval } = yBounds;

    const labelOffsets = computeRrgLabelOffsets(
      prepared.map((item) => ({ ticker: item.sec.ticker, x: item.head[0], y: item.head[1] })),
      xMin, xMax, yMin, yMax
    );
    const labelBg = theme === "light" ? "rgba(255,255,255,0.92)" : "rgba(16,16,20,0.88)";
    const series: EChartsOption["series"] = [];

    for (const { sec, coords, head } of prepared) {
      const color = getSectorColor(sec.ticker, palette);
      const snap = sectorSnapshots[sec.ticker];
      const matchesQuad = !activeQuadrant || snap?.quadrant === activeQuadrant;
      const isFocused = sec.ticker === selectedSector;
      const isHighlighted = isFocused || (activeQuadrant !== null && matchesQuad);
      const [dx, dy] = labelOffsets[sec.ticker] ?? [16, -12];

      series.push({
        name: `${sec.ticker} trail`,
        type: "line",
        data: coords,
        showSymbol: true,
        symbolSize: isFocused ? 5 : isHighlighted ? 4 : 3,
        smooth: 0.25,
        lineStyle: {
          width: isFocused ? 2.8 : isHighlighted ? 1.8 : 1.05,
          color,
          opacity: isFocused ? 0.95 : isHighlighted ? 0.65 : activeQuadrant ? 0.1 : 0.22,
        },
        itemStyle: {
          color,
          opacity: isFocused ? 0.95 : isHighlighted ? 0.72 : activeQuadrant ? 0.12 : 0.26,
        },
        z: isFocused ? 8 : isHighlighted ? 5 : 2,
      });

      series.push({
        name: sec.ticker,
        type: "scatter",
        data: [head],
        symbolSize: isFocused ? 15 : isHighlighted ? 11 : 8,
        itemStyle: {
          color,
          borderColor: palette.surface,
          borderWidth: isFocused ? 2.5 : 1.5,
          opacity: isFocused ? 1 : isHighlighted ? 0.92 : activeQuadrant ? 0.22 : 0.75,
        },
        labelLine: {
          show: matchesQuad || isFocused,
          lineStyle: { color, width: isFocused ? 1.2 : 0.9, opacity: isFocused ? 0.85 : 0.4 },
        },
        labelLayout: { dx, dy, hideOverlap: false },
        label: {
          show: matchesQuad || isFocused,
          position: "inside",
          formatter: sec.ticker,
          fontFamily: CHART_FONT_FAMILY,
          color: isFocused ? palette.text : palette.textSecondary,
          backgroundColor: labelBg,
          borderColor: isFocused ? color : "transparent",
          borderWidth: isFocused ? 1 : 0,
          borderRadius: 3,
          padding: [1.5, 4],
          fontWeight: isFocused ? 700 : 500,
          fontSize: isFocused ? 12 : 11,
        },
        z: isFocused ? 12 : isHighlighted ? 7 : 4,
      });
    }

    const qAlpha = theme === "light" ? 0.055 : 0.038;
    if (Array.isArray(series) && series.length > 0) {
      const first = series[0] as Record<string, unknown>;
      first.markArea = {
        silent: true,
        data: [
          [{ coord: [100, 100], itemStyle: { color: `rgba(16, 185, 129, ${qAlpha})` } }, { coord: [xMax, yMax] }],
          [{ coord: [100, yMin], itemStyle: { color: `rgba(217, 119, 6, ${qAlpha})` } }, { coord: [xMax, 100] }],
          [{ coord: [xMin, yMin], itemStyle: { color: `rgba(220, 38, 38, ${qAlpha})` } }, { coord: [100, 100] }],
          [{ coord: [xMin, 100], itemStyle: { color: `rgba(37, 99, 235, ${qAlpha})` } }, { coord: [100, yMax] }],
        ],
      };
      first.markLine = {
        silent: true,
        symbol: "none",
        label: { show: false },
        lineStyle: { color: palette.borderStrong, type: "dashed", width: 1 },
        data: [{ xAxis: 100 }, { yAxis: 100 }],
      };
    }

    return {
      ...baseCfg,
      legend: undefined,
      tooltip: {
        ...baseCfg.tooltip,
        formatter: (params: unknown) => {
          const p = params as { seriesName: string; value: [number, number, string?] };
          const ticker = p.seriesName.replace(" trail", "");
          const val = p.value;
          if (!Array.isArray(val)) return "";
          const sName = SECTOR_SHORT_NAMES[locale][ticker] ?? ticker;
          const dt = val[2] ? clampTrailDate(val[2], sectorsData.as_of) : undefined;
          const snap = sectorSnapshots[ticker];
          const color = getSectorColor(ticker, palette);
          const rows = [
            { label: "RS-Ratio", value: val[0].toFixed(2), color, bold: true },
            { label: "RS-Momentum", value: val[1].toFixed(2), bold: true },
          ];
          if (snap) {
            rows.push({
              label: tx.weeksInQuadLabel,
              value: `${snap.weeksInQuadrant} ${tx.weeksUnit}`,
              bold: false,
            });
          }
          return formatTooltipCard(`${ticker} · ${sName}`, rows, theme, dt);
        },
      },
      grid: { left: 56, right: 24, top: 30, bottom: 48 },
      xAxis: {
        type: "value",
        name: t.rsRatioAxis,
        nameLocation: "middle",
        nameGap: 28,
        nameTextStyle: { color: palette.textMuted, fontSize: 12, fontFamily: CHART_FONT_FAMILY },
        min: xMin,
        max: xMax,
        interval: xInterval,
        splitLine: { lineStyle: { color: palette.gridLine } },
        axisLine: { lineStyle: { color: palette.axisLine } },
        axisLabel: { color: palette.textMuted, fontSize: 11, fontFamily: CHART_FONT_FAMILY },
      },
      yAxis: {
        type: "value",
        name: t.rsMomAxis,
        nameLocation: "middle",
        nameGap: 38,
        nameTextStyle: { color: palette.textMuted, fontSize: 12, fontFamily: CHART_FONT_FAMILY },
        min: yMin,
        max: yMax,
        interval: yInterval,
        splitLine: { lineStyle: { color: palette.gridLine } },
        axisLine: { lineStyle: { color: palette.axisLine } },
        axisLabel: { color: palette.textMuted, fontSize: 11, fontFamily: CHART_FONT_FAMILY },
      },
      graphic: [
        { type: "text", right: 32, top: 36, style: { text: t.qLeading, fill: palette.quadrants.leading, font: `600 11px ${CHART_FONT_FAMILY}` } },
        { type: "text", right: 32, bottom: 58, style: { text: t.qWeakening, fill: palette.quadrants.weakening, font: `600 11px ${CHART_FONT_FAMILY}` } },
        { type: "text", left: 66, bottom: 58, style: { text: t.qLagging, fill: palette.quadrants.lagging, font: `600 11px ${CHART_FONT_FAMILY}` } },
        { type: "text", left: 66, top: 36, style: { text: t.qImproving, fill: palette.quadrants.improving, font: `600 11px ${CHART_FONT_FAMILY}` } },
      ],
      series,
    };
  }, [sectorsData.sectors, sectorsData.as_of, endStep, maxSteps, tailWeeks, selectedSector, activeQuadrant, sectorSnapshots, locale, t, tx, palette, theme]);

  const focusedSectorObj = useMemo(
    () => sectorsData.sectors.find((s) => s.ticker === selectedSector) ?? sectorsData.sectors[0],
    [sectorsData.sectors, selectedSector]
  );

  const compareSectorObj = useMemo(
    () =>
      compareSector && compareSector !== focusedSectorObj?.ticker
        ? sectorsData.sectors.find((s) => s.ticker === compareSector) ?? null
        : null,
    [sectorsData.sectors, compareSector, focusedSectorObj?.ticker]
  );

  const focusedRelData = useMemo(
    () =>
      focusedSectorObj
        ? sliceAndRebaseCurve(focusedSectorObj.rel_60d_dates, focusedSectorObj.rel_60d_curve, relWindow)
        : { dates: [], values: [], returnPct: null },
    [focusedSectorObj, relWindow]
  );

  const compareRelData = useMemo(
    () =>
      compareSectorObj
        ? sliceAndRebaseCurve(compareSectorObj.rel_60d_dates, compareSectorObj.rel_60d_curve, relWindow)
        : null,
    [compareSectorObj, relWindow]
  );

  const relCurveOption: EChartsOption = useMemo(() => {
    if (!focusedSectorObj) return {};
    const baseCfg = createBaseChartConfig(theme, { trigger: "axis", axisPointerType: "line" });
    const allVals = [100, ...focusedRelData.values, ...(compareRelData?.values ?? [])];
    const lo = Math.min(...allVals);
    const hi = Math.max(...allVals);
    const pad = Math.max(1.2, (hi - lo) * 0.14);
    const yMin = Math.floor(lo - pad);
    const yMax = Math.ceil(hi + pad);
    const focusColor = getSectorColor(focusedSectorObj.ticker, palette);

    const seriesList: EChartsOption["series"] = [
      {
        name: `${focusedSectorObj.ticker} / SPY`,
        type: "line",
        data: focusedRelData.values,
        showSymbol: false,
        smooth: 0.15,
        lineStyle: { width: 2.3, color: focusColor },
        itemStyle: { color: focusColor },
        markLine: {
          silent: true,
          symbol: "none",
          lineStyle: { color: palette.borderStrong, type: "dashed", width: 1 },
          data: [
            {
              yAxis: 100,
              label: {
                position: "insideEndTop",
                distance: 4,
                formatter: "SPY=100",
                color: palette.textMuted,
                backgroundColor: palette.surface,
                padding: [2, 5],
                borderRadius: 3,
                fontSize: 11,
                fontFamily: CHART_FONT_FAMILY,
              },
            },
          ],
        },
      },
    ];

    if (compareSectorObj && compareRelData) {
      const cmpColor = getSectorColor(compareSectorObj.ticker, palette);
      seriesList.push({
        name: `${compareSectorObj.ticker} / SPY`,
        type: "line",
        data: compareRelData.values,
        showSymbol: false,
        smooth: 0.15,
        lineStyle: { width: 1.8, type: "dashed", color: cmpColor },
        itemStyle: { color: cmpColor },
      });
    }

    return {
      ...baseCfg,
      tooltip: {
        ...baseCfg.tooltip,
        formatter: (params: unknown) => {
          const list = (Array.isArray(params) ? params : [params]) as {
            axisValueLabel?: string;
            seriesName?: string;
            value?: number;
            color?: string;
          }[];
          const title = list[0]?.axisValueLabel ?? "";
          const rows = list.map((item) => ({
            label: item.seriesName ?? "",
            value: typeof item.value === "number" ? item.value.toFixed(2) : "—",
            color: item.color,
            bold: true,
          }));
          return formatTooltipCard(title, rows, theme);
        },
      },
      legend: compareSectorObj ? baseCfg.legend : undefined,
      grid: { left: 46, right: 26, top: compareSectorObj ? 30 : 16, bottom: 28 },
      xAxis: {
        type: "category",
        boundaryGap: false,
        data: focusedRelData.dates,
        axisLine: { lineStyle: { color: palette.axisLine } },
        axisLabel: {
          color: palette.textMuted,
          fontSize: 11,
          fontFamily: CHART_FONT_FAMILY,
          hideOverlap: true,
          margin: 10,
          formatter: (val: string) => (val.length >= 10 ? val.slice(5) : val),
        },
      },
      yAxis: {
        type: "value",
        min: yMin,
        max: yMax,
        splitNumber: 4,
        splitLine: { lineStyle: { color: palette.gridLine } },
        axisLabel: {
          color: palette.textMuted,
          fontSize: 11,
          fontFamily: CHART_FONT_FAMILY,
          margin: 8,
          formatter: (v: number) => v.toFixed(0),
        },
      },
      series: seriesList,
    };
  }, [focusedSectorObj, compareSectorObj, focusedRelData, compareRelData, palette, theme]);

  const focusedSnap = focusedSectorObj ? sectorSnapshots[focusedSectorObj.ticker] : undefined;
  const rrgCoverage = useMemo(() => {
    const dc = meta?.data_coverage;
    if (dc?.rrg_start_date && dc?.rrg_end_date && dc?.rrg_weeks) {
      return {
        start: dc.rrg_start_date,
        end: clampTrailDate(dc.rrg_end_date, sectorsData.as_of),
        weeks: dc.rrg_weeks,
      };
    }
    let longest = sectorsData.sectors[0]?.trail ?? [];
    for (const s of sectorsData.sectors) {
      if (s.trail.length > longest.length) longest = s.trail;
    }
    if (longest.length === 0) return null;
    return {
      start: longest[0].date,
      end: clampTrailDate(longest[longest.length - 1].date, sectorsData.as_of),
      weeks: longest.length,
    };
  }, [meta?.data_coverage, sectorsData.sectors, sectorsData.as_of]);

  const priceSpan = useMemo(() => {
    const dc = meta?.data_coverage;
    const start = dc?.price_start_date || meta?.history_start || "";
    const end = dc?.price_end_date || meta?.latest_trading_day || sectorsData.as_of;
    return start && end ? { start, end } : undefined;
  }, [meta, sectorsData.as_of]);
  const compareSpreadPct =
    focusedRelData.returnPct !== null && compareRelData?.returnPct !== null && compareRelData
      ? Number((focusedRelData.returnPct - compareRelData.returnPct).toFixed(2))
      : null;

  return (
    <div className="space-y-6">
      {/* Row 1: Interactive RRG + Focused Sector Drill-down */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="atlas-card flex flex-col justify-between p-5 lg:col-span-8">
          <div>
            <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base font-semibold text-[var(--text-primary)]">{t.rrgTitle}</h2>
                  {rrgCoverage && (
                    <span className="tabular-nums rounded-md bg-[var(--bg-subtle)] px-2 py-0.5 text-[13px] text-[var(--text-secondary)]">
                      {tx.rrgSpanLabel}:{" "}
                      <span className="font-medium text-[var(--text-primary)]">
                        {rrgCoverage.start} – {rrgCoverage.end}
                      </span>{" "}
                      ({rrgCoverage.weeks} {tx.weeksUnit})
                    </span>
                  )}
                  {hasPartialWeek && (
                    <span
                      title={tx.partialWeekTooltip}
                      className="rounded-md bg-[var(--warning)]/15 px-2 py-0.5 text-[13px] font-medium text-[var(--warning)]"
                    >
                      {tx.partialWeekBadge}
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-[13px] text-[var(--text-secondary)]">
                  {tx.asOfLabel}{" "}
                  <span className="tabular-nums font-medium text-[var(--text-primary)]">
                    {sectorsData.as_of}
                  </span>
                  {!isLatestStep && (
                    <>
                      {" · "}
                      {tx.stepDateLabel}{" "}
                      <span className="tabular-nums font-medium text-[var(--accent)]">
                        {currentAsOfWeek}
                      </span>
                    </>
                  )}
                  {" · "}
                  {t.clickHint}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div
                  role="group"
                  aria-label={tx.windowLabel}
                  className="inline-flex rounded-lg bg-[var(--bg-subtle)] p-0.5 text-[13px]"
                >
                  {[4, 8, 12, 26].map((w) => (
                    <button
                      key={w}
                      type="button"
                      aria-pressed={tailWeeks === w}
                      onClick={() => setTailWeeks(w)}
                      className={`rounded-md px-2.5 py-1 font-medium transition-colors duration-150 ${
                        tailWeeks === w
                          ? "atlas-tab-active text-[var(--text-primary)]"
                          : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      {w}W
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  disabled={!canReplay}
                  aria-pressed={isPlaying}
                  onClick={() => {
                    if (!isPlaying && endStep >= maxSteps) {
                      setEndStep(Math.min(4, maxSteps));
                    }
                    setIsPlaying((prev) => !prev);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-3 py-1.5 text-[13px] font-medium text-[var(--text-primary)] transition-colors duration-150 hover:bg-[var(--bg-elevated)] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                  <span>{isPlaying ? t.pause : t.replay}</span>
                  {prefersReducedMotion && (
                    <span className="text-[13px] text-[var(--text-muted)]">
                      ({tx.reducedMotionBadge})
                    </span>
                  )}
                </button>
                {prefersReducedMotion && (
                  <button
                    type="button"
                    disabled={!canReplay}
                    onClick={() => {
                      setIsPlaying(false);
                      setEndStep((prev) => (prev >= maxSteps ? Math.min(4, maxSteps) : prev + 1));
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-2.5 py-1.5 text-[13px] text-[var(--text-secondary)] transition-colors duration-150 hover:text-[var(--text-primary)] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <SkipForward className="h-3.5 w-3.5" />
                    <span>{tx.stepForward}</span>
                  </button>
                )}
              </div>
            </div>

            <QuadrantBreadthBar
              quadrantTickers={quadrantTickers}
              activeQuadrant={activeQuadrant}
              onSelectQuadrant={setActiveQuadrant}
              onAddTickersBatch={onAddTickersBatch}
              locale={locale}
              palette={palette}
            />
          </div>

          <EChartBox
            option={rrgOption}
            height="100%"
            className="h-[320px] sm:h-[420px]"
            theme={theme}
            exportName={`beta-atlas-rrg-${currentAsOfWeek}`}
            exportLabel={tx.exportRrgPng}
            onPointClick={(params: unknown) => {
              const p = params as { seriesName?: string };
              if (p.seriesName) {
                const tk = p.seriesName.replace(" trail", "");
                if (SECTOR_ORDER.includes(tk as (typeof SECTOR_ORDER)[number])) {
                  setSelectedSector(tk);
                }
              }
            }}
          />

          <div className="mt-3 flex flex-wrap items-center gap-3 sm:flex-nowrap">
            <span className="shrink-0 whitespace-nowrap text-[13px] text-[var(--text-secondary)]">
              {t.timeline}
            </span>
            <input
              aria-label={a11y.rrgTimelineSlider}
              type="range"
              disabled={!canReplay}
              min={Math.min(4, maxSteps)}
              max={maxSteps}
              value={endStep}
              onChange={(e) => {
                setIsPlaying(false);
                setEndStep(Number(e.target.value));
              }}
              className="atlas-slider min-w-[140px] flex-1 disabled:cursor-not-allowed disabled:opacity-50"
            />
            <span className="tabular-nums shrink-0 whitespace-nowrap text-[13px] text-[var(--text-primary)]">
              {t.weekPrefix} {endStep}/{maxSteps} ·{" "}
              <span className="text-[var(--text-secondary)]">{currentAsOfWeek}</span>
            </span>
            {!isLatestStep && (
              <button
                type="button"
                onClick={() => {
                  setIsPlaying(false);
                  setEndStep(maxSteps);
                }}
                className="shrink-0 rounded-md border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-2 py-0.5 text-[13px] text-[var(--accent)] transition-colors duration-150 hover:bg-[var(--bg-elevated)]"
              >
                {tx.resetLatest}
              </button>
            )}
          </div>
        </div>

        <div className="atlas-card flex flex-col justify-between p-5 lg:col-span-4">
          {focusedSectorObj && focusedSnap && (
            <>
              <div>
                <div className="mb-2.5 flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className="inline-block h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: getSectorColor(focusedSectorObj.ticker, palette) }}
                      />
                      <h2 className="truncate text-base font-semibold text-[var(--text-primary)]">
                        {focusedSectorObj.ticker} {t.relStrengthTitle}
                      </h2>
                    </div>
                    <p className="mt-0.5 text-[13px] text-[var(--text-secondary)]">
                      {SECTOR_SHORT_NAMES[locale][focusedSectorObj.ticker] ?? focusedSectorObj.name}
                    </p>
                  </div>
                  <span
                    className="atlas-subpanel shrink-0 whitespace-nowrap px-2 py-0.5 text-[13px] font-semibold"
                    style={{ color: getQuadrantColor(focusedSnap.quadrant, palette) }}
                  >
                    {QUADRANT_LABELS[locale][focusedSnap.quadrant] ?? focusedSnap.quadrant}
                    {" · "}
                    <span className="tabular-nums font-normal text-[var(--text-secondary)]">
                      {focusedSnap.weeksInQuadrant}
                      {tx.weeksUnit}
                    </span>
                  </span>
                </div>

                {/* 本週象限轉移狀態 + 加入組合分析 */}
                <div className="atlas-subpanel mb-3 flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-[13px]">
                  <div className="text-[var(--text-secondary)]">
                    <span>
                      {tx.transitionLabel}
                      {locale === "en" ? ": " : "："}
                    </span>
                    {focusedSnap.shifted ? (
                      <span className="font-medium text-[var(--text-primary)]">
                        {tx.enteredPrefix}{" "}
                        <span style={{ color: getQuadrantColor(focusedSnap.quadrant, palette) }}>
                          {QUADRANT_LABELS[locale][focusedSnap.quadrant] ?? focusedSnap.quadrant}
                        </span>{" "}
                        <span className="text-[var(--text-muted)]">
                          ({QUADRANT_LABELS[locale][focusedSnap.prevQuad] ?? focusedSnap.prevQuad} →{" "}
                          {QUADRANT_LABELS[locale][focusedSnap.quadrant] ?? focusedSnap.quadrant})
                        </span>
                      </span>
                    ) : (
                      <span
                        className="font-medium"
                        style={{ color: getQuadrantColor(focusedSnap.quadrant, palette) }}
                      >
                        {tx.maintainedPrefix}{" "}
                        {QUADRANT_LABELS[locale][focusedSnap.quadrant] ?? focusedSnap.quadrant}
                      </span>
                    )}
                  </div>
                  {onAddToPortfolio && (
                    <button
                      type="button"
                      onClick={() => onAddToPortfolio(focusedSectorObj.ticker)}
                      className="inline-flex shrink-0 items-center gap-1 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1 text-[13px] font-medium text-[var(--accent)] transition-colors duration-150 hover:bg-[var(--bg-elevated)]"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>{tx.addToPortfolio}</span>
                    </button>
                  )}
                </div>

                <div className="mb-3 grid grid-cols-3 divide-x divide-[var(--border-subtle)] border-y border-[var(--border-subtle)] py-2.5 text-center">
                  {[
                    { label: t.vsSpy1m, val: focusedSectorObj.rel_1m_pct },
                    { label: t.vsSpy3m, val: focusedSectorObj.rel_3m_pct },
                    { label: t.vsSpyYtd, val: focusedSectorObj.rel_ytd_pct },
                  ].map((m) => (
                    <div key={m.label} className="px-1">
                      <div className="text-[13px] text-[var(--text-muted)]">{m.label}</div>
                      <div
                        className={`tabular-nums mt-0.5 text-sm font-semibold ${
                          m.val === null
                            ? "text-[var(--text-muted)]"
                            : (Math.abs(m.val) < 0.005 ? 0 : m.val) >= 0
                              ? "text-[var(--positive)]"
                              : "text-[var(--negative)]"
                        }`}
                      >
                        {formatSignedPct(m.val)}
                      </div>
                    </div>
                  ))}
                </div>

                {/* 視窗切換 (20D/40D/60D) + 第二對照板塊 */}
                <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 text-[13px]">
                  <div
                    role="group"
                    aria-label={tx.windowLabel}
                    className="inline-flex rounded-lg bg-[var(--bg-subtle)] p-0.5"
                  >
                    {([20, 40, 60] as RelWindow[]).map((w) => (
                      <button
                        key={w}
                        type="button"
                        aria-pressed={relWindow === w}
                        onClick={() => setRelWindow(w)}
                        className={`rounded-md px-2 py-0.5 font-medium transition-colors duration-150 ${
                          relWindow === w
                            ? "atlas-tab-active text-[var(--text-primary)]"
                            : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                        }`}
                      >
                        {w}D
                      </button>
                    ))}
                  </div>
                  <label className="inline-flex items-center gap-1.5 text-[var(--text-secondary)]">
                    <span className="whitespace-nowrap">{tx.compareLabel}</span>
                    <select
                      aria-label={tx.compareLabel}
                      value={compareSector === focusedSectorObj.ticker ? "" : compareSector}
                      onChange={(e) => setCompareSector(e.target.value)}
                      className="rounded-md border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-2 py-1 text-[13px] text-[var(--text-primary)]"
                    >
                      <option value="">{tx.compareNone}</option>
                      {sectorsData.sectors
                        .filter((s) => s.ticker !== focusedSectorObj.ticker)
                        .map((s) => (
                          <option key={s.ticker} value={s.ticker}>
                            {s.ticker} · {SECTOR_SHORT_NAMES[locale][s.ticker] ?? s.ticker}
                          </option>
                        ))}
                    </select>
                  </label>
                </div>

                <EChartBox
                  option={relCurveOption}
                  height={210}
                  theme={theme}
                  exportName={`beta-atlas-rel-${focusedSectorObj.ticker}-${relWindow}d`}
                  exportLabel={tx.exportRelPng}
                />
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2 border-t border-[var(--border-subtle)] pt-3 text-[13px]">
                <div className="atlas-subpanel px-3 py-2">
                  <div className="text-[var(--text-muted)]">{t.latestRatio}</div>
                  <div className="tabular-nums mt-0.5 font-semibold text-[var(--text-primary)]">
                    {focusedSnap.rsRatio.toFixed(2)}{" "}
                    <span className="font-normal text-[var(--text-secondary)]">
                      ({focusedSnap.dRatio >= 0 ? "+" : ""}
                      {focusedSnap.dRatio.toFixed(2)})
                    </span>
                  </div>
                </div>
                <div className="atlas-subpanel px-3 py-2">
                  <div className="text-[var(--text-muted)]">{t.latestMom}</div>
                  <div className="tabular-nums mt-0.5 font-semibold text-[var(--text-primary)]">
                    {focusedSnap.rsMomentum.toFixed(2)}{" "}
                    <span className="font-normal text-[var(--text-secondary)]">
                      ({focusedSnap.dMom >= 0 ? "+" : ""}
                      {focusedSnap.dMom.toFixed(2)})
                    </span>
                  </div>
                </div>
                <div className="atlas-subpanel px-3 py-2">
                  <div className="text-[var(--text-muted)]">
                    {compareSectorObj ? tx.compareSpreadLabel : tx.windowAlphaLabel}
                  </div>
                  <div
                    className={`tabular-nums mt-0.5 font-semibold ${
                      ((compareSectorObj ? compareSpreadPct : focusedRelData.returnPct) ?? 0) >= 0
                        ? "text-[var(--positive)]"
                        : "text-[var(--negative)]"
                    }`}
                  >
                    {formatSignedPct(
                      compareSectorObj ? compareSpreadPct : focusedRelData.returnPct
                    )}
                  </div>
                </div>
                <div className="atlas-subpanel px-3 py-2">
                  <div className="text-[var(--text-muted)]">
                    {tx.radiusDistLabel} / {tx.headingDegLabel}
                  </div>
                  <div className="tabular-nums mt-0.5 font-semibold text-[var(--text-primary)]">
                    {focusedSnap.radius.toFixed(2)}
                    <span className="font-normal text-[var(--text-secondary)]">
                      {" · "}
                      {focusedSnap.headingDeg !== null ? `${focusedSnap.headingDeg.toFixed(0)}°` : "—"}
                    </span>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </section>

      {/* Row 2: 11-Sector Table + Cross-Asset Correlation Matrix */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <SectorSummaryTable
          sectors={sortedSectors}
          snapshots={sectorSnapshots}
          selectedSector={selectedSector}
          onSelectSector={setSelectedSector}
          activeQuadrant={activeQuadrant}
          isLatestStep={isLatestStep}
          currentAsOfWeek={currentAsOfWeek}
          sortKey={sortKey}
          sortDir={sortDir}
          onSort={handleSort}
          onExportCsv={handleExportCsv}
          onAddToPortfolio={onAddToPortfolio}
          locale={locale}
          palette={palette}
        />

        <CorrelationSection
          correlations={scannerAndCorr.correlations}
          priceSpan={priceSpan}
          locale={locale}
          theme={theme}
        />
      </section>
    </div>
  );
}
