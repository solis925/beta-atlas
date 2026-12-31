import type { Locale } from "./i18n";
import { STRESS_SCENARIO_LABELS } from "./i18n";
import type { SentimentHistoryPoint, UniversePricesPayload } from "./types";

export interface PortfolioHolding {
  ticker: string;
  weight: number; // raw positive number; engine normalizes to sum=1
}

export type RebalanceMode = "monthly" | "quarterly" | "buy_and_hold";
export type BenchmarkKey = "SPY" | "QQQ" | "CLASSIC_60_40";

export interface RiskContributionItem {
  ticker: string;
  weightPct: number;
  riskContributionPct: number;
}

export interface StressScenarioResult {
  id: string;
  name: string;
  period: string;
  startDate: string;
  endDate: string;
  applicable: boolean;
  coveredWeightPct: number;
  excludedTickers: { ticker: string; firstDate: string | null }[];
  portfolioReturnPct: number | null;
  benchmarkReturnPct: number | null;
  maxDrawdownPct: number | null;
}

export interface PortfolioRegimeRow {
  bucket: string;
  days: number;
  annReturnPct: number | null;
  annVolPct: number | null;
  winRatePct: number | null;
}

export interface RollingWindowStat {
  horizonLabel: string;
  windowsCount: number;
  winRatePct: number | null;
  medianReturnPct: number | null;
  worstReturnPct: number | null;
  bestReturnPct: number | null;
}

export interface FrontierPoint {
  volPct: number;
  retPct: number;
  sharpe: number;
  weights: number[];
}

export interface PortfolioAnalysisResult {
  dates: string[];
  portfolioEquity: number[]; // normalized to 100 at start
  benchmarkEquity: number[];
  portfolioDrawdownPct: number[];
  benchmarkDrawdownPct: number[];
  normalizedWeights: { ticker: string; weight: number }[];
  cagrPct: number;
  annVolPct: number;
  sharpe: number;
  sortino: number;
  calmar: number;
  maxDrawdownPct: number;
  maxUnderwaterDays: number;
  var95Pct: number;
  cvar95Pct: number;
  var99Pct: number;
  cvar99Pct: number;
  paramVar95Pct: number;
  excessReturnAnnPct: number;
  trackingErrorPct: number;
  informationRatio: number;
  beta: number;
  annAlphaPct: number;
  upCapturePct: number;
  downCapturePct: number;
  annualizedTurnoverPct: number;
  totalCostDragPct: number;
  txCostBps: number;
  useShrinkage: boolean;
  shrinkageIntensity: number;
  benchmarkCagrPct: number;
  benchmarkMaxDrawdownPct: number;
  monthlyHeatmap: { year: number; months: (number | null)[]; ytd: number | null }[];
  riskContributions: RiskContributionItem[];
  stressTests: StressScenarioResult[];
  regimeAttribution: {
    sampleDays: number;
    rows: PortfolioRegimeRow[];
  };
  rollingStats: RollingWindowStat[];
  frontier: {
    tickers: string[];
    cloud: FrontierPoint[];
    currentPoint: FrontierPoint;
    maxSharpePoint: FrontierPoint;
    minVolPoint: FrontierPoint;
  } | null;
  commonStartDate: string;
  endDate: string;
  tradingDays: number;
}

const STRESS_WINDOWS = [
  {
    id: "gfc_2008",
    name: "2008 Global Financial Crisis",
    period: "2008-09 – 2009-03",
    startDate: "2008-09-02",
    endDate: "2009-03-09",
  },
  {
    id: "covid_2020",
    name: "2020 COVID-19 Liquidity Shock",
    period: "2020-02 – 2020-03",
    startDate: "2020-02-19",
    endDate: "2020-03-23",
  },
  {
    id: "rate_hike_2022",
    name: "2022 Rate-Hike Bear Market",
    period: "2022-01 – 2022-10",
    startDate: "2022-01-03",
    endDate: "2022-10-12",
  },
];

const REGIME_ORDER = ["extreme fear", "fear", "neutral", "greed", "extreme greed"];

export function normalizeHoldings(holdings: PortfolioHolding[]): { ticker: string; weight: number }[] {
  const merged = new Map<string, number>();
  for (const h of holdings) {
    const t = h.ticker.trim().toUpperCase();
    if (!t || !Number.isFinite(h.weight) || h.weight <= 0) continue;
    merged.set(t, (merged.get(t) ?? 0) + h.weight);
  }
  const total = Array.from(merged.values()).reduce((acc, v) => acc + v, 0);
  if (total <= 0) return [];
  return Array.from(merged.entries()).map(([ticker, w]) => ({
    ticker,
    weight: w / total,
  }));
}

export function computeDailyReturnsFromPrices(prices: number[]): number[] {
  const out: number[] = [];
  for (let i = 1; i < prices.length; i++) {
    const prev = prices[i - 1];
    const curr = prices[i];
    out.push(prev > 0 ? curr / prev - 1 : 0);
  }
  return out;
}

