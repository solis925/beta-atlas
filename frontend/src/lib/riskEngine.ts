import type { Locale } from "./i18n";
import { STRESS_SCENARIO_LABELS } from "./i18n";
import {
  computeAdvancedTailStats,
  computeAssetContributions,
  computeFactorAttribution,
  computePortfolioHealth,
  computeTopDrawdowns,
  estimateHypotheticalShock,
  runBootstrapForecast,
  type AdvancedTailStats,
  type AssetAttributionSummary,
  type AssetContributionItem,
  type BootstrapForecastOptions,
  type BootstrapForecastResult,
  type BootstrapPercentilePath,
  type DrawdownEpisode,
  type FactorAttributionResult,
  type FactorExposureItem,
  type HypotheticalShockInput,
  type HypotheticalShockResult,
  type PortfolioHealthMetrics,
} from "./quantAnalytics";
import {
  computeExactFrontierAndCloud,
  computeLedoitWolfCovariance,
  projectToSimplex,
  solveEqualWeight,
  solveMaxDiversificationWeights,
  solveMaxSharpeWeights,
  solveMinVarianceWeights,
  solveRiskParityWeights,
  type ExactFrontierResult,
  type FrontierPoint,
} from "./quantOptimizer";
import type { SentimentHistoryPoint, UniversePricesPayload } from "./types";

export {
  computeAssetContributions,
  computeExactFrontierAndCloud,
  computeFactorAttribution,
  computePortfolioHealth,
  computeTopDrawdowns,
  estimateHypotheticalShock,
  projectToSimplex,
  runBootstrapForecast,
  solveEqualWeight,
  solveMaxDiversificationWeights,
  solveMaxSharpeWeights,
  solveMinVarianceWeights,
  solveRiskParityWeights,
};
export type {
  AdvancedTailStats,
  AssetAttributionSummary,
  AssetContributionItem,
  BootstrapForecastOptions,
  BootstrapForecastResult,
  BootstrapPercentilePath,
  DrawdownEpisode,
  ExactFrontierResult,
  FactorAttributionResult,
  FactorExposureItem,
  FrontierPoint,
  HypotheticalShockInput,
  HypotheticalShockResult,
  PortfolioHealthMetrics,
};

export interface PortfolioHolding {
  ticker: string;
  weight: number; // raw positive number; engine normalizes to sum=1
}

export type HoldingInput = PortfolioHolding;

export type RebalanceMode = "monthly" | "quarterly" | "annual" | "threshold_5" | "buy_and_hold";
export type BenchmarkKey = "SPY" | "QQQ" | "CLASSIC_60_40";

export interface PortfolioRunOptions {
  rebalanceMode?: RebalanceMode;
  benchmark?: BenchmarkKey;
  riskFreeRatePct?: number;
  txCostBps?: number;
  useShrinkage?: boolean;
  windowYears?: number | null;
  initialCapital?: number;
  monthlyDca?: number;
}

export interface RollingRiskPoint {
  date: string;
  rollingVolPct: number | null;
  rollingBeta: number | null;
  rollingSharpe: number | null;
}

export interface ReturnDistributionBin {
  binStartPct: number;
  binEndPct: number;
  binCenterPct: number;
  count: number;
  freqPct: number;
  normalFreqPct: number;
}

export interface ReturnDistribution {
  bins: ReturnDistributionBin[];
  meanDailyPct: number;
  stdDailyPct: number;
  skewness: number;
  excessKurtosis: number;
  var95Pct: number;
  var99Pct: number;
  cvar95Pct: number;
  cvar99Pct: number;
}

export interface PortfolioCorrelationMatrix {
  tickers: string[];
  matrix: number[][];
}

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
  meanDailyPct?: number | null;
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

export interface RebalanceComparisonRow {
  mode: RebalanceMode;
  cagrPct: number;
  volPct: number;
  maxDrawdownPct: number;
  sharpe: number;
  calmar: number;
  annualTurnoverPct: number;
  totalCostDragPct: number;
}

