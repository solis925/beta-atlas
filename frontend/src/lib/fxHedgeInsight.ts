import type { Locale } from "./i18n";
import type { UniversePricesPayload } from "./types";

export type FxHedgePairKey = "jp" | "eafe";

export interface FxHedgePair {
  hedged: string;
  unhedged: string;
  pairKey: FxHedgePairKey;
}

export interface FxHedgeCopy {
  title: string;
  cumLabel: string;
  cagrLabel: string;
  volLabel: string;
  sub: string;
}

export interface FxHedgeInsight {
  pair: FxHedgePair;
  startDate: string;
  endDate: string;
  years: number;
  cumSpreadPct: number;
  cagrSpreadPct: number;
  volDiffPct: number;
}

export const FX_HEDGE_PAIRS: readonly FxHedgePair[] = [
  { hedged: "DXJ", unhedged: "EWJ", pairKey: "jp" },
  { hedged: "HEFA", unhedged: "EFA", pairKey: "eafe" },
] as const;

export const FX_HEDGE_COPY: Record<FxHedgePairKey, Record<Locale, FxHedgeCopy>> = {
  jp: {
    "zh-TW": {
      title: "日圓匯率對沖實證對照（DXJ vs EWJ）",
      cumLabel: "累計超額 (DXJ−EWJ)",
      cagrLabel: "年化超額",
      volLabel: "年化波動差",
      sub: "共同區間實測：日圓對沖 vs 未對沖日本股票 ETF",
    },
    "zh-CN": {
      title: "日元汇率对冲实证对照（DXJ vs EWJ）",
      cumLabel: "累计超额 (DXJ−EWJ)",
      cagrLabel: "年化超额",
      volLabel: "年化波动差",
      sub: "共同区间实测：日元对冲 vs 未对冲日本股票 ETF",
    },
    en: {
      title: "JPY FX-Hedge Comparison (DXJ vs EWJ)",
      cumLabel: "Cum. Spread (DXJ−EWJ)",
      cagrLabel: "Ann. Spread",
      volLabel: "Ann. Vol Diff",
      sub: "Common history: currency-hedged vs unhedged Japan equity",
    },
  },
  eafe: {
    "zh-TW": {
      title: "已開發市場匯率對沖實證對照（HEFA vs EFA）",
      cumLabel: "累計超額 (HEFA−EFA)",
      cagrLabel: "年化超額",
      volLabel: "年化波動差",
      sub: "共同區間實測：匯率對沖 vs 未對沖已開發市場股票 ETF",
    },
    "zh-CN": {
      title: "发达市场汇率对冲实证对照（HEFA vs EFA）",
      cumLabel: "累计超额 (HEFA−EFA)",
      cagrLabel: "年化超额",
      volLabel: "年化波动差",
      sub: "共同区间实测：汇率对冲 vs 未对冲发达市场股票 ETF",
    },
    en: {
      title: "Developed Markets FX-Hedge Comparison (HEFA vs EFA)",
      cumLabel: "Cum. Spread (HEFA−EFA)",
      cagrLabel: "Ann. Spread",
      volLabel: "Ann. Vol Diff",
      sub: "Common history: currency-hedged vs unhedged developed markets equity",
    },
  },
};

export function getFxHedgePair(ticker: string): FxHedgePair | null {
  const norm = ticker.trim().toUpperCase();
  if (!norm) return null;
  return (
    FX_HEDGE_PAIRS.find((p) => p.hedged === norm || p.unhedged === norm) ?? null
  );
}

export function computeFxHedgeInsight(
  pricesData: UniversePricesPayload | null,
  ticker: string
): FxHedgeInsight | null {
  if (!pricesData) return null;
  const pair = getFxHedgePair(ticker);
  if (!pair) return null;
  const hedgedSeries = pricesData.series[pair.hedged];
  const unhedgedSeries = pricesData.series[pair.unhedged];
  if (!hedgedSeries || !unhedgedSeries) return null;

  const n = Math.min(pricesData.dates.length, hedgedSeries.length, unhedgedSeries.length);
  let startIdx = -1;
  let endIdx = -1;
  for (let i = 0; i < n; i++) {
    const a = hedgedSeries[i];
    const b = unhedgedSeries[i];
    if (a !== null && b !== null && a > 0 && b > 0) {
      if (startIdx < 0) startIdx = i;
      endIdx = i;
    }
  }
  if (startIdx < 0 || endIdx - startIdx < 60) return null;

  const hedgedStart = hedgedSeries[startIdx]!;
  const hedgedEnd = hedgedSeries[endIdx]!;
  const unhedgedStart = unhedgedSeries[startIdx]!;
  const unhedgedEnd = unhedgedSeries[endIdx]!;
  const hedgedCum = (hedgedEnd / hedgedStart - 1) * 100;
  const unhedgedCum = (unhedgedEnd / unhedgedStart - 1) * 100;
  const years = (endIdx - startIdx) / 252;
  const hedgedCagr = (Math.pow(hedgedEnd / hedgedStart, 1 / years) - 1) * 100;
  const unhedgedCagr = (Math.pow(unhedgedEnd / unhedgedStart, 1 / years) - 1) * 100;

  let prevA = hedgedStart;
  let prevB = unhedgedStart;
  let sumA = 0;
  let sumB = 0;
  let cnt = 0;
  const rA: number[] = [];
  const rB: number[] = [];
  for (let i = startIdx + 1; i <= endIdx; i++) {
    const a = hedgedSeries[i];
    const b = unhedgedSeries[i];
    if (a !== null && b !== null && a > 0 && b > 0) {
      const ra = a / prevA - 1;
      const rb = b / prevB - 1;
      rA.push(ra);
      rB.push(rb);
      sumA += ra;
      sumB += rb;
      cnt += 1;
      prevA = a;
      prevB = b;
    }
  }
  if (cnt < 2) return null;

  const mA = sumA / cnt;
  const mB = sumB / cnt;
  const varA = rA.reduce((acc, v) => acc + (v - mA) ** 2, 0) / (cnt - 1);
  const varB = rB.reduce((acc, v) => acc + (v - mB) ** 2, 0) / (cnt - 1);
  const volA = Math.sqrt(varA * 252) * 100;
  const volB = Math.sqrt(varB * 252) * 100;

  return {
    pair,
    startDate: pricesData.dates[startIdx],
    endDate: pricesData.dates[endIdx],
    years: Number(years.toFixed(1)),
    cumSpreadPct: Number((hedgedCum - unhedgedCum).toFixed(1)),
    cagrSpreadPct: Number((hedgedCagr - unhedgedCagr).toFixed(2)),
    volDiffPct: Number((volA - volB).toFixed(2)),
  };
}