export function simulatePortfolioReturnsWithStats(
  assetDailyReturns: number[][], // [assetIdx][dayIdx]
  weights: number[],
  datesAfterDay0: string[],
  mode: RebalanceMode,
  txCostBps: number = 0
): { returns: number[]; annualizedTurnoverPct: number; totalCostDragPct: number } {
  const nAssets = assetDailyReturns.length;
  const nDays = datesAfterDay0.length;
  if (nAssets === 0 || nDays === 0) {
    return { returns: [], annualizedTurnoverPct: 0, totalCostDragPct: 0 };
  }

  const periodKey = (d: string) =>
    mode === "quarterly"
      ? `${d.slice(0, 4)}-Q${Math.floor((Number(d.slice(5, 7)) - 1) / 3) + 1}`
      : d.slice(0, 7);

  const portReturns = new Array<number>(nDays);
  let curWeights = [...weights];
  let prevPeriod = periodKey(datesAfterDay0[0]);
  let totalOneWayTurnover = 0;
  let totalCostDrag = 0;
  const costRate = Math.max(0, txCostBps) / 10000;

  for (let d = 0; d < nDays; d++) {
    let dayCost = 0;
    const curPeriod = periodKey(datesAfterDay0[d]);
    if (mode !== "buy_and_hold" && curPeriod !== prevPeriod) {
      let absDiff = 0;
      for (let i = 0; i < nAssets; i++) absDiff += Math.abs(weights[i] - curWeights[i]);
      const oneWay = 0.5 * absDiff;
      totalOneWayTurnover += oneWay;
      dayCost = oneWay * costRate;
      totalCostDrag += dayCost;
      curWeights = [...weights];
      prevPeriod = curPeriod;
    }

    let dayRet = 0;
    const nextValues = new Array<number>(nAssets);
    let totalNext = 0;
    for (let i = 0; i < nAssets; i++) {
      const r = assetDailyReturns[i][d];
      dayRet += curWeights[i] * r;
      const v = curWeights[i] * (1 + r);
      nextValues[i] = v;
      totalNext += v;
    }
    portReturns[d] = dayRet - dayCost;

    if (totalNext > 0) {
      for (let i = 0; i < nAssets; i++) {
        curWeights[i] = nextValues[i] / totalNext;
      }
    }
  }
  const years = nDays / 252;
  return {
    returns: portReturns,
    annualizedTurnoverPct: years > 0 ? (totalOneWayTurnover / years) * 100 : 0,
    totalCostDragPct: totalCostDrag * 100,
  };
}

export function simulatePortfolioReturns(
  assetDailyReturns: number[][],
  weights: number[],
  datesAfterDay0: string[],
  mode: RebalanceMode
): number[] {
  return simulatePortfolioReturnsWithStats(assetDailyReturns, weights, datesAfterDay0, mode, 0).returns;
}

export function equityAndDrawdown(dailyReturns: number[]): {
  equity: number[];
  drawdownPct: number[];
  maxDrawdownPct: number;
  maxUnderwaterDays: number;
} {
  const equity = new Array<number>(dailyReturns.length + 1);
  const drawdownPct = new Array<number>(dailyReturns.length + 1);
  equity[0] = 100;
  drawdownPct[0] = 0;

  let peak = 100;
  let maxDd = 0;
  let underwater = 0;
  let maxUnderwater = 0;

  for (let i = 0; i < dailyReturns.length; i++) {
    const val = equity[i] * (1 + dailyReturns[i]);
    equity[i + 1] = val;
    if (val >= peak) {
      peak = val;
      underwater = 0;
    } else {
      underwater += 1;
      if (underwater > maxUnderwater) maxUnderwater = underwater;
    }
    const dd = peak > 0 ? ((val / peak) - 1) * 100 : 0;
    drawdownPct[i + 1] = dd;
    if (dd < maxDd) maxDd = dd;
  }

  return {
    equity,
    drawdownPct,
    maxDrawdownPct: maxDd,
    maxUnderwaterDays: maxUnderwater,
  };
}

export function mean(arr: number[]): number {
  if (arr.length === 0) return 0;
  let s = 0;
  for (const x of arr) s += x;
  return s / arr.length;
}

export function stdSample(arr: number[]): number {
  if (arr.length < 2) return 0;
  const m = mean(arr);
  let ss = 0;
  for (const x of arr) {
    const d = x - m;
    ss += d * d;
  }
  return Math.sqrt(ss / (arr.length - 1));
}

export function computeVaRAndCVaR(dailyReturns: number[], alpha: number): { varPct: number; cvarPct: number } {
  if (dailyReturns.length === 0) return { varPct: 0, cvarPct: 0 };
  const sorted = [...dailyReturns].sort((a, b) => a - b);
  const idx = Math.max(0, Math.min(sorted.length - 1, Math.floor(alpha * sorted.length)));
  const varVal = sorted[idx];
  const tail = sorted.slice(0, idx + 1);
  const cvarVal = mean(tail);
  return { varPct: varVal * 100, cvarPct: cvarVal * 100 };
}

