"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { EChartsOption } from "echarts";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Download,
  Pause,
  Play,
  Plus,
  SkipForward,
} from "lucide-react";
import EChartBox from "./EChartBox";
import {
  QUADRANT_LABELS,
  SECTOR_SHORT_NAMES,
  TEXT,
  type Locale,
} from "@/lib/i18n";
import { SECTORS_EXTRA } from "@/lib/i18nSectors";
import { getChartPalette, type ChartPalette, type ThemeMode } from "@/lib/theme";
import type {
  ScannerAndCorrPayload,
  SectorRrgItem,
  SectorsRrgPayload,
} from "@/lib/types";

interface SectorRotationTabProps {
  sectorsData: SectorsRrgPayload;
  scannerAndCorr: ScannerAndCorrPayload;
  locale: Locale;
  theme?: ThemeMode;
  onAddToPortfolio?: (ticker: string) => void;
}

type QuadrantKey = "Leading" | "Weakening" | "Lagging" | "Improving";
type SortKey = "rs_ratio" | "rs_momentum" | "rel_1m_pct" | "rel_3m_pct" | "rel_ytd_pct";
type RelWindow = 20 | 40 | 60;

const SECTOR_ORDER = [
  "XLK", "XLF", "XLE", "XLV", "XLI", "XLP", "XLY", "XLU", "XLB", "XLRE", "XLC",
] as const;

function getSectorColor(ticker: string, palette: ChartPalette): string {
  const idx = SECTOR_ORDER.indexOf(ticker as (typeof SECTOR_ORDER)[number]);
  return palette.seriesColors[(idx >= 0 ? idx : 0) % palette.seriesColors.length];
}

function getQuadrantColor(quadrant: string, palette: ChartPalette): string {
  if (quadrant === "Leading") return palette.quadrants.leading;
  if (quadrant === "Weakening") return palette.quadrants.weakening;
  if (quadrant === "Lagging") return palette.quadrants.lagging;
  if (quadrant === "Improving") return palette.quadrants.improving;
  return palette.neutral;
}

function getQuadrantFromCoords(rsRatio: number, rsMomentum: number): QuadrantKey {
  if (rsRatio >= 100 && rsMomentum >= 100) return "Leading";
  if (rsRatio >= 100 && rsMomentum < 100) return "Weakening";
  if (rsRatio < 100 && rsMomentum < 100) return "Lagging";
  return "Improving";
}

/** 防止 W-FRI 週尾標籤超過資料基準日 as_of */
function clampTrailDate(rawDate: string | undefined, asOf: string): string {
  if (!rawDate) return asOf;
  return rawDate > asOf ? asOf : rawDate;
}

/** 百分比格式化並防止 -0.00% */
function formatSignedPct(val: number | null): string {
  if (val === null || !Number.isFinite(val)) return "—";
  const safe = Math.abs(val) < 0.005 ? 0 : val;
  return `${safe > 0 ? "+" : ""}${safe.toFixed(2)}%`;
}