export interface WalkForwardErcResult {
  dates: string[];
  /**
   * Same length as dates: indices 0..251 are null (initial 252D estimation warm-up),
   * index 252 is anchored to the main portfolio's equity on that date so both curves
   * can be directly overlaid from the exact same starting point.
   */
  equityCurve: (number | null)[];
  cagrPct: number;
  volPct: number;
  maxDrawdownPct: number;
  sharpe: number;
  calmar: number;
  annualTurnoverPct: number;
  rebalanceCount: number;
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
  rollingMetrics: RollingRiskPoint[];
  returnDistribution: ReturnDistribution;
  portfolioCorrelation: PortfolioCorrelationMatrix;
  frontier: ExactFrontierResult | null;
  advancedStats: AdvancedTailStats;
  topDrawdowns: DrawdownEpisode[];
  factorAttribution: FactorAttributionResult | null;
  initialCapital: number;
  monthlyDca: number;
  totalInvestedUsd: number;
  terminalValueUsd: number;
  totalGainUsd: number;
  totalReturnOnInvestedPct: number;
  maxDrawdownUsd: number;
  var95Usd: number;
  var99Usd: number;
  portfolioWealthUsd: number[];
  benchmarkWealthUsd: number[];
  investedCapitalSeries: number[];
  dailyReturns: number[];
  limitingTicker: { ticker: string; firstDate: string } | null;
  grossTotalReturnPct: number;
  grossCagrPct: number;
  grossDollarGainUsd: number;
  assetContributions: AssetContributionItem[];
  health: PortfolioHealthMetrics;
  commonStartDate: string;
  fullCommonStartDate: string;
  endDate: string;
  tradingDays: number;
  requestedWindowYears: number | null;
  actualWindowLabel: string;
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
    id: "euro_debt_2011",
    name: "2011 Euro Debt & US Downgrade",
    period: "2011-04 – 2011-10",
    startDate: "2011-04-29",
    endDate: "2011-10-03",
  },
  {
    id: "flash_crash_2015",
    name: "2015–16 China Deval & Oil Rout",
    period: "2015-05 – 2016-02",
    startDate: "2015-05-21",
    endDate: "2016-02-11",
  },
  {
    id: "fed_qt_2018",
    name: "2018 Q4 Fed QT Sell-Off",
    period: "2018-09 – 2018-12",
    startDate: "2018-09-20",
    endDate: "2018-12-24",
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

/**
 * 消除 JavaScript `-0.0` 負零顯示瑕疵，並可選擇四捨五入至指定小數位數。
 */
export function safeZero(val: number, decimals?: number): number {
  if (!Number.isFinite(val)) return 0;
  const rounded = decimals === undefined ? val : Number(val.toFixed(decimals));
  return rounded === 0 ? 0 : rounded;
}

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

export function forwardFillPriceSlice(
  series: (number | null)[] | undefined,
  startIdx: number,
  endIdx: number
): number[] {
  if (!series || endIdx < startIdx) return [];
  const out = new Array<number>(endIdx - startIdx + 1);
  let lastValid = 0;
  for (let idx = startIdx; idx <= endIdx; idx++) {
    const v = series[idx];
    if (v !== null && v !== undefined && Number.isFinite(v) && v > 0) {
      lastValid = v;
      out[idx - startIdx] = v;
    } else {
      out[idx - startIdx] = lastValid;
    }
  }
  return out;
}

export function simulatePortfolioReturnsWithStats(
  assetDailyReturns: number[][], // [assetIdx][dayIdx]
  weights: number[],
  datesAfterDay0: string[],
  mode: RebalanceMode,
  txCostBps: number = 0
): {
  returns: number[];
  grossReturns: number[];
  dailyStartWeights: number[][];
  annualizedTurnoverPct: number;
  totalCostDragPct: number;
} {
  const nAssets = assetDailyReturns.length;
  const nDays = datesAfterDay0.length;
  if (nAssets === 0 || nDays === 0) {
    return {
      returns: [],
      grossReturns: [],
      dailyStartWeights: [],
      annualizedTurnoverPct: 0,
      totalCostDragPct: 0,
    };
  }

  const periodKey = (d: string) => {
    if (mode === "quarterly") {
      return `${d.slice(0, 4)}-Q${Math.floor((Number(d.slice(5, 7)) - 1) / 3) + 1}`;
    }
    if (mode === "annual") return d.slice(0, 4);
    return d.slice(0, 7);
  };

  const portReturns = new Array<number>(nDays);
  const grossReturns = new Array<number>(nDays);
  const dailyStartWeights = new Array<number[]>(nDays);
  let curWeights = [...weights];
  let prevPeriod = periodKey(datesAfterDay0[0]);
  let totalOneWayTurnover = 0;
  let grossEq = 1;
  let netEq = 1;
  const costRate = Math.max(0, txCostBps) / 10000;

  for (let d = 0; d < nDays; d++) {
    let dayCost = 0;
    let shouldRebalance = false;
    if (mode === "threshold_5") {
      let maxDrift = 0;
      for (let i = 0; i < nAssets; i++) {
        const drift = Math.abs(curWeights[i] - weights[i]);
        if (drift > maxDrift) maxDrift = drift;
      }
      if (maxDrift >= 0.05) shouldRebalance = true;
    } else if (mode !== "buy_and_hold") {
      const curPeriod = periodKey(datesAfterDay0[d]);
      if (curPeriod !== prevPeriod) {
        shouldRebalance = true;
        prevPeriod = curPeriod;
      }
    }

    if (shouldRebalance) {
      let absDiff = 0;
      for (let i = 0; i < nAssets; i++) absDiff += Math.abs(weights[i] - curWeights[i]);
      const oneWay = 0.5 * absDiff;
      totalOneWayTurnover += oneWay;
      dayCost = Math.min(0.99, oneWay * costRate);
      curWeights = [...weights];
    }

    // Snapshot effective weights at start of day d (post-rebalance, pre-return)
    dailyStartWeights[d] = [...curWeights];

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
    // Exact compounded net return after proportional transaction cost
    const netRet = (1 - dayCost) * (1 + dayRet) - 1;
    grossReturns[d] = dayRet;
    portReturns[d] = netRet;
    grossEq *= 1 + dayRet;
    netEq *= 1 + netRet;

    if (totalNext > 0) {
      for (let i = 0; i < nAssets; i++) {
        curWeights[i] = nextValues[i] / totalNext;
      }
    }
  }
  const years = nDays / 252;
  const realCostDragPct = grossEq > 1e-12 ? Math.max(0, (1 - netEq / grossEq) * 100) : 0;
  return {
    returns: portReturns,
    grossReturns,
    dailyStartWeights,
    annualizedTurnoverPct: years > 0 ? (totalOneWayTurnover / years) * 100 : 0,
    totalCostDragPct: realCostDragPct,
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
  maxDrawdownPeakIdx: number;
  maxDrawdownTroughIdx: number;
} {
  const equity = new Array<number>(dailyReturns.length + 1);
  const drawdownPct = new Array<number>(dailyReturns.length + 1);
  equity[0] = 100;
  drawdownPct[0] = 0;

  let peak = 100;
  let peakIdx = 0;
  let maxDd = 0;
  let maxDdPeakIdx = 0;
  let maxDdTroughIdx = 0;
  let underwater = 0;
  let maxUnderwater = 0;

  for (let i = 0; i < dailyReturns.length; i++) {
    const val = equity[i] * (1 + dailyReturns[i]);
    equity[i + 1] = val;
    if (val >= peak) {
      peak = val;
      peakIdx = i + 1;
      underwater = 0;
    } else {
      underwater += 1;
      if (underwater > maxUnderwater) maxUnderwater = underwater;
    }
    const dd = peak > 0 ? ((val / peak) - 1) * 100 : 0;
    drawdownPct[i + 1] = dd;
    if (dd < maxDd) {
      maxDd = dd;
      maxDdPeakIdx = peakIdx;
      maxDdTroughIdx = i + 1;
    }
  }

  return {
    equity,
    drawdownPct,
    maxDrawdownPct: maxDd,
    maxUnderwaterDays: maxUnderwater,
    maxDrawdownPeakIdx: maxDdPeakIdx,
    maxDrawdownTroughIdx: maxDdTroughIdx,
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
  // Exact 1-indexed tail count k = ceil(alpha * n) -> VaR = sorted[k - 1], CVaR = mean(sorted[0..k-1])
  const k = Math.max(1, Math.min(sorted.length, Math.ceil(alpha * sorted.length)));
  const varVal = sorted[k - 1];
  const tail = sorted.slice(0, k);
  const cvarVal = mean(tail);
  return { varPct: varVal * 100, cvarPct: cvarVal * 100 };
}

export function computeCovarianceMatrix(
  assetDailyReturns: number[][],
  useShrinkage: boolean = false
): { cov: number[][]; intensity: number } {
  return computeLedoitWolfCovariance(assetDailyReturns, useShrinkage);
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
    beta: safeZero(beta, 2),
    annAlphaPct: safeZero(annAlpha * 100, 2),
    upCapturePct: safeZero(upCapture, 1),
    downCapturePct: safeZero(downCapture, 1),
  };
}

export function computeRiskContributions(
  assetDailyReturns: number[][],
  weights: number[],
  tickers: string[],
  useShrinkage: boolean = false,
  precomputedCov?: number[][]
): RiskContributionItem[] {
  const k = tickers.length;
  if (k === 0 || assetDailyReturns[0].length < 2) {
    return tickers.map((t, i) => ({
      ticker: t,
      weightPct: safeZero(weights[i] * 100),
      riskContributionPct: safeZero(weights[i] * 100),
    }));
  }

  const cov = precomputedCov ?? computeCovarianceMatrix(assetDailyReturns, useShrinkage).cov;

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
      weightPct: safeZero(weights[i] * 100),
      riskContributionPct: safeZero(weights[i] * 100),
    }));
  }

  return tickers.map((t, i) => ({
    ticker: t,
    weightPct: safeZero(weights[i] * 100),
    riskContributionPct: safeZero(((weights[i] * sigmaW[i]) / portVar) * 100),
  }));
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
        months[m] = safeZero((factor - 1) * 100, 2);
        ytdCompound *= factor;
      }
    }
    return {
      year,
      months,
      ytd: safeZero((ytdCompound - 1) * 100, 2),
    };
  });
}

/**
 * 以回測區間日報酬計算組合持有資產的真實 Pearson 相關係數矩陣。
 * 對角線嚴格為 1，矩陣對稱且所有元素夾在 [-1, 1]。
 */
