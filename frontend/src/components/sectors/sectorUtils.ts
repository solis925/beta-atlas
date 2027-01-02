import type { ChartPalette } from "@/lib/theme";
import type { SectorRrgItem } from "@/lib/types";

export type QuadrantKey = "Leading" | "Weakening" | "Lagging" | "Improving";
export type SortKey = "rs_ratio" | "rs_momentum" | "rel_1m_pct" | "rel_3m_pct" | "rel_ytd_pct";
export type RelWindow = 20 | 40 | 60;

export const QUADRANT_ORDER: readonly QuadrantKey[] = [
  "Leading",
  "Improving",
  "Weakening",
  "Lagging",
];

export const SECTOR_ORDER = [
  "XLK", "XLF", "XLE", "XLV", "XLI", "XLP", "XLY", "XLU", "XLB", "XLRE", "XLC",
] as const;

export const CYCLICAL_SECTORS = new Set(["XLK", "XLF", "XLE", "XLI", "XLY", "XLB", "XLC"]);
export const DEFENSIVE_SECTORS = new Set(["XLV", "XLP", "XLU", "XLRE"]);

export interface SectorStepSnapshot {
  rsRatio: number;
  rsMomentum: number;
  quadrant: QuadrantKey;
  prevQuad: QuadrantKey;
  shifted: boolean;
  dRatio: number;
  dMom: number;
  weeksInQuadrant: number;
  headingDeg: number | null;
  radius: number;
}

export function getSectorColor(ticker: string, palette: ChartPalette): string {
  const idx = SECTOR_ORDER.indexOf(ticker as (typeof SECTOR_ORDER)[number]);
  return palette.seriesColors[(idx >= 0 ? idx : 0) % palette.seriesColors.length];
}

export function getQuadrantColor(quadrant: string, palette: ChartPalette): string {
  if (quadrant === "Leading") return palette.quadrants.leading;
  if (quadrant === "Weakening") return palette.quadrants.weakening;
  if (quadrant === "Lagging") return palette.quadrants.lagging;
  if (quadrant === "Improving") return palette.quadrants.improving;
  return palette.neutral;
}

export function getQuadrantFromCoords(rsRatio: number, rsMomentum: number): QuadrantKey {
  if (rsRatio >= 100 && rsMomentum >= 100) return "Leading";
  if (rsRatio >= 100 && rsMomentum < 100) return "Weakening";
  if (rsRatio < 100 && rsMomentum < 100) return "Lagging";
  return "Improving";
}

export function clampTrailDate(rawDate: string | undefined, asOf: string): string {
  if (!rawDate) return asOf;
  return rawDate > asOf ? asOf : rawDate;
}

export function formatSignedPct(val: number | null, digits = 2): string {
  if (val === null || !Number.isFinite(val)) return "—";
  const threshold = Math.pow(10, -digits) / 2;
  const safe = Math.abs(val) < threshold ? 0 : val;
  return `${safe > 0 ? "+" : ""}${safe.toFixed(digits)}%`;
}