export function computeCovarianceMatrix(
  assetDailyReturns: number[][],
  useShrinkage: boolean = false
): { cov: number[][]; intensity: number } {
  const k = assetDailyReturns.length;
  const n = k > 0 ? assetDailyReturns[0].length : 0;
  const cov: number[][] = Array.from({ length: k }, () => new Array<number>(k).fill(0));
  if (k === 0 || n < 2) return { cov, intensity: 0 };

  const means = assetDailyReturns.map((r) => mean(r));
  for (let i = 0; i < k; i++) {
    for (let j = i; j < k; j++) {
      let s = 0;
      for (let t = 0; t < n; t++) {
        s += (assetDailyReturns[i][t] - means[i]) * (assetDailyReturns[j][t] - means[j]);
      }
      const c = s / (n - 1);
      cov[i][j] = c;
      cov[j][i] = c;
    }
  }
  if (!useShrinkage || k < 2 || n < 5) return { cov, intensity: 0 };

  // Ledoit-Wolf (2004) constant-correlation shrinkage target
  const stds = Array.from({ length: k }, (_, i) => Math.sqrt(Math.max(1e-18, cov[i][i])));
  let rSum = 0;
  let pairs = 0;
  for (let i = 0; i < k; i++) {
    for (let j = i + 1; j < k; j++) {
      rSum += cov[i][j] / (stds[i] * stds[j]);
      pairs += 1;
    }
  }
  const rBar = pairs > 0 ? rSum / pairs : 0;
  const target: number[][] = Array.from({ length: k }, (_, i) =>
    Array.from({ length: k }, (_, j) => (i === j ? cov[i][i] : rBar * stds[i] * stds[j]))
  );

  // Estimate shrinkage intensity delta using sample variance of cov entries
  let piHat = 0;
  for (let i = 0; i < k; i++) {
    for (let j = 0; j < k; j++) {
      let sumSq = 0;
      for (let t = 0; t < n; t++) {
        const prod = (assetDailyReturns[i][t] - means[i]) * (assetDailyReturns[j][t] - means[j]);
        const d = prod - cov[i][j];
        sumSq += d * d;
      }
      piHat += sumSq / n;
    }
  }
  let gammaHat = 0;
  for (let i = 0; i < k; i++) {
    for (let j = 0; j < k; j++) {
      const d = target[i][j] - cov[i][j];
      gammaHat += d * d;
    }
  }
  const delta = gammaHat > 1e-18 ? Math.max(0, Math.min(1, piHat / (n * gammaHat))) : 0;
  const shrunk: number[][] = Array.from({ length: k }, (_, i) =>
    Array.from({ length: k }, (_, j) => delta * target[i][j] + (1 - delta) * cov[i][j])
  );
  return { cov: shrunk, intensity: delta };
}

export function computeBenchmarkAttribution(
  portReturns: number[],
  benchReturns: number[],
  dailyRf: number = 0
): { beta: number; annAlphaPct: number; upCapturePct: number; downCapturePct: number } {
  const n = Math.min(portReturns.length, benchReturns.length);
  if (n < 2) return { beta: 0, annAlphaPct: 0, upCapturePct: 0, downCapturePct: 0 };

  const pMean = mean(portReturns.slice(0, n));
  const bMean = mean(benchReturns.slice(0, n));
  let covPB = 0;
  let varB = 0;
  let sumUpP = 0;
  let sumUpB = 0;
  let sumDownP = 0;
  let sumDownB = 0;
  let upDays = 0;
  let downDays = 0;

  for (let i = 0; i < n; i++) {
    const dp = portReturns[i] - pMean;
    const db = benchReturns[i] - bMean;
    covPB += dp * db;
    varB += db * db;
    if (benchReturns[i] > 0) {
      sumUpP += portReturns[i];
      sumUpB += benchReturns[i];
      upDays += 1;
    } else if (benchReturns[i] < 0) {
      sumDownP += portReturns[i];
      sumDownB += benchReturns[i];
      downDays += 1;
    }
  }
  const beta = varB > 1e-16 ? covPB / varB : 0;
  const annAlpha = (pMean - dailyRf - beta * (bMean - dailyRf)) * 252;
  const upCapture = upDays > 0 && Math.abs(sumUpB) > 1e-12 ? (sumUpP / sumUpB) * 100 : 0;
  const downCapture = downDays > 0 && Math.abs(sumDownB) > 1e-12 ? (sumDownP / sumDownB) * 100 : 0;
  return {
    beta: Number(beta.toFixed(2)),
    annAlphaPct: Number((annAlpha * 100).toFixed(2)),
    upCapturePct: Number(upCapture.toFixed(1)),
    downCapturePct: Number(downCapture.toFixed(1)),
  };
}