export function computeCorrelationMatrix(
  assetDailyReturns: number[][],
  tickers: string[]
): PortfolioCorrelationMatrix {
  const k = tickers.length;
  if (k === 0) return { tickers: [], matrix: [] };
  const matrix: number[][] = Array.from({ length: k }, (_, i) =>
    Array.from({ length: k }, (_, j) => (i === j ? 1 : 0))
  );
  const n = assetDailyReturns[0]?.length ?? 0;
  if (n < 2) return { tickers: [...tickers], matrix };

  const { cov } = computeCovarianceMatrix(assetDailyReturns, false);
  const stds = Array.from({ length: k }, (_, i) => Math.sqrt(Math.max(0, cov[i][i])));
  for (let i = 0; i < k; i++) {
    matrix[i][i] = 1;
    for (let j = i + 1; j < k; j++) {
      let r = 0;
      if (stds[i] > 1e-12 && stds[j] > 1e-12) {
        const raw = cov[i][j] / (stds[i] * stds[j]);
        const clamped = Math.max(-1, Math.min(1, raw));
        r = safeZero(clamped, 4);
      }
      matrix[i][j] = r;
      matrix[j][i] = r;
    }
  }
  return { tickers: [...tickers], matrix };
}

function normalCdf(x: number): number {
  const sign = x < 0 ? -1 : 1;
  const ax = Math.abs(x) / Math.SQRT2;
  const t = 1 / (1 + 0.3275911 * ax);
  const y =
    1 -
    (((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t +
      0.254829592) *
      t) *
      Math.exp(-ax * ax);
  return 0.5 * (1 + sign * y);
}

/**
 * 計算日報酬等寬分箱直方圖、常態參考曲線與無偏樣本偏態/超額峰態。
 */
export function computeReturnDistribution(
  dailyReturns: number[],
  var95Pct: number,
  var99Pct: number,
  cvar95Pct: number,
  cvar99Pct: number,
  numBins: number = 28
): ReturnDistribution {
  const n = dailyReturns.length;
  if (n === 0) {
    return {
      bins: [],
      meanDailyPct: 0,
      stdDailyPct: 0,
      skewness: 0,
      excessKurtosis: 0,
      var95Pct: safeZero(var95Pct, 2),
      var99Pct: safeZero(var99Pct, 2),
      cvar95Pct: safeZero(cvar95Pct, 2),
      cvar99Pct: safeZero(cvar99Pct, 2),
    };
  }
  const kBins = Math.max(1, Math.round(numBins));
  const retsPct = dailyReturns.map((r) => r * 100);
  const mPct = mean(retsPct);
  const sPct = stdSample(retsPct);
  let minR = retsPct[0];
  let maxR = retsPct[0];
  for (let i = 1; i < n; i++) {
    if (retsPct[i] < minR) minR = retsPct[i];
    if (retsPct[i] > maxR) maxR = retsPct[i];
  }
  if (maxR === minR) {
    minR -= 0.5;
    maxR += 0.5;
  }
  const binWidth = (maxR - minR) / kBins;
  const counts = new Array<number>(kBins).fill(0);
  for (let i = 0; i < n; i++) {
    const idx = Math.min(kBins - 1, Math.max(0, Math.floor((retsPct[i] - minR) / binWidth)));
    counts[idx] += 1;
  }

  const bins: ReturnDistributionBin[] = counts.map((count, i) => {
    const start = minR + i * binWidth;
    const end = i === kBins - 1 ? maxR : start + binWidth;
    const center = (start + end) / 2;
    const normalFreqPct =
      sPct > 1e-8
        ? (normalCdf((end - mPct) / sPct) - normalCdf((start - mPct) / sPct)) * 100
        : 0;
    return {
      binStartPct: safeZero(start, 3),
      binEndPct: safeZero(end, 3),
      binCenterPct: safeZero(center, 3),
      count,
      freqPct: safeZero((count / n) * 100, 3),
      normalFreqPct: safeZero(Math.max(0, normalFreqPct), 3),
    };
  });

  // 無偏樣本偏態 (G1) 與超額峰態 (G2，常態分佈期望值 = 0)
  let skewness = 0;
  let excessKurtosis = 0;
  if (sPct > 1e-12) {
    let m3 = 0;
    let m4 = 0;
    for (let i = 0; i < n; i++) {
      const z = (retsPct[i] - mPct) / sPct;
      const z2 = z * z;
      m3 += z2 * z;
      m4 += z2 * z2;
    }
    if (n >= 3) {
      skewness = (n / ((n - 1) * (n - 2))) * m3;
    }
    if (n >= 4) {
      excessKurtosis =
        ((n * (n + 1)) / ((n - 1) * (n - 2) * (n - 3))) * m4 -
        (3 * (n - 1) * (n - 1)) / ((n - 2) * (n - 3));
    }
  }

  return {
    bins,
    meanDailyPct: safeZero(mPct, 4),
    stdDailyPct: safeZero(sPct, 4),
    skewness: safeZero(skewness, 3),
    excessKurtosis: safeZero(excessKurtosis, 3),
    var95Pct: safeZero(var95Pct, 2),
    var99Pct: safeZero(var99Pct, 2),
    cvar95Pct: safeZero(cvar95Pct, 2),
    cvar99Pct: safeZero(cvar99Pct, 2),
  };
}

/**
 * 計算滾動 252 日風險指標逐日完整時間序列（嚴格無前視偏差：t 日僅使用 [t-251..t]）。
 * 採用 O(N) 滑動窗口累計搭配定期重錨防浮點漂移，5,200+ 日耗時 < 5ms 且零中間陣列配置。
 */
export function computeRollingRiskSeries(
  datesAfterDay0: string[],
  portReturns: number[],
  benchReturns: number[],
  riskFreeRate: number = 0,
  windowDays: number = 252
): RollingRiskPoint[] {
  const n = Math.min(datesAfterDay0.length, portReturns.length, benchReturns.length);
  if (n < windowDays || windowDays < 2) return [];

  const out = new Array<RollingRiskPoint>(n - windowDays + 1);
  const sqrt252 = Math.sqrt(252);
  const annScale = 252 / windowDays;

  let sumP = 0;
  let sumB = 0;
  let sumP2 = 0;
  let sumB2 = 0;
  let sumPB = 0;
  let sumLogP = 0;
  let badLogCount = 0;

  const recomputeWindow = (endIdx: number) => {
    sumP = 0;
    sumB = 0;
    sumP2 = 0;
    sumB2 = 0;
    sumPB = 0;
    sumLogP = 0;
    badLogCount = 0;
    const startIdx = endIdx - windowDays + 1;
    for (let j = startIdx; j <= endIdx; j++) {
      const p = portReturns[j];
      const b = benchReturns[j];
      sumP += p;
      sumB += b;
      sumP2 += p * p;
      sumB2 += b * b;
      sumPB += p * b;
      if (1 + p > 0) sumLogP += Math.log(1 + p);
      else badLogCount += 1;
    }
  };

  for (let i = windowDays - 1; i < n; i++) {
    const outIdx = i - windowDays + 1;
    if (outIdx % windowDays === 0) {
      recomputeWindow(i);
    } else {
      const pOut = portReturns[i - windowDays];
      const bOut = benchReturns[i - windowDays];
      const pIn = portReturns[i];
      const bIn = benchReturns[i];
      sumP += pIn - pOut;
      sumB += bIn - bOut;
      sumP2 += pIn * pIn - pOut * pOut;
      sumB2 += bIn * bIn - bOut * bOut;
      sumPB += pIn * bIn - pOut * bOut;
      if (1 + pOut > 0) sumLogP -= Math.log(1 + pOut);
      else badLogCount -= 1;
      if (1 + pIn > 0) sumLogP += Math.log(1 + pIn);
      else badLogCount += 1;
    }

    const varP = Math.max(0, sumP2 - (sumP * sumP) / windowDays);
    const varB = Math.max(0, sumB2 - (sumB * sumB) / windowDays);
    const covPB = sumPB - (sumP * sumB) / windowDays;

    const annVol = Math.sqrt(varP / (windowDays - 1)) * sqrt252;
    const rollingVolPct = Number.isFinite(annVol) ? safeZero(annVol * 100, 2) : null;
    const rollingBeta = varB > 1e-16 ? safeZero(covPB / varB, 3) : null;
    const annRet = badLogCount === 0 ? Math.exp(sumLogP * annScale) - 1 : null;
    const rollingSharpe =
      annRet !== null && annVol > 1e-8 ? safeZero((annRet - riskFreeRate) / annVol, 2) : null;
    out[outIdx] = {
      date: datesAfterDay0[i],
      rollingVolPct,
      rollingBeta,
      rollingSharpe,
    };
  }
  return out;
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
    winRatePct: safeZero((wins / rets.length) * 100, 1),
    medianReturnPct: safeZero(medianVal, 2),
    worstReturnPct: safeZero(sorted[0], 2),
    bestReturnPct: safeZero(sorted[sorted.length - 1], 2),
  };
}