/** CSV 文字欄位跳脫與公式注入防護（^[=+\-@\t\r] 前置單引號） */
function csvEscapeText(raw: string): string {
  const guarded = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${guarded.replace(/"/g, '""')}"`;
}

/** 依視窗天數裁切相對強弱序列並將起點重設為 100 */
function sliceAndRebaseCurve(dates: string[], values: number[], windowDays: number) {
  const len = Math.min(dates.length, values.length);
  if (len === 0) {
    return { dates: [] as string[], values: [] as number[], returnPct: null as number | null };
  }
  const start = Math.max(0, len - windowDays);
  const slicedDates = dates.slice(start, len);
  const slicedVals = values.slice(start, len);
  const base = slicedVals[0];
  if (!base || !Number.isFinite(base)) {
    return { dates: slicedDates, values: slicedVals, returnPct: null as number | null };
  }
  const rebased = slicedVals.map((v) => Number(((v / base) * 100).toFixed(2)));
  return {
    dates: slicedDates,
    values: rebased,
    returnPct: Number((rebased[rebased.length - 1] - 100).toFixed(2)),
  };
}

/** 2D 排斥位移算法：避免 RRG 節點標籤彼此重疊或壓住 100 十字軸線 */
function computeRrgLabelOffsets(
  heads: { ticker: string; x: number; y: number }[],
  xMin: number,
  xMax: number,
  yMin: number,
  yMax: number
): Record<string, [number, number]> {
  const W = 460;
  const H = 280;
  const spanX = Math.max(0.1, xMax - xMin);
  const spanY = Math.max(0.1, yMax - yMin);
  const cx = ((100 - xMin) / spanX) * W;
  const cy = ((yMax - 100) / spanY) * H;

  const nodes = heads.map((h, idx) => {
    const ax = ((h.x - xMin) / spanX) * W;
    const ay = ((yMax - h.y) / spanY) * H;
    const initDx = h.x >= 100 ? 22 : -22;
    const initDy = h.y >= 100 ? -15 : 15;
    return { ticker: h.ticker, idx, ax, ay, lx: ax + initDx, ly: ay + initDy };
  });

  const minSepX = 48;
  const minSepY = 21;
  for (let iter = 0; iter < 42; iter++) {
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const a = nodes[i];
        const b = nodes[j];
        const dx = b.lx - a.lx;
        const dy = b.ly - a.ly;
        const ovX = minSepX - Math.abs(dx);
        const ovY = minSepY - Math.abs(dy);
        if (ovX > 0 && ovY > 0) {
          if (ovY <= ovX) {
            const dir = dy === 0 ? (a.idx % 2 === 0 ? -1 : 1) : Math.sign(dy);
            const push = (ovY / 2 + 0.8) * dir;
            a.ly -= push;
            b.ly += push;
          } else {
            const dir = dx === 0 ? (a.idx % 2 === 0 ? -1 : 1) : Math.sign(dx);
            const push = (ovX / 2 + 0.8) * dir;
            a.lx -= push;
            b.lx += push;
          }
        }
      }
    }
    for (const n of nodes) {
      if (Math.abs(n.lx - cx) < 26) n.lx += (n.lx >= cx ? 1 : -1) * 1.8;
      if (Math.abs(n.ly - cy) < 14) n.ly += (n.ly >= cy ? 1 : -1) * 1.8;
      n.lx = Math.max(26, Math.min(W - 26, Math.max(n.ax - 58, Math.min(n.ax + 58, n.lx))));
      n.ly = Math.max(16, Math.min(H - 16, Math.max(n.ay - 38, Math.min(n.ay + 38, n.ly))));
    }
  }

  const offsets: Record<string, [number, number]> = {};
  for (const n of nodes) {
    offsets[n.ticker] = [Math.round(n.lx - n.ax), Math.round(n.ly - n.ay)];
  }
  return offsets;
}

export default function SectorRotationTab({
  sectorsData,
  scannerAndCorr,
  locale,
  theme = "dark",
  onAddToPortfolio,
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
  const [compareSector, setCompareSector] = useState<string>("");
  const [relWindow, setRelWindow] = useState<RelWindow>(60);
  const [corrWindow, setCorrWindow] = useState<"recent_60d" | "full_20y" | "high_vix_20y">(
    "recent_60d"
  );
  const [sortKey, setSortKey] = useState<SortKey>("rs_ratio");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");

  const t = TEXT[locale].sectors;
  const tx = SECTORS_EXTRA[locale];
  const palette = useMemo(() => getChartPalette(theme), [theme]);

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

  const rawStepDate =
    sectorsData.sectors[0]?.trail[Math.min(endStep - 1, maxSteps - 1)]?.date;
  const currentAsOfWeek = clampTrailDate(rawStepDate, sectorsData.as_of);
  const isLatestStep = endStep >= maxSteps;

  const sectorTransitions = useMemo(() => {
    const map: Record<
      string,
      { prevQuad: string; currQuad: string; shifted: boolean; dRatio: number; dMom: number }
    > = {};
    for (const sec of sectorsData.sectors) {
      const len = sec.trail.length;
      const last = sec.trail[len - 1];
      const prev = len >= 2 ? sec.trail[len - 2] : last;
      const currQuad = sec.quadrant;
      const prevQuad = prev
        ? getQuadrantFromCoords(prev.rs_ratio, prev.rs_momentum)
        : currQuad;
      map[sec.ticker] = {
        prevQuad,
        currQuad,
        shifted: prevQuad !== currQuad,
        dRatio: last && prev ? last.rs_ratio - prev.rs_ratio : 0,
        dMom: last && prev ? last.rs_momentum - prev.rs_momentum : 0,
      };
    }
    return map;
  }, [sectorsData.sectors]);

  const sortedSectors = useMemo(() => {
    const list = [...sectorsData.sectors];
    list.sort((a, b) => {
      const av = a[sortKey] ?? -Infinity;
      const bv = b[sortKey] ?? -Infinity;
      return sortDir === "desc" ? bv - av : av - bv;
    });
    return list;
  }, [sectorsData.sectors, sortKey, sortDir]);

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
      "Ticker", "Sector", "Quadrant", "Prev_Quadrant",
      "RS_Ratio", "RS_Momentum", "Rel_1M_Pct", "Rel_3M_Pct", "Rel_YTD_Pct",
    ];
    const rows = sortedSectors.map((sec: SectorRrgItem) => {
      const tr = sectorTransitions[sec.ticker];
      const sectorName = SECTOR_SHORT_NAMES[locale][sec.ticker] ?? sec.name;
      return [
        csvEscapeText(sec.ticker),
        csvEscapeText(sectorName),
        csvEscapeText(sec.quadrant),
        csvEscapeText(tr?.prevQuad ?? sec.quadrant),
        sec.rs_ratio.toFixed(3),
        sec.rs_momentum.toFixed(3),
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
    a.download = `beta-atlas-sectors-${sectorsData.as_of}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, [locale, sectorTransitions, sectorsData.as_of, sortedSectors]);

  const rrgOption: EChartsOption = useMemo(() => {
    const startIdx = Math.max(0, endStep - tailWeeks);
    let minX = 97.5;
    let maxX = 102.5;
    let minY = 97.5;
    let maxY = 102.5;

    const prepared: {
      sec: SectorRrgItem;
      coords: [number, number, string][];
      head: [number, number, string];
    }[] = [];

    for (const sec of sectorsData.sectors) {
      const slice = sec.trail.slice(startIdx, endStep);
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

    const padX = Math.max(0.85, (maxX - minX) * 0.22);
    const padY = Math.max(0.85, (maxY - minY) * 0.22);
    const xMin = Math.floor((Math.min(98, minX - padX)) * 2) / 2;
    const xMax = Math.ceil((Math.max(102, maxX + padX)) * 2) / 2;
    const yMin = Math.floor((Math.min(98, minY - padY)) * 2) / 2;
    const yMax = Math.ceil((Math.max(102, maxY + padY)) * 2) / 2;

    const labelOffsets = computeRrgLabelOffsets(
      prepared.map((item) => ({ ticker: item.sec.ticker, x: item.head[0], y: item.head[1] })),
      xMin, xMax, yMin, yMax
    );
    const labelBg = theme === "light" ? "rgba(255,255,255,0.88)" : "rgba(16,16,20,0.86)";
    const series: EChartsOption["series"] = [];

    for (const { sec, coords, head } of prepared) {
      const color = getSectorColor(sec.ticker, palette);
      const isFocused = sec.ticker === selectedSector;
      const [dx, dy] = labelOffsets[sec.ticker] ?? [16, -12];

      series.push({
        name: `${sec.ticker} trail`,
        type: "line",
        data: coords,
        showSymbol: true,
        symbolSize: isFocused ? 5 : 3.5,
        smooth: 0.25,
        lineStyle: { width: isFocused ? 2.8 : 1.15, color, opacity: isFocused ? 0.95 : 0.22 },
        itemStyle: { color, opacity: isFocused ? 0.95 : 0.26 },
        z: isFocused ? 7 : 2,
      });

      series.push({
        name: sec.ticker,
        type: "scatter",
        data: [head],
        symbolSize: isFocused ? 15 : 8.5,
        itemStyle: {
          color,
          borderColor: palette.surface,
          borderWidth: isFocused ? 2.5 : 1.5,
          opacity: isFocused ? 1 : 0.72,
        },
        labelLine: {
          show: true,
          lineStyle: { color, width: isFocused ? 1.2 : 0.9, opacity: isFocused ? 0.8 : 0.35 },
        },
        labelLayout: { dx, dy, hideOverlap: false },
        label: {
          show: true,
          position: "inside",
          formatter: sec.ticker,
          color: isFocused ? palette.text : palette.textSecondary,
          backgroundColor: labelBg,
          borderColor: isFocused ? color : "transparent",
          borderWidth: isFocused ? 1 : 0,
          borderRadius: 3,
          padding: [1.5, 4],
          fontWeight: isFocused ? 700 : 500,
          fontSize: isFocused ? 12 : 11,
        },
        z: isFocused ? 12 : 5,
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
      backgroundColor: "transparent",
      tooltip: {
        trigger: "item",
        backgroundColor: palette.tooltipBg,
        borderColor: palette.tooltipBorder,
        textStyle: { color: palette.text, fontSize: 12 },
        formatter: (params: unknown) => {
          const p = params as { seriesName: string; value: [number, number, string?] };
          const ticker = p.seriesName.replace(" trail", "");
          const val = p.value;
          if (!Array.isArray(val)) return "";
          const sName = SECTOR_SHORT_NAMES[locale][ticker] ?? ticker;
          const dt = val[2] ? clampTrailDate(val[2], sectorsData.as_of) : "";
          return `<strong>${ticker} · ${sName}</strong>${dt ? ` (${dt})` : ""}<br/>RS-Ratio: ${val[0].toFixed(
            2
          )}<br/>RS-Momentum: ${val[1].toFixed(2)}`;
        },
      },
      grid: { left: 56, right: 24, top: 30, bottom: 48 },
      xAxis: {
        type: "value",
        name: t.rsRatioAxis,
        nameLocation: "middle",
        nameGap: 28,
        nameTextStyle: { color: palette.textMuted, fontSize: 12 },
        min: xMin,
        max: xMax,
        splitNumber: 4,
        splitLine: { lineStyle: { color: palette.gridLine } },
        axisLine: { lineStyle: { color: palette.axisLine } },
        axisLabel: { color: palette.textMuted, fontSize: 11, hideOverlap: true },
      },
      yAxis: {
        type: "value",
        name: t.rsMomAxis,
        nameLocation: "middle",
        nameGap: 38,
        nameTextStyle: { color: palette.textMuted, fontSize: 12 },
        min: yMin,
        max: yMax,
        splitNumber: 4,
        splitLine: { lineStyle: { color: palette.gridLine } },
        axisLine: { lineStyle: { color: palette.axisLine } },
        axisLabel: { color: palette.textMuted, fontSize: 11, hideOverlap: true },
      },
      graphic: [
        { type: "text", right: 32, top: 36, style: { text: t.qLeading, fill: palette.quadrants.leading, font: "600 11px sans-serif" } },
        { type: "text", right: 32, bottom: 58, style: { text: t.qWeakening, fill: palette.quadrants.weakening, font: "600 11px sans-serif" } },
        { type: "text", left: 66, bottom: 58, style: { text: t.qLagging, fill: palette.quadrants.lagging, font: "600 11px sans-serif" } },
        { type: "text", left: 66, top: 36, style: { text: t.qImproving, fill: palette.quadrants.improving, font: "600 11px sans-serif" } },
      ],
      series,
    };
  }, [sectorsData.sectors, sectorsData.as_of, endStep, tailWeeks, selectedSector, locale, t, palette, theme]);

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
    const allVals = [100, ...focusedRelData.values, ...(compareRelData?.values ?? [])];
    const lo = Math.min(...allVals);
    const hi = Math.max(...allVals);
    const pad = Math.max(1.2, (hi - lo) * 0.14);
    const yMin = Math.floor(lo - pad);
    const yMax = Math.ceil(hi + pad);

    const seriesList: EChartsOption["series"] = [
      {
        name: `${focusedSectorObj.ticker} / SPY`,
        type: "line",
        data: focusedRelData.values,
        showSymbol: false,
        smooth: 0.15,
        lineStyle: { width: 2.3, color: getSectorColor(focusedSectorObj.ticker, palette) },
        itemStyle: { color: getSectorColor(focusedSectorObj.ticker, palette) },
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
                padding: [1, 4],
                borderRadius: 2,
                fontSize: 10,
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
      backgroundColor: "transparent",
      tooltip: {
        trigger: "axis",
        backgroundColor: palette.tooltipBg,
        borderColor: palette.tooltipBorder,
        textStyle: { color: palette.text, fontSize: 12 },
      },
      legend: compareSectorObj
        ? {
            top: 0,
            left: 0,
            itemWidth: 14,
            itemHeight: 8,
            textStyle: { color: palette.textSecondary, fontSize: 11 },
          }
        : undefined,
      grid: { left: 46, right: 26, top: compareSectorObj ? 28 : 16, bottom: 28 },
      xAxis: {
        type: "category",
        boundaryGap: false,
        data: focusedRelData.dates,
        axisLine: { lineStyle: { color: palette.axisLine } },
        axisLabel: {
          color: palette.textMuted,
          fontSize: 11,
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
          margin: 8,
          formatter: (v: number) => v.toFixed(0),
        },
      },
      series: seriesList,
    };
  }, [focusedSectorObj, compareSectorObj, focusedRelData, compareRelData, palette]);

  const corrView = scannerAndCorr.correlations[corrWindow];
  const corrLabel =
    corrWindow === "recent_60d"
      ? t.corrLabel60d
      : corrWindow === "full_20y"
      ? t.corrLabel20y
      : t.corrLabelVix;

  const corrOption: EChartsOption = useMemo(() => {
    const tickers = scannerAndCorr.correlations.tickers;
    const points = [];
    for (let i = 0; i < tickers.length; i++) {
      for (let j = 0; j < tickers.length; j++) {
        const val = corrView.matrix[i]?.[j] ?? 0;
        const textColor =
          theme === "light" ? (Math.abs(val) >= 0.85 ? "#FFFFFF" : "#111318") : "#EDEDEF";
        points.push({
          value: [j, tickers.length - 1 - i, val],
          label: { color: textColor },
        });
      }
    }
    return {
      backgroundColor: "transparent",
      tooltip: {
        position: "top",
        backgroundColor: palette.tooltipBg,
        borderColor: palette.tooltipBorder,
        textStyle: { color: palette.text, fontSize: 12 },
        formatter: (params: unknown) => {
          const p = params as { value: [number, number, number] };
          const xTicker = tickers[p.value[0]];
          const yTicker = tickers[tickers.length - 1 - p.value[1]];
          return `${yTicker} vs ${xTicker}: <strong>${p.value[2].toFixed(3)}</strong>`;
        },
      },
      grid: { left: 54, right: 16, top: 14, bottom: 70 },
      xAxis: {
        type: "category",
        data: tickers,
        axisLabel: { color: palette.text, fontSize: 11 },
        axisLine: { lineStyle: { color: palette.axisLine } },
      },
      yAxis: {
        type: "category",
        data: [...tickers].reverse(),
        axisLabel: { color: palette.text, fontSize: 11 },
        axisLine: { lineStyle: { color: palette.axisLine } },
      },
      visualMap: {
        show: true,
        type: "continuous",
        min: -1,
        max: 1,
        orient: "horizontal",
        left: "center",
        bottom: 6,
        itemWidth: 12,
        itemHeight: 168,
        text: ["+1.0", "-1.0"],
        textStyle: { color: palette.textSecondary, fontSize: 11 },
        inRange: { color: palette.heatmapScale },
      },
      series: [
        {
          type: "heatmap",
          data: points,
          label: {
            show: true,
            fontSize: 11,
            formatter: (params: unknown) => {
              const p = params as { value: [number, number, number] };
              return p.value[2].toFixed(2);
            },
          },
          itemStyle: { borderColor: palette.surface, borderWidth: 2 },
        },
      ],
    };
  }, [corrView, scannerAndCorr.correlations.tickers, palette, theme]);

  const corrPairInsights = useMemo(() => {
    const tickers = scannerAndCorr.correlations.tickers;
    const readPair = (a: string, b: string): number | null => {
      const ia = tickers.indexOf(a);
      const ib = tickers.indexOf(b);
      if (ia < 0 || ib < 0) return null;
      const v = corrView.matrix[ia]?.[ib];
      return typeof v === "number" && Number.isFinite(v) ? v : null;
    };
    const spyTlt = readPair("SPY", "TLT");
    const spyGld = readPair("SPY", "GLD");
    const spyVix = readPair("SPY", "^VIX");

    const classifyHedge = (val: number | null) => {
      if (val === null) return { tag: "—", tone: "text-[var(--text-muted)]" };
      if (val <= -0.15) return { tag: tx.hedgeActive, tone: "text-[var(--positive)]" };
      if (val >= 0.2) return { tag: tx.coMovePos, tone: "text-[var(--warning)]" };
      return { tag: tx.lowCorrNeutral, tone: "text-[var(--text-secondary)]" };
    };
    const classifyVix = (val: number | null) => {
      if (val === null) return { tag: "—", tone: "text-[var(--text-muted)]" };
      if (val <= -0.6) return { tag: tx.vixStrongInverse, tone: "text-[var(--positive)]" };
      return { tag: tx.vixModInverse, tone: "text-[var(--text-secondary)]" };
    };

    return [
      { key: "spy-tlt", label: tx.pairStockBond, val: spyTlt, ...classifyHedge(spyTlt) },
      { key: "spy-gld", label: tx.pairStockGold, val: spyGld, ...classifyHedge(spyGld) },
      { key: "spy-vix", label: tx.pairStockVix, val: spyVix, ...classifyVix(spyVix) },
    ];
  }, [corrView.matrix, scannerAndCorr.correlations.tickers, tx]);

  const focusedTransition = focusedSectorObj ? sectorTransitions[focusedSectorObj.ticker] : undefined;
  const focusedCenterDist = focusedSectorObj
    ? Math.hypot(focusedSectorObj.rs_ratio - 100, focusedSectorObj.rs_momentum - 100)
    : 0;
  const compareSpreadPct =
    focusedRelData.returnPct !== null && compareRelData?.returnPct !== null && compareRelData
      ? Number((focusedRelData.returnPct - compareRelData.returnPct).toFixed(2))
      : null;

  return (
    <div className="space-y-6">
      {/* Row 1: Interactive RRG + Focused Sector Drill-down */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="flex flex-col justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 lg:col-span-8">
          <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-[var(--text-primary)]">{t.rrgTitle}</h2>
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
              <div className="inline-flex rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] p-0.5 text-[13px]">
                {[4, 8, 12, 26].map((w) => (
                  <button
                    key={w}
                    type="button"
                    onClick={() => setTailWeeks(w)}
                    className={`rounded-md px-2.5 py-1 transition-colors duration-150 ${
                      tailWeeks === w
                        ? "bg-[var(--bg-elevated)] font-medium text-[var(--text-primary)]"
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
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-1.5 text-[13px] text-[var(--text-primary)] transition-colors duration-150 hover:bg-[var(--bg-elevated)] disabled:cursor-not-allowed disabled:opacity-50"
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
                  className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-[13px] text-[var(--text-secondary)] transition-colors duration-150 hover:text-[var(--text-primary)] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <SkipForward className="h-3.5 w-3.5" />
                  <span>{tx.stepForward}</span>
                </button>
              )}
            </div>
          </div>

          <EChartBox
            option={rrgOption}
            height="100%"
            className="h-[320px] sm:h-[430px]"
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
              aria-label="RRG timeline week slider"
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
                className="shrink-0 rounded-md border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-2 py-0.5 text-[13px] text-[var(--accent)] transition-colors duration-150 hover:bg-[var(--bg-elevated)]"
              >
                {tx.resetLatest}
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 lg:col-span-4">
          {focusedSectorObj && (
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
                    className="shrink-0 whitespace-nowrap rounded-md border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2 py-0.5 text-[13px] font-semibold"
                    style={{ color: getQuadrantColor(focusedSectorObj.quadrant, palette) }}
                  >
                    {QUADRANT_LABELS[locale][focusedSectorObj.quadrant] ?? focusedSectorObj.quadrant}
                  </span>
                </div>

                {/* 本週象限轉移狀態 + 加入組合分析 */}
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2 text-[13px]">
                  <div className="text-[var(--text-secondary)]">
                    <span>
                      {tx.transitionLabel}
                      {locale === "en" ? ": " : "："}
                    </span>
                    {focusedTransition?.shifted ? (
                      <span className="font-medium text-[var(--text-primary)]">
                        {tx.enteredPrefix}{" "}
                        <span style={{ color: getQuadrantColor(focusedTransition.currQuad, palette) }}>
                          {QUADRANT_LABELS[locale][focusedTransition.currQuad] ?? focusedTransition.currQuad}
                        </span>{" "}
                        <span className="text-[var(--text-muted)]">
                          ({QUADRANT_LABELS[locale][focusedTransition.prevQuad] ?? focusedTransition.prevQuad} →{" "}
                          {QUADRANT_LABELS[locale][focusedTransition.currQuad] ?? focusedTransition.currQuad})
                        </span>
                      </span>
                    ) : (
                      <span
                        className="font-medium"
                        style={{ color: getQuadrantColor(focusedSectorObj.quadrant, palette) }}
                      >
                        {tx.maintainedPrefix}{" "}
                        {QUADRANT_LABELS[locale][focusedSectorObj.quadrant] ?? focusedSectorObj.quadrant}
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
                  <div className="inline-flex rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] p-0.5">
                    {([20, 40, 60] as RelWindow[]).map((w) => (
                      <button
                        key={w}
                        type="button"
                        onClick={() => setRelWindow(w)}
                        className={`rounded-md px-2 py-0.5 transition-colors duration-150 ${
                          relWindow === w
                            ? "bg-[var(--bg-elevated)] font-medium text-[var(--text-primary)]"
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
                      className="rounded-md border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-2 py-1 text-[13px] text-[var(--text-primary)]"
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
                  height={215}
                  theme={theme}
                  exportName={`beta-atlas-rel-${focusedSectorObj.ticker}-${relWindow}d`}
                  exportLabel={tx.exportRelPng}
                />
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2.5 border-t border-[var(--border-subtle)] pt-3 text-[13px]">
                <div className="rounded-md bg-[var(--bg-subtle)] px-3 py-2">
                  <div className="text-[var(--text-muted)]">{t.latestRatio}</div>
                  <div className="tabular-nums mt-0.5 font-semibold text-[var(--text-primary)]">
                    {focusedSectorObj.rs_ratio.toFixed(2)}{" "}
                    <span className="font-normal text-[var(--text-secondary)]">
                      ({(focusedTransition?.dRatio ?? 0) >= 0 ? "+" : ""}
                      {(focusedTransition?.dRatio ?? 0).toFixed(2)})
                    </span>
                  </div>
                </div>
                <div className="rounded-md bg-[var(--bg-subtle)] px-3 py-2">
                  <div className="text-[var(--text-muted)]">{t.latestMom}</div>
                  <div className="tabular-nums mt-0.5 font-semibold text-[var(--text-primary)]">
                    {focusedSectorObj.rs_momentum.toFixed(2)}{" "}
                    <span className="font-normal text-[var(--text-secondary)]">
                      ({(focusedTransition?.dMom ?? 0) >= 0 ? "+" : ""}
                      {(focusedTransition?.dMom ?? 0).toFixed(2)})
                    </span>
                  </div>
                </div>
                <div className="rounded-md bg-[var(--bg-subtle)] px-3 py-2">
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
                <div className="rounded-md bg-[var(--bg-subtle)] px-3 py-2">
                  <div className="text-[var(--text-muted)]">{tx.centerDistLabel}</div>
                  <div className="tabular-nums mt-0.5 font-semibold text-[var(--text-primary)]">
                    {focusedCenterDist.toFixed(2)}
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </section>

      {/* Row 2: 11-Sector Table + Cross-Asset Correlation Matrix */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="flex flex-col rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 lg:col-span-7">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-[var(--text-primary)]">{t.summaryTitle}</h2>
              <p className="text-[13px] text-[var(--text-secondary)]">{tx.sortHint}</p>
            </div>
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-1.5 text-[13px] text-[var(--text-primary)] transition-colors duration-150 hover:bg-[var(--bg-elevated)]"
            >
              <Download className="h-3.5 w-3.5" />
              <span>{tx.exportCsv}</span>
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] border-collapse text-left text-[13px]">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] text-[var(--text-secondary)]">
                  <th className="whitespace-nowrap py-2 pr-3 font-medium">{t.colSector}</th>
                  <th className="whitespace-nowrap px-2 py-2 font-medium">{t.colQuad}</th>
                  <th className="whitespace-nowrap px-2 py-2 font-medium">{tx.colShift}</th>
                  {(
                    [
                      { key: "rs_ratio", label: "RS-Ratio" },
                      { key: "rs_momentum", label: "RS-Mom" },
                      { key: "rel_1m_pct", label: tx.colAlpha1m },
                      { key: "rel_3m_pct", label: t.colAlpha3m },
                      { key: "rel_ytd_pct", label: tx.colAlphaYtd },
                    ] as { key: SortKey; label: string }[]
                  ).map((col) => (
                    <th
                      key={col.key}
                      aria-sort={sortKey === col.key ? (sortDir === "asc" ? "ascending" : "descending") : "none"}
                      className="whitespace-nowrap px-2 py-2 font-medium"
                    >
                      <button
                        type="button"
                        onClick={() => handleSort(col.key)}
                        className="inline-flex items-center gap-1 whitespace-nowrap text-[var(--text-secondary)] transition-colors duration-150 hover:text-[var(--text-primary)]"
                      >
                        <span>{col.label}</span>
                        {sortKey === col.key ? (
                          sortDir === "desc" ? (
                            <ArrowDown className="h-3.5 w-3.5 text-[var(--accent)]" />
                          ) : (
                            <ArrowUp className="h-3.5 w-3.5 text-[var(--accent)]" />
                          )
                        ) : (
                          <ArrowUpDown className="h-3 w-3 opacity-50" />
                        )}
                      </button>
                    </th>
                  ))}
                  {onAddToPortfolio && (
                    <th className="whitespace-nowrap pl-2 py-2 text-right font-medium">{tx.colAction}</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {sortedSectors.map((sec) => {
                  const tr = sectorTransitions[sec.ticker];
                  const quadColor = getQuadrantColor(sec.quadrant, palette);
                  const formatPct = formatSignedPct;
                  const pctTone = (v: number | null) => {
                    if (v === null || !Number.isFinite(v)) return "text-[var(--text-muted)]";
                    const safe = Math.abs(v) < 0.005 ? 0 : v;
                    return safe >= 0 ? "text-[var(--positive)]" : "text-[var(--negative)]";
                  };

                  return (
                    <tr
                      key={sec.ticker}
                      tabIndex={0}
                      onClick={() => setSelectedSector(sec.ticker)}
                      onKeyDown={(e) => {
                        if (e.target !== e.currentTarget) return;
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          setSelectedSector(sec.ticker);
                        }
                      }}
                      className={`cursor-pointer transition-colors duration-150 hover:bg-[var(--bg-subtle)] focus-visible:bg-[var(--bg-subtle)] ${
                        sec.ticker === selectedSector ? "bg-[var(--accent-soft)]" : ""
                      }`}
                    >
                      <td className="whitespace-nowrap py-2.5 pr-3">
                        <span className="font-semibold text-[var(--text-primary)]">{sec.ticker}</span>{" "}
                        <span className="text-[var(--text-secondary)]">
                          {SECTOR_SHORT_NAMES[locale][sec.ticker] ??
                            sec.name.replace(/ Select( Sector)? SPDR$/, "")}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-2 py-2.5 font-medium" style={{ color: quadColor }}>
                        <span className="inline-flex items-center gap-1.5">
                          <span
                            className="inline-block h-2 w-2 shrink-0 rounded-full"
                            style={{ backgroundColor: quadColor }}
                          />
                          {QUADRANT_LABELS[locale][sec.quadrant] ?? sec.quadrant}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-2 py-2.5 text-[var(--text-secondary)]">
                        {tr?.shifted ? (
                          <span className="font-medium text-[var(--text-primary)]">
                            <span style={{ color: getQuadrantColor(tr.prevQuad, palette) }}>
                              {QUADRANT_LABELS[locale][tr.prevQuad] ?? tr.prevQuad}
                            </span>
                            {" → "}
                            <span style={{ color: quadColor }}>
                              {QUADRANT_LABELS[locale][tr.currQuad] ?? tr.currQuad}
                            </span>
                          </span>
                        ) : (
                          <span className="text-[var(--text-muted)]">{tx.steadyLabel}</span>
                        )}
                      </td>
                      <td className="tabular-nums whitespace-nowrap px-2 py-2.5 text-[var(--text-primary)]">
                        {sec.rs_ratio.toFixed(2)}
                      </td>
                      <td className="tabular-nums whitespace-nowrap px-2 py-2.5 text-[var(--text-primary)]">
                        {sec.rs_momentum.toFixed(2)}
                      </td>
                      <td className={`tabular-nums whitespace-nowrap px-2 py-2.5 font-medium ${pctTone(sec.rel_1m_pct)}`}>
                        {formatPct(sec.rel_1m_pct)}
                      </td>
                      <td className={`tabular-nums whitespace-nowrap px-2 py-2.5 font-medium ${pctTone(sec.rel_3m_pct)}`}>
                        {formatPct(sec.rel_3m_pct)}
                      </td>
                      <td className={`tabular-nums whitespace-nowrap px-2 py-2.5 font-medium ${pctTone(sec.rel_ytd_pct)}`}>
                        {formatPct(sec.rel_ytd_pct)}
                      </td>
                      {onAddToPortfolio && (
                        <td className="whitespace-nowrap pl-2 py-2 text-right">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onAddToPortfolio(sec.ticker);
                            }}
                            className="inline-flex items-center gap-0.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-2 py-0.5 text-[13px] text-[var(--accent)] transition-colors duration-150 hover:bg-[var(--bg-elevated)]"
                          >
                            {tx.addShort}
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 lg:col-span-5">
          <div>
            <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-[var(--text-primary)]">{t.corrTitle}</h2>
                <p className="text-[13px] text-[var(--text-secondary)]">
                  {corrLabel} ·{" "}
                  <span className="tabular-nums">{corrView.sample_days.toLocaleString()}</span>{" "}
                  {t.corrSubSuffix}
                </p>
              </div>
              <div className="inline-flex rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] p-0.5 text-[13px]">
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
                      corrWindow === opt.key
                        ? "bg-[var(--bg-elevated)] font-medium text-[var(--text-primary)]"
                        : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <EChartBox
              option={corrOption}
              height={340}
              theme={theme}
              exportName={`beta-atlas-corr-${corrWindow}`}
              exportLabel={tx.exportCorrPng}
            />
          </div>

          {/* 關鍵跨資產配對讀數摘要條（直接取自 corrView.matrix） */}
          <div className="mt-3 border-t border-[var(--border-subtle)] pt-3">
            <div className="mb-2 text-[13px] font-medium text-[var(--text-secondary)]">
              {tx.corrInsightTitle}
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {corrPairInsights.map((item) => (
                <div
                  key={item.key}
                  className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2"
                >
                  <div className="text-[13px] leading-snug text-[var(--text-muted)]">
                    {item.label}
                  </div>
                  <div className="tabular-nums mt-0.5 text-sm font-semibold text-[var(--text-primary)]">
                    {item.val !== null
                      ? `${(Math.abs(item.val) < 0.005 ? 0 : item.val) > 0 ? "+" : ""}${(Math.abs(item.val) < 0.005 ? 0 : item.val).toFixed(2)}`
                      : "—"}
                  </div>
                  <div className={`mt-0.5 text-[13px] font-medium leading-snug ${item.tone}`}>
                    {item.tag}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