export function csvEscapeText(raw: string): string {
  const guarded = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${guarded.replace(/"/g, '""')}"`;
}

export function sliceAndRebaseCurve(dates: string[], values: number[], windowDays: number) {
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

/** 取得最長 trail 中對應步進週的安全日期（不再寫死 sectors[0]） */
export function getLongestTrailDate(
  sectors: SectorRrgItem[],
  endStep: number,
  asOf: string
): string {
  let longest = sectors[0]?.trail ?? [];
  for (const s of sectors) {
    if (s.trail.length > longest.length) longest = s.trail;
  }
  if (longest.length === 0) return asOf;
  const idx = Math.max(0, Math.min(endStep - 1, longest.length - 1));
  return clampTrailDate(longest[idx]?.date, asOf);
}

/** 依目前時間軸步驟（最新或回放）計算單一板塊完整快照與 RRG 進階指標 */
export function computeStepSnapshot(
  sec: SectorRrgItem,
  endStep: number,
  maxSteps: number,
  isLatestStep: boolean
): SectorStepSnapshot {
  const trail = sec.trail;
  const len = trail.length;
  // 以尾端對齊：若該板塊 trail 略短，計算相對尾端位移
  const stepsFromEnd = Math.max(0, maxSteps - endStep);
  const currIdx = Math.max(0, Math.min(len - 1, len - 1 - stepsFromEnd));
  const prevIdx = Math.max(0, currIdx - 1);
  const currPt = trail[currIdx];
  const prevPt = trail[prevIdx] ?? currPt;

  const rsRatio = isLatestStep ? sec.rs_ratio : (currPt?.rs_ratio ?? sec.rs_ratio);
  const rsMomentum = isLatestStep ? sec.rs_momentum : (currPt?.rs_momentum ?? sec.rs_momentum);
  const quadrant: QuadrantKey =
    isLatestStep && sec.quadrant !== "Neutral"
      ? sec.quadrant
      : getQuadrantFromCoords(rsRatio, rsMomentum);
  const prevQuad = prevPt
    ? getQuadrantFromCoords(prevPt.rs_ratio, prevPt.rs_momentum)
    : quadrant;

  const dRatio = currPt && prevPt ? currPt.rs_ratio - prevPt.rs_ratio : 0;
  const dMom = currPt && prevPt ? currPt.rs_momentum - prevPt.rs_momentum : 0;

  let weeksInQuadrant = 1;
  if (isLatestStep && typeof sec.weeks_in_quadrant === "number" && sec.weeks_in_quadrant > 0) {
    weeksInQuadrant = sec.weeks_in_quadrant;
  } else if (len > 0) {
    let count = 0;
    for (let i = currIdx; i >= 0; i--) {
      if (getQuadrantFromCoords(trail[i].rs_ratio, trail[i].rs_momentum) === quadrant) {
        count += 1;
      } else {
        break;
      }
    }
    weeksInQuadrant = Math.max(1, count);
  }

  let headingDeg: number | null = null;
  if (isLatestStep && typeof sec.heading_deg === "number" && Number.isFinite(sec.heading_deg)) {
    headingDeg = sec.heading_deg;
  } else if (Math.abs(dRatio) > 1e-6 || Math.abs(dMom) > 1e-6) {
    const rawDeg = (Math.atan2(dMom, dRatio) * 180) / Math.PI;
    headingDeg = Number(((rawDeg + 360) % 360).toFixed(1));
  }

  const radius =
    isLatestStep && typeof sec.distance_from_center === "number" && Number.isFinite(sec.distance_from_center)
      ? sec.distance_from_center
      : Number(Math.hypot(rsRatio - 100, rsMomentum - 100).toFixed(2));

  return {
    rsRatio,
    rsMomentum,
    quadrant,
    prevQuad,
    shifted: prevQuad !== quadrant,
    dRatio,
    dMom,
    weeksInQuadrant,
    headingDeg,
    radius,
  };
}

/** 計算對稱且為 2 的倍數的 RRG 軸邊界，徹底避免 104 / 104.5 頂端擠疊 */
export function computeEvenAxisBounds(minVal: number, maxVal: number): {
  min: number;
  max: number;
  interval: number;
} {
  const distLo = Math.max(1.2, 100 - minVal);
  const distHi = Math.max(1.2, maxVal - 100);
  const rawLo = minVal - Math.max(0.7, (maxVal - minVal) * 0.16);
  const rawHi = maxVal + Math.max(0.7, (maxVal - minVal) * 0.16);
  const minEven = Math.min(98, Math.floor(rawLo / 2) * 2);
  const maxEven = Math.max(102, Math.ceil(rawHi / 2) * 2);
  const span = maxEven - minEven;
  // 若範圍過大（例如 >14）採間隔 4，否則固定間隔 2，確保刻度整潔不擁擠
  const interval = span > 14 ? 4 : 2;
  const alignedMin = Math.min(100 - interval, Math.floor(minEven / interval) * interval);
  const alignedMax = Math.max(100 + interval, Math.ceil(maxEven / interval) * interval);
  // 確保至少包含 (100 - distLo) 與 (100 + distHi) 的呼吸空間
  const finalMin = alignedMin > 100 - distLo ? alignedMin - interval : alignedMin;
  const finalMax = alignedMax < 100 + distHi ? alignedMax + interval : alignedMax;
  return { min: finalMin, max: finalMax, interval };
}

/** 2D 排斥位移算法：避免 RRG 節點標籤彼此重疊或壓住 100 十字軸線 */
export function computeRrgLabelOffsets(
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