function simulateWealthWithDca(
  dates: string[],
  dailyReturns: number[],
  initialCapital: number,
  monthlyDca: number
): {
  wealth: number[];
  invested: number[];
  totalInvested: number;
  maxDrawdownUsd: number;
} {
  const n = dailyReturns.length;
  const wealth = new Array<number>(n + 1);
  const invested = new Array<number>(n + 1);
  wealth[0] = initialCapital;
  invested[0] = initialCapital;

  let curWealth = initialCapital;
  let curInvested = initialCapital;
  let peakWealth = initialCapital;
  let maxDdUsd = 0;
  let prevYm = dates[0]?.slice(0, 7) ?? "";

  for (let i = 0; i < n; i++) {
    const ym = dates[i + 1]?.slice(0, 7) ?? prevYm;
    if (monthlyDca > 0 && ym !== prevYm) {
      curWealth += monthlyDca;
      curInvested += monthlyDca;
      if (curWealth > peakWealth) peakWealth = curWealth;
      prevYm = ym;
    }
    curWealth *= 1 + dailyReturns[i];
    if (curWealth < 0) curWealth = 0;
    wealth[i + 1] = curWealth;
    invested[i + 1] = curInvested;
    if (curWealth > peakWealth) {
      peakWealth = curWealth;
    } else {
      const ddUsd = curWealth - peakWealth;
      if (ddUsd < maxDdUsd) maxDdUsd = ddUsd;
    }
  }
  return { wealth, invested, totalInvested: curInvested, maxDrawdownUsd: maxDdUsd };
}