export function computeRiskContributions(
  assetDailyReturns: number[][],
  weights: number[],
  tickers: string[],
  useShrinkage: boolean = false
): RiskContributionItem[] {
  const k = tickers.length;
  if (k === 0 || assetDailyReturns[0].length < 2) {
    return tickers.map((t, i) => ({
      ticker: t,
      weightPct: weights[i] * 100,
      riskContributionPct: weights[i] * 100,
    }));
  }

  const { cov } = computeCovarianceMatrix(assetDailyReturns, useShrinkage);

  // Sigma * w
  const sigmaW = new Array<number>(k).fill(0);
  let portVar = 0;
  for (let i = 0; i < k; i++) {
    let sw = 0;
    for (let j = 0; j < k; j++) {
      sw += cov[i][j] * weights[j];
    }
    sigmaW[i] = sw;
    portVar += weights[i] * sw;
  }

  if (portVar <= 1e-16) {
    return tickers.map((t, i) => ({
      ticker: t,
      weightPct: weights[i] * 100,
      riskContributionPct: weights[i] * 100,
    }));
  }

  return tickers.map((t, i) => ({
    ticker: t,
    weightPct: weights[i] * 100,
    riskContributionPct: ((weights[i] * sigmaW[i]) / portVar) * 100,
  }));
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function computeEfficientFrontier(
  assetDailyReturns: number[][],
  currentWeights: number[],
  tickers: string[],
  riskFreeRate: number,
  useShrinkage: boolean = false
): PortfolioAnalysisResult["frontier"] {
  const k = tickers.length;
  if (k < 2 || k > 12 || assetDailyReturns[0].length < 20) return null;

  const meanDaily = assetDailyReturns.map((r) => mean(r));
  const annMean = meanDaily.map((m) => m * 252);

  const { cov } = computeCovarianceMatrix(assetDailyReturns, useShrinkage);
  const covAnn: number[][] = cov.map((row) => row.map((v) => v * 252));

  const evalWeights = (w: number[]): FrontierPoint => {
    let ret = 0;
    let variance = 0;
    for (let i = 0; i < k; i++) {
      ret += w[i] * annMean[i];
      for (let j = 0; j < k; j++) {
        variance += w[i] * w[j] * covAnn[i][j];
      }
    }
    const vol = Math.sqrt(Math.max(0, variance));
    const sharpe = vol > 1e-8 ? (ret - riskFreeRate) / vol : 0;
    return {
      volPct: Number((vol * 100).toFixed(2)),
      retPct: Number((ret * 100).toFixed(2)),
      sharpe: Number(sharpe.toFixed(3)),
      weights: w.map((x) => Number(x.toFixed(4))),
    };
  };

  const rand = mulberry32(20261205);
  const cloud: FrontierPoint[] = [];
  const currentPoint = evalWeights(currentWeights);
  let maxSharpePoint = currentPoint;
  let minVolPoint = currentPoint;

  // Seed with single-asset corners + random Dirichlet weights
  for (let c = 0; c < k; c++) {
    const corner = new Array<number>(k).fill(0);
    corner[c] = 1;
    const pt = evalWeights(corner);
    cloud.push(pt);
    if (pt.sharpe > maxSharpePoint.sharpe) maxSharpePoint = pt;
    if (pt.volPct < minVolPoint.volPct) minVolPoint = pt;
  }

  const samples = 2400;
  for (let s = 0; s < samples; s++) {
    const raw = new Array<number>(k);
    let sum = 0;
    for (let i = 0; i < k; i++) {
      // Exponential(1) sample -> Dirichlet(1,...,1) uniform over simplex
      const u = Math.max(1e-12, rand());
      const g = -Math.log(u);
      raw[i] = g;
      sum += g;
    }
    for (let i = 0; i < k; i++) raw[i] /= sum;
    const pt = evalWeights(raw);
    cloud.push(pt);
    if (pt.sharpe > maxSharpePoint.sharpe) maxSharpePoint = pt;
    if (pt.volPct < minVolPoint.volPct) minVolPoint = pt;
  }

  return { tickers, cloud, currentPoint, maxSharpePoint, minVolPoint };
}

function computeBenchmarkReturns(
  pricesData: UniversePricesPayload,
  startIdx: number,
  endIdx: number,
  benchmarkKey: BenchmarkKey,
  rebalanceMode: RebalanceMode
): number[] {
  const datesSlice = pricesData.dates.slice(startIdx + 1, endIdx + 1);
  const sliceRange = (ticker: string): number[] => {
    const raw = pricesData.series[ticker];
    if (!raw) return new Array(datesSlice.length).fill(0);
    const sub: number[] = [];
    for (let idx = startIdx; idx <= endIdx; idx++) {
      const v = raw[idx];
      sub.push(v ?? (sub.length > 0 ? sub[sub.length - 1] : 100));
    }
    return computeDailyReturnsFromPrices(sub);
  };

  if (benchmarkKey === "CLASSIC_60_40") {
    const spyR = sliceRange("SPY");
    const iefR = sliceRange("IEF");
    return simulatePortfolioReturns([spyR, iefR], [0.6, 0.4], datesSlice, rebalanceMode);
  }
  return sliceRange(benchmarkKey);
}

function buildMonthlyHeatmap(dates: string[], dailyReturns: number[]) {
  const yearMonthMap = new Map<number, Map<number, number>>();
  for (let i = 0; i < dailyReturns.length; i++) {
    const dStr = dates[i + 1];
    const year = Number(dStr.slice(0, 4));
    const month = Number(dStr.slice(5, 7)) - 1;
    let mMap = yearMonthMap.get(year);
    if (!mMap) {
      mMap = new Map<number, number>();
      yearMonthMap.set(year, mMap);
    }
    const prev = mMap.get(month) ?? 1;
    mMap.set(month, prev * (1 + dailyReturns[i]));
  }

  const years = Array.from(yearMonthMap.keys()).sort((a, b) => b - a);
  return years.map((year) => {
    const mMap = yearMonthMap.get(year)!;
    const months: (number | null)[] = new Array(12).fill(null);
    let ytdCompound = 1;
    for (let m = 0; m < 12; m++) {
      const factor = mMap.get(m);
      if (factor !== undefined) {
        months[m] = Number(((factor - 1) * 100).toFixed(2));
        ytdCompound *= factor;
      }
    }
    return {
      year,
      months,
      ytd: Number(((ytdCompound - 1) * 100).toFixed(2)),
    };
  });
}

function computeRollingWindowStat(dailyReturns: number[], windowDays: number, horizonLabel: string): RollingWindowStat {
  if (dailyReturns.length < windowDays) {
    return {
      horizonLabel,
      windowsCount: 0,
      winRatePct: null,
      medianReturnPct: null,
      worstReturnPct: null,
      bestReturnPct: null,
    };
  }
  const cumLog = new Array<number>(dailyReturns.length + 1);
  cumLog[0] = 0;
  for (let i = 0; i < dailyReturns.length; i++) {
    cumLog[i + 1] = cumLog[i] + Math.log(Math.max(1e-9, 1 + dailyReturns[i]));
  }
  const rets: number[] = [];
  for (let i = windowDays; i < cumLog.length; i++) {
    rets.push((Math.exp(cumLog[i] - cumLog[i - windowDays]) - 1) * 100);
  }
  const sorted = [...rets].sort((a, b) => a - b);
  const wins = rets.filter((r) => r > 0).length;
  const mid = Math.floor(sorted.length / 2);
  const medianVal = sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;

  return {
    horizonLabel,
    windowsCount: rets.length,
    winRatePct: Number(((wins / rets.length) * 100).toFixed(1)),
    medianReturnPct: Number(medianVal.toFixed(2)),
    worstReturnPct: Number(sorted[0].toFixed(2)),
    bestReturnPct: Number(sorted[sorted.length - 1].toFixed(2)),
  };
}

export function analyzePortfolio(
  pricesData: UniversePricesPayload,
  holdingsInput: PortfolioHolding[],
  sentimentHistory: SentimentHistoryPoint[],
  options: {
    rebalanceMode?: RebalanceMode;
    benchmark?: BenchmarkKey;
    riskFreeRatePct?: number;
    txCostBps?: number;
    useShrinkage?: boolean;
  } = {}
): PortfolioAnalysisResult | null {
  const normalized = normalizeHoldings(holdingsInput);
  if (normalized.length === 0 || pricesData.dates.length < 30) return null;

  const rebalanceMode = options.rebalanceMode ?? "monthly";
  const benchmark = options.benchmark ?? "SPY";
  const rf = (options.riskFreeRatePct ?? 0) / 100;
  const txCostBps = Math.max(0, options.txCostBps ?? 0);
  const useShrinkage = options.useShrinkage ?? false;

  const assetMetaMap = new Map(pricesData.assets.map((a) => [a.ticker, a]));
  const totalDays = pricesData.dates.length;

  // Common valid start index across all selected assets and SPY/IEF benchmark
  let startIdx = 0;
  const checkTickers = new Set([...normalized.map((h) => h.ticker), "SPY", "IEF"]);
  for (const t of checkTickers) {
    const arr = pricesData.series[t];
    if (!arr) return null;
    const firstIdx = arr.findIndex((v) => v !== null && v > 0);
    if (firstIdx < 0) return null;
    if (firstIdx > startIdx) startIdx = firstIdx;
  }

  const endIdx = totalDays - 1;
  if (endIdx - startIdx < 20) return null;

  const dates = pricesData.dates.slice(startIdx, endIdx + 1);
  const datesAfterDay0 = dates.slice(1);
  const tickers = normalized.map((h) => h.ticker);
  const weights = normalized.map((h) => h.weight);

  const assetDailyReturns = tickers.map((t) => {
    const series = pricesData.series[t].slice(startIdx, endIdx + 1).map((v) => v ?? 0);
    return computeDailyReturnsFromPrices(series);
  });

  const sim = simulatePortfolioReturnsWithStats(assetDailyReturns, weights, datesAfterDay0, rebalanceMode, txCostBps);
  const portReturns = sim.returns;
  const benchReturns = computeBenchmarkReturns(pricesData, startIdx, endIdx, benchmark, rebalanceMode);

  const portCurve = equityAndDrawdown(portReturns);
  const benchCurve = equityAndDrawdown(benchReturns);

  const nDays = portReturns.length;
  const endEquity = portCurve.equity[portCurve.equity.length - 1];
  const benchEndEquity = benchCurve.equity[benchCurve.equity.length - 1];

  const cagr = Math.pow(endEquity / 100, 252 / nDays) - 1;
  const benchCagr = Math.pow(benchEndEquity / 100, 252 / nDays) - 1;
  const annVol = stdSample(portReturns) * Math.sqrt(252);
  const sharpe = annVol > 1e-8 ? (cagr - rf) / annVol : 0;

  const dailyRf = rf / 252;
  let downsideSqSum = 0;
  for (const r of portReturns) {
    const diff = Math.min(0, r - dailyRf);
    downsideSqSum += diff * diff;
  }
  const downsideDev = Math.sqrt(downsideSqSum / nDays) * Math.sqrt(252);
  const sortino = downsideDev > 1e-8 ? (cagr - rf) / downsideDev : 0;

  const absMaxDd = Math.abs(portCurve.maxDrawdownPct) / 100;
  const calmar = absMaxDd > 1e-8 ? cagr / absMaxDd : 0;

  const v95 = computeVaRAndCVaR(portReturns, 0.05);
  const v99 = computeVaRAndCVaR(portReturns, 0.01);
  const paramVar95 = (mean(portReturns) - 1.64485 * stdSample(portReturns)) * 100;

  const activeReturns = portReturns.map((r, i) => r - benchReturns[i]);
  const trackingError = stdSample(activeReturns) * Math.sqrt(252);
  const excessAnn = cagr - benchCagr;
  const infoRatio = trackingError > 1e-8 ? excessAnn / trackingError : 0;
  const attr = computeBenchmarkAttribution(portReturns, benchReturns, dailyRf);
  const { intensity: shrinkageIntensity } = computeCovarianceMatrix(assetDailyReturns, useShrinkage);

  // Historical Crisis Stress Tests with strict Missing History Contract
  const stressTests: StressScenarioResult[] = STRESS_WINDOWS.map((win) => {
    const wStartIdx = pricesData.dates.findIndex((d) => d >= win.startDate);
    let wEndIdx = -1;
    for (let i = pricesData.dates.length - 1; i >= 0; i--) {
      if (pricesData.dates[i] <= win.endDate) {
        wEndIdx = i;
        break;
      }
    }
    if (wStartIdx < 0 || wEndIdx <= wStartIdx) {
      return {
        ...win,
        applicable: false,
        coveredWeightPct: 0,
        excludedTickers: [],
        portfolioReturnPct: null,
        benchmarkReturnPct: null,
        maxDrawdownPct: null,
      };
    }

    const available: { ticker: string; weight: number }[] = [];
    const excluded: { ticker: string; firstDate: string | null }[] = [];
    let coveredSum = 0;

    for (const h of normalized) {
      const s = pricesData.series[h.ticker];
      const startVal = s[wStartIdx];
      const endVal = s[wEndIdx];
      if (startVal !== null && endVal !== null && startVal > 0) {
        available.push(h);
        coveredSum += h.weight;
      } else {
        excluded.push({ ticker: h.ticker, firstDate: assetMetaMap.get(h.ticker)?.first_date ?? null });
      }
    }

    if (available.length === 0 || coveredSum <= 0) {
      return {
        ...win,
        applicable: false,
        coveredWeightPct: 0,
        excludedTickers: excluded,
        portfolioReturnPct: null,
        benchmarkReturnPct: null,
        maxDrawdownPct: null,
      };
    }

    const renormWeights = available.map((a) => a.weight / coveredSum);
    const subDates = pricesData.dates.slice(wStartIdx + 1, wEndIdx + 1);
    const subAssetRets = available.map((a) =>
      computeDailyReturnsFromPrices(pricesData.series[a.ticker].slice(wStartIdx, wEndIdx + 1).map((v) => v ?? 0))
    );
    const subPortRets = simulatePortfolioReturns(subAssetRets, renormWeights, subDates, rebalanceMode);
    const subBenchRets = computeBenchmarkReturns(pricesData, wStartIdx, wEndIdx, benchmark, rebalanceMode);
    const subPortCurve = equityAndDrawdown(subPortRets);
    const subBenchCurve = equityAndDrawdown(subBenchRets);

    return {
      ...win,
      applicable: true,
      coveredWeightPct: Number((coveredSum * 100).toFixed(1)),
      excludedTickers: excluded,
      portfolioReturnPct: Number((subPortCurve.equity[subPortCurve.equity.length - 1] - 100).toFixed(2)),
      benchmarkReturnPct: Number((subBenchCurve.equity[subBenchCurve.equity.length - 1] - 100).toFixed(2)),
      maxDrawdownPct: Number(subPortCurve.maxDrawdownPct.toFixed(2)),
    };
  });

  // Zero-lookahead CNN Sentiment Regime Attribution (t-1 sentiment governs t return)
  const sentMap = new Map<string, string>();
  const sortedSent = [...sentimentHistory].sort((a, b) => a.date.localeCompare(b.date));
  for (let i = 1; i < sortedSent.length; i++) {
    // Map trading date i to day i-1 rating
    sentMap.set(sortedSent[i].date, sortedSent[i - 1].rating.toLowerCase());
  }
  const bucketBuckets = new Map<string, number[]>(REGIME_ORDER.map((b) => [b, []]));
  for (let i = 0; i < portReturns.length; i++) {
    const dStr = datesAfterDay0[i];
    const b = sentMap.get(dStr);
    if (b && bucketBuckets.has(b)) {
      bucketBuckets.get(b)!.push(portReturns[i]);
    }
  }
  let regimeSampleDays = 0;
  const regimeRows: PortfolioRegimeRow[] = REGIME_ORDER.map((bucket) => {
    const arr = bucketBuckets.get(bucket)!;
    regimeSampleDays += arr.length;
    if (arr.length < 2) {
      return {
        bucket,
        days: arr.length,
        annReturnPct: arr.length === 1 ? Number((arr[0] * 252 * 100).toFixed(2)) : null,
        annVolPct: null,
        winRatePct: arr.length === 1 ? (arr[0] > 0 ? 100 : 0) : null,
      };
    }
    return {
      bucket,
      days: arr.length,
      annReturnPct: Number((mean(arr) * 252 * 100).toFixed(2)),
      annVolPct: Number((stdSample(arr) * Math.sqrt(252) * 100).toFixed(2)),
      winRatePct: Number(((arr.filter((r) => r > 0).length / arr.length) * 100).toFixed(1)),
    };
  });

  const riskContributions = computeRiskContributions(assetDailyReturns, weights, tickers, useShrinkage);
  const frontier = computeEfficientFrontier(assetDailyReturns, weights, tickers, rf, useShrinkage);
  const rollingStats = [
    computeRollingWindowStat(portReturns, 252, "Rolling 1Y (252D)"),
    computeRollingWindowStat(portReturns, 756, "Rolling 3Y (756D)"),
  ];

  return {
    dates,
    portfolioEquity: portCurve.equity.map((v) => Number(v.toFixed(2))),
    benchmarkEquity: benchCurve.equity.map((v) => Number(v.toFixed(2))),
    portfolioDrawdownPct: portCurve.drawdownPct.map((v) => Number(v.toFixed(2))),
    benchmarkDrawdownPct: benchCurve.drawdownPct.map((v) => Number(v.toFixed(2))),
    normalizedWeights: normalized,
    cagrPct: Number((cagr * 100).toFixed(2)),
    annVolPct: Number((annVol * 100).toFixed(2)),
    sharpe: Number(sharpe.toFixed(2)),
    sortino: Number(sortino.toFixed(2)),
    calmar: Number(calmar.toFixed(2)),
    maxDrawdownPct: Number(portCurve.maxDrawdownPct.toFixed(2)),
    maxUnderwaterDays: portCurve.maxUnderwaterDays,
    var95Pct: Number(v95.varPct.toFixed(2)),
    cvar95Pct: Number(v95.cvarPct.toFixed(2)),
    var99Pct: Number(v99.varPct.toFixed(2)),
    cvar99Pct: Number(v99.cvarPct.toFixed(2)),
    paramVar95Pct: Number(paramVar95.toFixed(2)),
    excessReturnAnnPct: Number((excessAnn * 100).toFixed(2)),
    trackingErrorPct: Number((trackingError * 100).toFixed(2)),
    informationRatio: Number(infoRatio.toFixed(2)),
    beta: attr.beta,
    annAlphaPct: attr.annAlphaPct,
    upCapturePct: attr.upCapturePct,
    downCapturePct: attr.downCapturePct,
    annualizedTurnoverPct: Number(sim.annualizedTurnoverPct.toFixed(1)),
    totalCostDragPct: Number(sim.totalCostDragPct.toFixed(2)),
    txCostBps,
    useShrinkage,
    shrinkageIntensity: Number(shrinkageIntensity.toFixed(3)),
    benchmarkCagrPct: Number((benchCagr * 100).toFixed(2)),
    benchmarkMaxDrawdownPct: Number(benchCurve.maxDrawdownPct.toFixed(2)),
    monthlyHeatmap: buildMonthlyHeatmap(dates, portReturns),
    riskContributions,
    stressTests,
    regimeAttribution: {
      sampleDays: regimeSampleDays,
      rows: regimeRows,
    },
    rollingStats,
    frontier,
    commonStartDate: dates[0],
    endDate: dates[dates.length - 1],
    tradingDays: dates.length,
  };
}

export function buildMarkdownReport(
  result: PortfolioAnalysisResult,
  rebalanceMode: RebalanceMode,
  benchmark: BenchmarkKey,
  locale: Locale = "en"
): string {
  const holdingsLine = result.normalizedWeights
    .map((h) => `${h.ticker} (${(h.weight * 100).toFixed(1)}%)`)
    .join(", ");

  const rcLines = result.riskContributions
    .map(
      (r) =>
        `| ${r.ticker} | ${r.weightPct.toFixed(1)}% | ${r.riskContributionPct.toFixed(1)}% |`
    )
    .join("\n");

  const stressLines = result.stressTests
    .map((s) => {
      const ret = s.applicable && s.portfolioReturnPct !== null ? `${s.portfolioReturnPct}%` : "N/A";
      const dd = s.applicable && s.maxDrawdownPct !== null ? `${s.maxDrawdownPct}%` : "N/A";
      const cov = `${s.coveredWeightPct}%`;
      const name = STRESS_SCENARIO_LABELS[locale][s.id] ?? s.name;
      return `| ${name} (${s.period}) | ${cov} | ${ret} | ${dd} |`;
    })
    .join("\n");

  if (locale === "zh-TW") {
    return [
      `# BetaAtlas 投資組合風險報告`,
      ``,
      `- **統計區間**：${result.commonStartDate} 至 ${result.endDate}（共 ${result.tradingDays} 個交易日）`,
      `- **持倉配置**：${holdingsLine}`,
      `- **再平衡模式**：${rebalanceMode === "monthly" ? "每月固定權重" : rebalanceMode === "quarterly" ? "每季固定權重" : "買入並持有"} | **對比基準**：${benchmark} | **單邊交易成本**：${result.txCostBps} bps`,
      ``,
      `## 核心風險指標`,
      `| 指標 | 數值 |`,
      `|---|---|`,
      `| 年化報酬 (CAGR) | ${result.cagrPct}%（基準：${result.benchmarkCagrPct}%） |`,
      `| 年化波動率 | ${result.annVolPct}% |`,
      `| Sharpe / Sortino / Calmar | ${result.sharpe} / ${result.sortino} / ${result.calmar} |`,
      `| Beta / 年化 Alpha | ${result.beta} / ${result.annAlphaPct}% |`,
      `| Up / Down Capture | ${result.upCapturePct}% / ${result.downCapturePct}% |`,
      `| 年化換手率 / 累計成本拖累 | ${result.annualizedTurnoverPct}% / ${result.totalCostDragPct}% |`,
      `| 協方差估算器 | ${result.useShrinkage ? `Ledoit-Wolf 收縮 (δ=${result.shrinkageIntensity})` : "樣本協方差"} |`,
      `| 最大回撤 | ${result.maxDrawdownPct}%（最長水下：${result.maxUnderwaterDays} 天） |`,
      `| 單日 VaR / CVaR (95%) | ${result.var95Pct}% / ${result.cvar95Pct}% |`,
      `| 單日 VaR / CVaR (99%) | ${result.var99Pct}% / ${result.cvar99Pct}% |`,
      ``,
      `## 資金權重 vs 風險貢獻`,
      `| 標的 | 資金權重 | 風險貢獻 |`,
      `|---|---|---|`,
      rcLines,
      ``,
      `## 歷史危機壓力測試`,
      `| 危機情境 | 覆蓋權重 | 組合報酬 | 最大回撤 |`,
      `|---|---|---|---|`,
      stressLines,
      ``,
      `> 由 BetaAtlas 於瀏覽器端即時生成（僅供研究與教育用途，非投資建議）。`,
    ].join("\n");
  }

  if (locale === "zh-CN") {
    return [
      `# BetaAtlas 投资组合风险报告`,
      ``,
      `- **统计区间**：${result.commonStartDate} 至 ${result.endDate}（共 ${result.tradingDays} 个交易日）`,
      `- **持仓配置**：${holdingsLine}`,
      `- **再平衡模式**：${rebalanceMode === "monthly" ? "每月固定权重" : rebalanceMode === "quarterly" ? "每季固定权重" : "买入并持有"} | **对比基准**：${benchmark} | **单边交易成本**：${result.txCostBps} bps`,
      ``,
      `## 核心风险指标`,
      `| 指标 | 数值 |`,
      `|---|---|`,
      `| 年化回报 (CAGR) | ${result.cagrPct}%（基准：${result.benchmarkCagrPct}%） |`,
      `| 年化波动率 | ${result.annVolPct}% |`,
      `| Sharpe / Sortino / Calmar | ${result.sharpe} / ${result.sortino} / ${result.calmar} |`,
      `| Beta / 年化 Alpha | ${result.beta} / ${result.annAlphaPct}% |`,
      `| Up / Down Capture | ${result.upCapturePct}% / ${result.downCapturePct}% |`,
      `| 年化换手率 / 累计成本拖累 | ${result.annualizedTurnoverPct}% / ${result.totalCostDragPct}% |`,
      `| 协方差估算器 | ${result.useShrinkage ? `Ledoit-Wolf 收缩 (δ=${result.shrinkageIntensity})` : "样本协方差"} |`,
      `| 最大回撤 | ${result.maxDrawdownPct}%（最长水下：${result.maxUnderwaterDays} 天） |`,
      `| 单日 VaR / CVaR (95%) | ${result.var95Pct}% / ${result.cvar95Pct}% |`,
      `| 单日 VaR / CVaR (99%) | ${result.var99Pct}% / ${result.cvar99Pct}% |`,
      ``,
      `## 资金权重 vs 风险贡献`,
      `| 标的 | 资金权重 | 风险贡献 |`,
      `|---|---|---|`,
      rcLines,
      ``,
      `## 历史危机压力测试`,
      `| 危机情景 | 覆盖权重 | 组合回报 | 最大回撤 |`,
      `|---|---|---|---|`,
      stressLines,
      ``,
      `> 由 BetaAtlas 于浏览器端即时生成（仅供研究与教育用途，非投资建议）。`,
    ].join("\n");
  }

  return [
    `# BetaAtlas Portfolio Risk Report`,
    ``,
    `- **Period**: ${result.commonStartDate} to ${result.endDate} (${result.tradingDays} trading days)`,
    `- **Holdings**: ${holdingsLine}`,
    `- **Rebalance**: ${rebalanceMode} | **Benchmark**: ${benchmark} | **One-Way Tx Cost**: ${result.txCostBps} bps`,
    ``,
    `## Key Risk Metrics`,
    `| Metric | Value |`,
    `|---|---|`,
    `| CAGR | ${result.cagrPct}% (Benchmark: ${result.benchmarkCagrPct}%) |`,
    `| Annualized Volatility | ${result.annVolPct}% |`,
    `| Sharpe / Sortino / Calmar | ${result.sharpe} / ${result.sortino} / ${result.calmar} |`,
    `| Beta / Ann. Alpha | ${result.beta} / ${result.annAlphaPct}% |`,
    `| Up / Down Capture | ${result.upCapturePct}% / ${result.downCapturePct}% |`,
    `| Ann. Turnover / Cost Drag | ${result.annualizedTurnoverPct}% / ${result.totalCostDragPct}% |`,
    `| Covariance Estimator | ${result.useShrinkage ? `Ledoit-Wolf Shrinkage (delta=${result.shrinkageIntensity})` : "Sample Covariance"} |`,
    `| Max Drawdown | ${result.maxDrawdownPct}% (Max Underwater: ${result.maxUnderwaterDays} days) |`,
    `| Daily VaR / CVaR (95%) | ${result.var95Pct}% / ${result.cvar95Pct}% |`,
    `| Daily VaR / CVaR (99%) | ${result.var99Pct}% / ${result.cvar99Pct}% |`,
    ``,
    `## Capital Weight vs. Risk Contribution`,
    `| Asset | Capital Weight | Risk Contribution |`,
    `|---|---|---|`,
    rcLines,
    ``,
    `## Historical Stress Tests`,
    `| Scenario | Weight Covered | Return | Max Drawdown |`,
    `|---|---|---|---|`,
    stressLines,
    ``,
    `> Generated client-side by BetaAtlas (Public research & education only, not investment advice).`,
  ].join("\n");
}