export function analyzePortfolio(
  pricesData: UniversePricesPayload,
  holdingsInput: PortfolioHolding[],
  sentimentHistory: SentimentHistoryPoint[],
  options: PortfolioRunOptions = {}
): PortfolioAnalysisResult | null {
  const normalized = normalizeHoldings(holdingsInput);
  if (normalized.length === 0 || pricesData.dates.length < 30) return null;

  const rebalanceMode = options.rebalanceMode ?? "monthly";
  const benchmark = options.benchmark ?? "SPY";
  const rf = (options.riskFreeRatePct ?? 0) / 100;
  const txCostBps = Math.max(0, options.txCostBps ?? 0);
  const useShrinkage = options.useShrinkage ?? false;
  const initialCapital = Math.max(100, Number.isFinite(options.initialCapital ?? 10000) ? (options.initialCapital ?? 10000) : 10000);
  const monthlyDca = Math.max(0, Number.isFinite(options.monthlyDca ?? 0) ? (options.monthlyDca ?? 0) : 0);
  const requestedWindowYears =
    options.windowYears != null && Number.isFinite(options.windowYears) && options.windowYears > 0
      ? options.windowYears
      : null;

  const assetMetaMap = new Map(pricesData.assets.map((a) => [a.ticker, a]));
  const totalDays = pricesData.dates.length;

  // Dynamic benchmark tickers: only require tickers actually used by holdings & selected benchmark
  const benchTickers = benchmark === "CLASSIC_60_40" ? ["SPY", "IEF"] : [benchmark];
  let commonStartIdx = 0;
  let maxHoldingFirstIdx = 0;
  let maxHoldingTicker: string | null = null;
  const holdingSet = new Set(normalized.map((h) => h.ticker));
  const checkTickers = new Set([...normalized.map((h) => h.ticker), ...benchTickers]);
  for (const t of checkTickers) {
    const arr = pricesData.series[t];
    if (!arr) return null;
    const firstIdx = arr.findIndex((v) => v !== null && v > 0);
    if (firstIdx < 0) return null;
    if (firstIdx > commonStartIdx) commonStartIdx = firstIdx;
    if (holdingSet.has(t) && firstIdx > maxHoldingFirstIdx) {
      maxHoldingFirstIdx = firstIdx;
      maxHoldingTicker = t;
    }
  }

  const endIdx = totalDays - 1;
  if (endIdx - commonStartIdx < 20) return null;
  const fullCommonStartDate = pricesData.dates[commonStartIdx];

  // 時間視窗裁切（不影響壓力測試之 Missing History Contract）
  let startIdx = commonStartIdx;
  let actualWindowLabel = "MAX";
  if (requestedWindowYears !== null) {
    const targetPoints = Math.round(requestedWindowYears * 252) + 1;
    const availPoints = endIdx - commonStartIdx + 1;
    if (availPoints > targetPoints) {
      startIdx = endIdx - targetPoints + 1;
      actualWindowLabel = `${requestedWindowYears}Y`;
    } else {
      const actualYrs = Math.max(0.1, Number(((availPoints - 1) / 252).toFixed(1)));
      actualWindowLabel = `MAX (${actualYrs}Y)`;
    }
  }

  const limitingTicker =
    maxHoldingTicker !== null &&
    maxHoldingFirstIdx > 0 &&
    startIdx === commonStartIdx &&
    maxHoldingFirstIdx === commonStartIdx
      ? { ticker: maxHoldingTicker, firstDate: pricesData.dates[maxHoldingFirstIdx] }
      : null;

  const dates = pricesData.dates.slice(startIdx, endIdx + 1);
  const datesAfterDay0 = dates.slice(1);
  const tickers = normalized.map((h) => h.ticker);
  const weights = normalized.map((h) => h.weight);

  const assetDailyReturns = tickers.map((t) => {
    const series = forwardFillPriceSlice(pricesData.series[t], startIdx, endIdx);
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

  const cagr = endEquity > 0 ? Math.pow(endEquity / 100, 252 / nDays) - 1 : -1;
  const benchCagr = benchEndEquity > 0 ? Math.pow(benchEndEquity / 100, 252 / nDays) - 1 : -1;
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
  // Single covariance computation shared across shrinkage reporting, risk contributions & frontier
  const { cov: activeCov, intensity: shrinkageIntensity } = computeCovarianceMatrix(
    assetDailyReturns,
    useShrinkage
  );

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
      let validCount = 0;
      const winLen = wEndIdx - wStartIdx + 1;
      for (let idx = wStartIdx; idx <= wEndIdx; idx++) {
        const v = s[idx];
        if (v !== null && v !== undefined && v > 0) validCount += 1;
      }
      if (startVal !== null && endVal !== null && startVal > 0 && validCount / winLen >= 0.95) {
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
      computeDailyReturnsFromPrices(forwardFillPriceSlice(pricesData.series[a.ticker], wStartIdx, wEndIdx))
    );
    const subPortRets = simulatePortfolioReturnsWithStats(
      subAssetRets,
      renormWeights,
      subDates,
      rebalanceMode,
      txCostBps
    ).returns;
    const subBenchRets = computeBenchmarkReturns(pricesData, wStartIdx, wEndIdx, benchmark, rebalanceMode);
    const subPortCurve = equityAndDrawdown(subPortRets);
    const subBenchCurve = equityAndDrawdown(subBenchRets);

    return {
      ...win,
      applicable: true,
      coveredWeightPct: safeZero(coveredSum * 100, 1),
      excludedTickers: excluded,
      portfolioReturnPct: safeZero(subPortCurve.equity[subPortCurve.equity.length - 1] - 100, 2),
      benchmarkReturnPct: safeZero(subBenchCurve.equity[subBenchCurve.equity.length - 1] - 100, 2),
      maxDrawdownPct: safeZero(subPortCurve.maxDrawdownPct, 2),
    };
  });

  // Zero-lookahead CNN Sentiment Regime Attribution (strictly next single trading day <= 5 calendar days ahead)
  const sentMap = new Map<string, string>();
  const sortedSent = [...sentimentHistory].sort((a, b) => a.date.localeCompare(b.date));
  const parseUtcMs = (iso: string) => Date.parse(`${iso}T00:00:00Z`);
  let ptr = 0;
  for (const sItem of sortedSent) {
    while (ptr < datesAfterDay0.length && datesAfterDay0[ptr] <= sItem.date) {
      ptr += 1;
    }
    if (ptr < datesAfterDay0.length) {
      const nextTd = datesAfterDay0[ptr];
      const gapDays = (parseUtcMs(nextTd) - parseUtcMs(sItem.date)) / 86_400_000;
      if (gapDays > 0 && gapDays <= 5) {
        sentMap.set(nextTd, sItem.rating.toLowerCase());
      }
    }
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
    if (arr.length === 0) {
      return {
        bucket,
        days: 0,
        meanDailyPct: null,
        annReturnPct: null,
        annVolPct: null,
        winRatePct: null,
      };
    }
    const meanD = mean(arr);
    const winPct = safeZero((arr.filter((r) => r > 0).length / arr.length) * 100, 1);
    if (arr.length < 5) {
      return {
        bucket,
        days: arr.length,
        meanDailyPct: safeZero(meanD * 100, 3),
        annReturnPct: null,
        annVolPct: null,
        winRatePct: winPct,
      };
    }
    return {
      bucket,
      days: arr.length,
      meanDailyPct: safeZero(meanD * 100, 3),
      annReturnPct: safeZero(meanD * 252 * 100, 2),
      annVolPct: safeZero(stdSample(arr) * Math.sqrt(252) * 100, 2),
      winRatePct: winPct,
    };
  });

  const riskContributions = computeRiskContributions(assetDailyReturns, weights, tickers, useShrinkage, activeCov);
  const frontier = computeExactFrontierAndCloud(assetDailyReturns, weights, tickers, rf, activeCov);
  const rollingStats = [
    computeRollingWindowStat(portReturns, 252, "Rolling 1Y (252D)"),
    computeRollingWindowStat(portReturns, 756, "Rolling 3Y (756D)"),
  ];
  const var95Pct = safeZero(v95.varPct, 2);
  const cvar95Pct = safeZero(v95.cvarPct, 2);
  const var99Pct = safeZero(v99.varPct, 2);
  const cvar99Pct = safeZero(v99.cvarPct, 2);
  const rollingMetrics = computeRollingRiskSeries(datesAfterDay0, portReturns, benchReturns, rf, 252);
  const returnDistribution = computeReturnDistribution(
    portReturns,
    var95Pct,
    var99Pct,
    cvar95Pct,
    cvar99Pct,
    28
  );
  const portfolioCorrelation = computeCorrelationMatrix(assetDailyReturns, tickers);
  const monthlyHeatmap = buildMonthlyHeatmap(dates, portReturns);
  const advancedStats = computeAdvancedTailStats(
    portReturns,
    portCurve.drawdownPct,
    monthlyHeatmap,
    cagr,
    rf,
    returnDistribution.skewness,
    returnDistribution.excessKurtosis
  );
  const topDrawdowns = computeTopDrawdowns(dates, portCurve.equity, 5);
  const factorAttribution = computeFactorAttribution(portReturns, pricesData, startIdx, endIdx, dailyRf);

  const portDca = simulateWealthWithDca(dates, portReturns, initialCapital, monthlyDca);
  const benchDca = simulateWealthWithDca(dates, benchReturns, initialCapital, monthlyDca);
  const terminalValueUsd = portDca.wealth[portDca.wealth.length - 1];
  const totalInvestedUsd = portDca.totalInvested;
  const totalGainUsd = terminalValueUsd - totalInvestedUsd;
  const totalReturnOnInvestedPct = totalInvestedUsd > 0 ? (totalGainUsd / totalInvestedUsd) * 100 : 0;
  const var95Usd = terminalValueUsd * (var95Pct / 100);
  const var99Usd = terminalValueUsd * (var99Pct / 100);

  const riskContribByTicker = new Map(riskContributions.map((rc) => [rc.ticker, rc.riskContributionPct]));
  const assetAttribution = computeAssetContributions({
    tickers,
    targetWeights: weights,
    assetDailyReturns,
    dailyStartWeights: sim.dailyStartWeights,
    grossPortReturns: sim.grossReturns,
    dates,
    initialCapital,
    monthlyDca,
    riskContribByTicker,
    maxDdPeakIdx: portCurve.maxDrawdownPeakIdx,
    maxDdTroughIdx: portCurve.maxDrawdownTroughIdx,
  });
  const health = computePortfolioHealth(tickers, weights, activeCov, assetAttribution.items);

  return {
    dates,
    portfolioEquity: portCurve.equity.map((v) => safeZero(v, 2)),
    benchmarkEquity: benchCurve.equity.map((v) => safeZero(v, 2)),
    portfolioDrawdownPct: portCurve.drawdownPct.map((v) => safeZero(v, 2)),
    benchmarkDrawdownPct: benchCurve.drawdownPct.map((v) => safeZero(v, 2)),
    normalizedWeights: normalized,
    cagrPct: safeZero(cagr * 100, 2),
    annVolPct: safeZero(annVol * 100, 2),
    sharpe: safeZero(sharpe, 2),
    sortino: safeZero(sortino, 2),
    calmar: safeZero(calmar, 2),
    maxDrawdownPct: safeZero(portCurve.maxDrawdownPct, 2),
    maxUnderwaterDays: portCurve.maxUnderwaterDays,
    var95Pct,
    cvar95Pct,
    var99Pct,
    cvar99Pct,
    paramVar95Pct: safeZero(paramVar95, 2),
    excessReturnAnnPct: safeZero(excessAnn * 100, 2),
    trackingErrorPct: safeZero(trackingError * 100, 2),
    informationRatio: safeZero(infoRatio, 2),
    beta: safeZero(attr.beta),
    annAlphaPct: safeZero(attr.annAlphaPct),
    upCapturePct: safeZero(attr.upCapturePct),
    downCapturePct: safeZero(attr.downCapturePct),
    annualizedTurnoverPct: safeZero(sim.annualizedTurnoverPct, 1),
    totalCostDragPct: safeZero(sim.totalCostDragPct, 2),
    txCostBps,
    useShrinkage,
    shrinkageIntensity: safeZero(shrinkageIntensity, 3),
    benchmarkCagrPct: safeZero(benchCagr * 100, 2),
    benchmarkMaxDrawdownPct: safeZero(benchCurve.maxDrawdownPct, 2),
    monthlyHeatmap,
    riskContributions,
    stressTests,
    regimeAttribution: {
      sampleDays: regimeSampleDays,
      rows: regimeRows,
    },
    rollingStats,
    rollingMetrics,
    returnDistribution,
    portfolioCorrelation,
    frontier,
    advancedStats,
    topDrawdowns,
    factorAttribution,
    initialCapital: safeZero(initialCapital, 2),
    monthlyDca: safeZero(monthlyDca, 2),
    totalInvestedUsd: safeZero(totalInvestedUsd, 2),
    terminalValueUsd: safeZero(terminalValueUsd, 2),
    totalGainUsd: safeZero(totalGainUsd, 2),
    totalReturnOnInvestedPct: safeZero(totalReturnOnInvestedPct, 2),
    maxDrawdownUsd: safeZero(portDca.maxDrawdownUsd, 2),
    var95Usd: safeZero(var95Usd, 2),
    var99Usd: safeZero(var99Usd, 2),
    portfolioWealthUsd: portDca.wealth.map((v) => safeZero(v, 2)),
    benchmarkWealthUsd: benchDca.wealth.map((v) => safeZero(v, 2)),
    investedCapitalSeries: portDca.invested.map((v) => safeZero(v, 2)),
    dailyReturns: portReturns,
    limitingTicker,
    grossTotalReturnPct: assetAttribution.grossTotalReturnPct,
    grossCagrPct: assetAttribution.grossCagrPct,
    grossDollarGainUsd: assetAttribution.grossDollarGainUsd,
    assetContributions: assetAttribution.items,
    health,
    commonStartDate: dates[0],
    fullCommonStartDate,
    endDate: dates[dates.length - 1],
    tradingDays: dates.length,
    requestedWindowYears,
    actualWindowLabel,
  };
}

export function formatBenchmarkLabel(benchmark: BenchmarkKey, locale: Locale = "en"): string {
  if (benchmark === "CLASSIC_60_40") {
    if (locale === "zh-TW") return "經典 60/40 (SPY/IEF)";
    if (locale === "zh-CN") return "经典 60/40 (SPY/IEF)";
    return "Classic 60/40 (SPY/IEF)";
  }
  return benchmark;
}

export function formatRebalanceLabel(mode: RebalanceMode, locale: Locale = "en"): string {
  const table: Record<Locale, Record<RebalanceMode, string>> = {
    "zh-TW": {
      monthly: "每月固定權重",
      quarterly: "每季固定權重",
      annual: "每年固定權重",
      threshold_5: "漂移 ±5% 門檻再平衡",
      buy_and_hold: "買入並持有",
    },
    "zh-CN": {
      monthly: "每月固定权重",
      quarterly: "每季固定权重",
      annual: "每年固定权重",
      threshold_5: "漂移 ±5% 阈值再平衡",
      buy_and_hold: "买入并持有",
    },
    en: {
      monthly: "Monthly Fixed-Weight",
      quarterly: "Quarterly Fixed-Weight",
      annual: "Annual Fixed-Weight",
      threshold_5: "Drift Threshold (±5%)",
      buy_and_hold: "Buy & Hold",
    },
  };
  return table[locale][mode];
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
  const rebalLabel = formatRebalanceLabel(rebalanceMode, locale);
  const benchLabel = formatBenchmarkLabel(benchmark, locale);
  const fmtUsd = (v: number) =>
    `${v < 0 ? "-" : ""}$${Math.abs(v).toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;

  const fmtSignedPct = (v: number) => `${v >= 0 ? "+" : ""}${v.toFixed(2)}%`;
  const attrLines = result.assetContributions
    .map(
      (a) =>
        `| ${a.ticker} | ${a.targetWeightPct.toFixed(1)}% | ${a.avgWeightPct.toFixed(1)}% | ${fmtSignedPct(a.cumReturnContribPct)} | ${fmtSignedPct(a.annReturnContribPct)} | ${fmtUsd(a.dollarPnlContrib)} | ${a.riskContribPct.toFixed(1)}% | ${fmtSignedPct(a.maxDdContribPct)} |`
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
      `- **再平衡模式**：${rebalLabel} | **對比基準**：${benchLabel} | **單邊交易成本**：${result.txCostBps} bps`,
      `- **資金模擬**：初始 ${fmtUsd(result.initialCapital)}${result.monthlyDca > 0 ? ` + 每月定投 ${fmtUsd(result.monthlyDca)}` : ""} → 總投入 ${fmtUsd(result.totalInvestedUsd)} / 期末 ${fmtUsd(result.terminalValueUsd)}（損益 ${fmtUsd(result.totalGainUsd)}）`,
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
      `## 逐資產報酬與風險貢獻（Carino 精確歸因）`,
      `| 標的 | 目標權重 | 平均權重 | 累積報酬貢獻 | 年化貢獻 | 美元毛損益 | 風險貢獻 | 最大回撤貢獻 |`,
      `|---|---|---|---|---|---|---|---|`,
      attrLines,
      `| **合計（毛報酬）** | **100.0%** | **100.0%** | **${fmtSignedPct(result.grossTotalReturnPct)}** | **${fmtSignedPct(result.grossCagrPct)}** | **${fmtUsd(result.grossDollarGainUsd)}** | **100.0%** | **${fmtSignedPct(result.maxDrawdownPct)}** |`,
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
      `- **再平衡模式**：${rebalLabel} | **对比基准**：${benchLabel} | **单边交易成本**：${result.txCostBps} bps`,
      `- **资金模拟**：初始 ${fmtUsd(result.initialCapital)}${result.monthlyDca > 0 ? ` + 每月定投 ${fmtUsd(result.monthlyDca)}` : ""} → 总投入 ${fmtUsd(result.totalInvestedUsd)} / 期末 ${fmtUsd(result.terminalValueUsd)}（损益 ${fmtUsd(result.totalGainUsd)}）`,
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
      `## 逐资产回报与风险贡献（Carino 精确归因）`,
      `| 标的 | 目标权重 | 平均权重 | 累积回报贡献 | 年化贡献 | 美元毛损益 | 风险贡献 | 最大回撤贡献 |`,
      `|---|---|---|---|---|---|---|---|`,
      attrLines,
      `| **合计（毛回报）** | **100.0%** | **100.0%** | **${fmtSignedPct(result.grossTotalReturnPct)}** | **${fmtSignedPct(result.grossCagrPct)}** | **${fmtUsd(result.grossDollarGainUsd)}** | **100.0%** | **${fmtSignedPct(result.maxDrawdownPct)}** |`,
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
    `- **Rebalance**: ${rebalLabel} | **Benchmark**: ${benchLabel} | **One-Way Tx Cost**: ${result.txCostBps} bps`,
    `- **Capital Simulation**: Initial ${fmtUsd(result.initialCapital)}${result.monthlyDca > 0 ? ` + Monthly DCA ${fmtUsd(result.monthlyDca)}` : ""} -> Invested ${fmtUsd(result.totalInvestedUsd)} / Terminal ${fmtUsd(result.terminalValueUsd)} (P&L ${fmtUsd(result.totalGainUsd)})`,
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
    `## Asset Return & Risk Attribution (Carino Exact Linking)`,
    `| Asset | Target Wt | Avg Wt | Cum. Contrib | Ann. Contrib | Gross $ P&L | Risk Contrib | MaxDD Contrib |`,
    `|---|---|---|---|---|---|---|---|`,
    attrLines,
    `| **Total (Gross)** | **100.0%** | **100.0%** | **${fmtSignedPct(result.grossTotalReturnPct)}** | **${fmtSignedPct(result.grossCagrPct)}** | **${fmtUsd(result.grossDollarGainUsd)}** | **100.0%** | **${fmtSignedPct(result.maxDrawdownPct)}** |`,
    ``,
    `## Historical Stress Tests`,
    `| Scenario | Weight Covered | Return | Max Drawdown |`,
    `|---|---|---|---|`,
    stressLines,
    ``,
    `> Generated client-side by BetaAtlas (Public research & education only, not investment advice).`,
  ].join("\n");
}

function escapeCsvCell(val: string | number | null | undefined): string {
  if (val === null || val === undefined) return "";
  if (typeof val === "number") {
    return Number.isFinite(val) ? String(safeZero(val)) : "";
  }
  const safe = /^[=+\-@\t\r]/.test(val) ? `'${val}` : val;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

/**
 * 匯出回測淨值、回撤與滾動 252 日風險指標時間序列 CSV（含公式注入安全格式化）。
 */
export function buildBacktestCsv(result: PortfolioAnalysisResult): string {
  const header =
    "date,portfolio_nav,benchmark_nav,portfolio_dd_pct,benchmark_dd_pct,rolling_vol_pct,rolling_beta,rolling_sharpe";
  const rollingMap = new Map<string, RollingRiskPoint>();
  for (const pt of result.rollingMetrics) {
    rollingMap.set(pt.date, pt);
  }
  const lines: string[] = [header];
  for (let i = 0; i < result.dates.length; i++) {
    const dt = result.dates[i];
    const roll = rollingMap.get(dt);
    const row = [
      escapeCsvCell(dt),
      escapeCsvCell(result.portfolioEquity[i]),
      escapeCsvCell(result.benchmarkEquity[i]),
      escapeCsvCell(result.portfolioDrawdownPct[i]),
      escapeCsvCell(result.benchmarkDrawdownPct[i]),
      escapeCsvCell(roll?.rollingVolPct ?? null),
      escapeCsvCell(roll?.rollingBeta ?? null),
      escapeCsvCell(roll?.rollingSharpe ?? null),
    ];
    lines.push(row.join(","));
  }
  return lines.join("\n");
}

/**
 * Convenience wrapper for UI: run hypothetical macro factor shocks directly from an analysis result.
 */
export function runPortfolioShockScenario(
  pricesData: UniversePricesPayload,
  result: PortfolioAnalysisResult,
  shocks: HypotheticalShockInput[]
): HypotheticalShockResult | null {
  const startIdx = pricesData.dates.indexOf(result.commonStartDate);
  const endIdx = pricesData.dates.indexOf(result.endDate);
  if (startIdx < 0 || endIdx <= startIdx) return null;
  const tickers = result.normalizedWeights.map((h) => h.ticker);
  const weights = result.normalizedWeights.map((h) => h.weight);
  const assetDailyReturns = tickers.map((t) =>
    computeDailyReturnsFromPrices(forwardFillPriceSlice(pricesData.series[t], startIdx, endIdx))
  );
  return estimateHypotheticalShock(
    assetDailyReturns,
    weights,
    tickers,
    pricesData,
    startIdx,
    endIdx,
    shocks,
    result.terminalValueUsd > 0 ? result.terminalValueUsd : result.initialCapital
  );
}

const ALL_REBALANCE_MODES: RebalanceMode[] = [
  "monthly",
  "quarterly",
  "annual",
  "threshold_5",
  "buy_and_hold",
];

/**
 * Fast side-by-side comparison across all 5 rebalancing frequencies using identical window & cost settings (< 2ms).
 */
export function compareRebalanceStrategies(
  pricesData: UniversePricesPayload,
  holdingsInput: PortfolioHolding[],
  options: Omit<PortfolioRunOptions, "rebalanceMode"> = {}
): RebalanceComparisonRow[] {
  const normalized = normalizeHoldings(holdingsInput);
  if (normalized.length === 0 || pricesData.dates.length < 30) return [];

  const benchmark = options.benchmark ?? "SPY";
  const rf = (options.riskFreeRatePct ?? 0) / 100;
  const txCostBps = Math.max(0, options.txCostBps ?? 0);
  const requestedWindowYears =
    options.windowYears != null && Number.isFinite(options.windowYears) && options.windowYears > 0
      ? options.windowYears
      : null;

  const benchTickers = benchmark === "CLASSIC_60_40" ? ["SPY", "IEF"] : [benchmark];
  let commonStartIdx = 0;
  for (const t of new Set([...normalized.map((h) => h.ticker), ...benchTickers])) {
    const arr = pricesData.series[t];
    if (!arr) return [];
    const firstIdx = arr.findIndex((v) => v !== null && v > 0);
    if (firstIdx < 0) return [];
    if (firstIdx > commonStartIdx) commonStartIdx = firstIdx;
  }

  const endIdx = pricesData.dates.length - 1;
  if (endIdx - commonStartIdx < 20) return [];
  let startIdx = commonStartIdx;
  if (requestedWindowYears !== null) {
    const targetPoints = Math.round(requestedWindowYears * 252) + 1;
    if (endIdx - commonStartIdx + 1 > targetPoints) {
      startIdx = endIdx - targetPoints + 1;
    }
  }

  const datesAfterDay0 = pricesData.dates.slice(startIdx + 1, endIdx + 1);
  const weights = normalized.map((h) => h.weight);
  const assetDailyReturns = normalized.map((h) =>
    computeDailyReturnsFromPrices(forwardFillPriceSlice(pricesData.series[h.ticker], startIdx, endIdx))
  );
  const nDays = datesAfterDay0.length;

  return ALL_REBALANCE_MODES.map((mode) => {
    const sim = simulatePortfolioReturnsWithStats(assetDailyReturns, weights, datesAfterDay0, mode, txCostBps);
    const curve = equityAndDrawdown(sim.returns);
    const endEq = curve.equity[curve.equity.length - 1];
    const cagr = endEq > 0 ? Math.pow(endEq / 100, 252 / nDays) - 1 : -1;
    const annVol = stdSample(sim.returns) * Math.sqrt(252);
    const sharpe = annVol > 1e-8 ? (cagr - rf) / annVol : 0;
    const absDd = Math.abs(curve.maxDrawdownPct) / 100;
    const calmar = absDd > 1e-8 ? cagr / absDd : 0;
    return {
      mode,
      cagrPct: safeZero(cagr * 100, 2),
      volPct: safeZero(annVol * 100, 2),
      maxDrawdownPct: safeZero(curve.maxDrawdownPct, 2),
      sharpe: safeZero(sharpe, 2),
      calmar: safeZero(calmar, 2),
      annualTurnoverPct: safeZero(sim.annualizedTurnoverPct, 1),
      totalCostDragPct: safeZero(sim.totalCostDragPct, 2),
    };
  });
}

/**
 * Strict out-of-sample Walk-Forward Risk Parity (ERC) strategy:
 * Every quarter (63 trading days), estimates Ledoit-Wolf shrunk covariance using ONLY the trailing
 * 252 trading days [d-252, d) (zero look-ahead), solves exact ERC weights, and holds OOS with txCostBps.
 * Returns null if fewer than 2 investable holdings or fewer than 280 price days in window.
 */
export function runWalkForwardErc(
  pricesData: UniversePricesPayload,
  holdings: HoldingInput[],
  options: PortfolioRunOptions = {}
): WalkForwardErcResult | null {
  const normalized = normalizeHoldings(holdings);
  const k = normalized.length;
  if (k < 2 || pricesData.dates.length < 280) return null;

  const rebalanceMode = options.rebalanceMode ?? "monthly";
  const benchmark = options.benchmark ?? "SPY";
  const rf = (options.riskFreeRatePct ?? 0) / 100;
  const txCostBps = Math.max(0, options.txCostBps ?? 0);
  const requestedWindowYears =
    options.windowYears != null && Number.isFinite(options.windowYears) && options.windowYears > 0
      ? options.windowYears
      : null;

  const benchTickers = benchmark === "CLASSIC_60_40" ? ["SPY", "IEF"] : [benchmark];
  let commonStartIdx = 0;
  for (const t of new Set([...normalized.map((h) => h.ticker), ...benchTickers])) {
    const arr = pricesData.series[t];
    if (!arr) return null;
    const firstIdx = arr.findIndex((v) => v !== null && v > 0);
    if (firstIdx < 0) return null;
    if (firstIdx > commonStartIdx) commonStartIdx = firstIdx;
  }

  const endIdx = pricesData.dates.length - 1;
  let startIdx = commonStartIdx;
  if (requestedWindowYears !== null) {
    const targetPoints = Math.round(requestedWindowYears * 252) + 1;
    if (endIdx - commonStartIdx + 1 > targetPoints) {
      startIdx = endIdx - targetPoints + 1;
    }
  }

  const dates = pricesData.dates.slice(startIdx, endIdx + 1);
  if (dates.length < 280) return null;

  const datesAfterDay0 = dates.slice(1);
  const nDays = datesAfterDay0.length;
  const weights = normalized.map((h) => h.weight);
  const assetDailyReturns = normalized.map((h) =>
    computeDailyReturnsFromPrices(forwardFillPriceSlice(pricesData.series[h.ticker], startIdx, endIdx))
  );

  // Anchor OOS curve at index 252 to main portfolio equity on that exact date for clean overlay
  const mainSim = simulatePortfolioReturnsWithStats(
    assetDailyReturns,
    weights,
    datesAfterDay0,
    rebalanceMode,
    txCostBps
  );
  const mainCurve = equityAndDrawdown(mainSim.returns);
  const lookback = 252;
  const stepDays = 63;
  const anchorEq = mainCurve.equity[lookback] ?? 100;

  const equityCurve: (number | null)[] = new Array<number | null>(dates.length).fill(null);
  equityCurve[lookback] = safeZero(anchorEq, 2);

  const oosReturns: number[] = [];
  const costRate = txCostBps / 10000;
  let curW = new Array<number>(k).fill(1 / k);
  let curEq = anchorEq;
  let totalOneWayTurnover = 0;
  let rebalanceCount = 0;

  for (let d = lookback; d < nDays; d++) {
    let dayCost = 0;
    if ((d - lookback) % stepDays === 0) {
      // Strictly trailing [d - 252, d): zero look-ahead
      const winReturns = assetDailyReturns.map((r) => r.slice(d - lookback, d));
      const { cov } = computeLedoitWolfCovariance(winReturns, true);
      const covAnn = cov.map((row) => row.map((v) => v * 252));
      const targetW = solveRiskParityWeights(covAnn);

      if (rebalanceCount > 0) {
        let absDiff = 0;
        for (let i = 0; i < k; i++) absDiff += Math.abs(targetW[i] - curW[i]);
        const oneWay = 0.5 * absDiff;
        totalOneWayTurnover += oneWay;
        dayCost = Math.min(0.99, oneWay * costRate);
      }
      curW = targetW;
      rebalanceCount += 1;
    }

    let dayRet = 0;
    const nextVals = new Array<number>(k);
    let totalNext = 0;
    for (let i = 0; i < k; i++) {
      const r = assetDailyReturns[i][d];
      dayRet += curW[i] * r;
      const v = curW[i] * (1 + r);
      nextVals[i] = v;
      totalNext += v;
    }
    const netRet = (1 - dayCost) * (1 + dayRet) - 1;
    oosReturns.push(netRet);
    curEq *= 1 + netRet;
    if (curEq < 0) curEq = 0;
    equityCurve[d + 1] = safeZero(curEq, 2);

    if (totalNext > 0) {
      for (let i = 0; i < k; i++) curW[i] = nextVals[i] / totalNext;
    }
  }

  const oosCurve = equityAndDrawdown(oosReturns);
  const oosDays = oosReturns.length;
  const oosEndEq = oosCurve.equity[oosCurve.equity.length - 1];
  const cagr = oosEndEq > 0 ? Math.pow(oosEndEq / 100, 252 / oosDays) - 1 : -1;
  const annVol = stdSample(oosReturns) * Math.sqrt(252);
  const sharpe = annVol > 1e-8 ? (cagr - rf) / annVol : 0;
  const absDd = Math.abs(oosCurve.maxDrawdownPct) / 100;
  const calmar = absDd > 1e-8 ? cagr / absDd : 0;
  const oosYears = oosDays / 252;

  return {
    dates,
    equityCurve,
    cagrPct: safeZero(cagr * 100, 2),
    volPct: safeZero(annVol * 100, 2),
    maxDrawdownPct: safeZero(oosCurve.maxDrawdownPct, 2),
    sharpe: safeZero(sharpe, 2),
    calmar: safeZero(calmar, 2),
    annualTurnoverPct: oosYears > 0 ? safeZero((totalOneWayTurnover / oosYears) * 100, 1) : 0,
    rebalanceCount,
  };
}
