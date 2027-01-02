/**
 * Institutional risk analytics extensions (zero static JSON schema changes):
 * - Tail/win-rate/Ulcer/Omega/Cornish-Fisher metrics
 * - Top-5 drawdown lifecycle episodes
 * - 6-factor proxy OLS attribution
 * - Hypothetical macro shock simulator
 * - Moving Block Bootstrap Monte Carlo forecast with DCA
 */

import type { UniversePricesPayload } from "./types";

export interface AdvancedTailStats {
  dailyWinRatePct: number;
  monthlyWinRatePct: number;
  profitFactor: number | null;
  payoffRatio: number | null;
  omegaRatio: number | null;
  tailRatio: number | null;
  ulcerIndex: number;
  martinRatio: number;
  cornishFisherVar95Pct: number;
}

export interface DrawdownEpisode {
  rank: number;
  peakDate: string;
  troughDate: string;
  recoveryDate: string | null;
  depthPct: number;
  declineDays: number;
  recoveryDays: number | null;
  totalDays: number;
  recovered: boolean;
}

export interface FactorExposureItem {
  id: string;
  name: string;
  proxyLabel: string;
  beta: number;
  tStat: number;
  annContribPct: number;
}

export interface FactorAttributionResult {
  factors: FactorExposureItem[];
  rSquared: number;
  adjRSquared: number;
  annResidualAlphaPct: number;
  sampleDays: number;
}

export interface HypotheticalShockInput {
  factorTicker: string; // e.g. "SPY", "TLT", "USO", "GLD"
  shockPct: number; // e.g. -20 for -20%
}

export interface HypotheticalShockResult {
  estimatedPortfolioImpactPct: number;
  estimatedPortfolioImpactUsd: number;
  assetImpacts: {
    ticker: string;
    weightPct: number;
    betaToFactor: number;
    estimatedAssetReturnPct: number;
    contributionPct: number;
  }[];
  appliedShocks: HypotheticalShockInput[];
}

export interface BootstrapPercentilePath {
  month: number;
  label: string;
  p5: number;
  p25: number;
  p50: number;
  p75: number;
  p95: number;
  invested: number;
}

export interface BootstrapForecastResult {
  horizonYears: number;
  pathsCount: number;
  blockSize: number;
  initialCapital: number;
  monthlyDca: number;
  totalInvested: number;
  terminalP5: number;
  terminalP25: number;
  terminalP50: number;
  terminalP75: number;
  terminalP95: number;
  probLossPct: number;
  probDoublePct: number;
  trajectory: BootstrapPercentilePath[];
}

function safeNum(val: number, decimals: number): number {
  if (!Number.isFinite(val)) return 0;
  const r = Number(val.toFixed(decimals));
  return r === 0 ? 0 : r;
}

function forwardFillSlice(
  series: (number | null)[] | undefined,
  startIdx: number,
  endIdx: number
): number[] | null {
  if (!series || endIdx < startIdx) return null;
  let lastValid: number | null = null;
  const out = new Array<number>(endIdx - startIdx + 1);
  for (let idx = startIdx; idx <= endIdx; idx++) {
    const v = series[idx];
    if (v !== null && v !== undefined && Number.isFinite(v) && v > 0) {
      lastValid = v;
      out[idx - startIdx] = v;
    } else if (lastValid !== null) {
      out[idx - startIdx] = lastValid;
    } else {
      return null; // not listed at startIdx
    }
  }
  return out;
}

function pricesToReturns(prices: number[]): number[] {
  const out = new Array<number>(Math.max(0, prices.length - 1));
  for (let i = 1; i < prices.length; i++) {
    out[i - 1] = prices[i - 1] > 0 ? prices[i] / prices[i - 1] - 1 : 0;
  }
  return out;
}

export function computeAdvancedTailStats(
  dailyReturns: number[],
  drawdownPct: number[],
  monthlyHeatmap: { year: number; months: (number | null)[] }[],
  cagr: number,
  rf: number,
  skewness: number,
  excessKurtosis: number
): AdvancedTailStats {
  const n = dailyReturns.length;
  if (n === 0) {
    return {
      dailyWinRatePct: 0,
      monthlyWinRatePct: 0,
      profitFactor: null,
      payoffRatio: null,
      omegaRatio: null,
      tailRatio: null,
      ulcerIndex: 0,
      martinRatio: 0,
      cornishFisherVar95Pct: 0,
    };
  }

  let wins = 0;
  let losses = 0;
  let gainSum = 0;
  let lossSum = 0;
  const dailyRf = rf / 252;
  let omegaUp = 0;
  let omegaDown = 0;

  let meanD = 0;
  for (let i = 0; i < n; i++) {
    const r = dailyReturns[i];
    meanD += r;
    if (r > 0) {
      wins += 1;
      gainSum += r;
    } else if (r < 0) {
      losses += 1;
      lossSum += -r;
    }
    const diff = r - dailyRf;
    if (diff > 0) omegaUp += diff;
    else omegaDown += -diff;
  }
  meanD /= n;

  let varSum = 0;
  for (let i = 0; i < n; i++) {
    const d = dailyReturns[i] - meanD;
    varSum += d * d;
  }
  const stdD = n > 1 ? Math.sqrt(varSum / (n - 1)) : 0;

  // Monthly win rate
  let mTotal = 0;
  let mWins = 0;
  for (const row of monthlyHeatmap) {
    for (const m of row.months) {
      if (m !== null) {
        mTotal += 1;
        if (m > 0) mWins += 1;
      }
    }
  }

  // Tail ratio: P95 / |P5|
  const sorted = [...dailyReturns].sort((a, b) => a - b);
  const p5 = sorted[Math.max(0, Math.min(n - 1, Math.ceil(0.05 * n) - 1))];
  const p95 = sorted[Math.max(0, Math.min(n - 1, Math.floor(0.95 * (n - 1))))];
  const tailRatio = Math.abs(p5) > 1e-8 ? safeNum(p95 / Math.abs(p5), 2) : null;

  // Ulcer Index = sqrt(mean(ddPct^2))
  let ddSq = 0;
  for (let i = 0; i < drawdownPct.length; i++) ddSq += drawdownPct[i] * drawdownPct[i];
  const ulcer = drawdownPct.length > 0 ? Math.sqrt(ddSq / drawdownPct.length) : 0;
  const martin = ulcer > 1e-6 ? ((cagr - rf) * 100) / ulcer : 0;

  // Cornish-Fisher Modified VaR (95%, z = -1.6448536)
  const z = -1.6448536;
  const z2 = z * z;
  const s = skewness;
  const k = excessKurtosis;
  const zCf = z + ((z2 - 1) * s) / 6 + ((z2 * z - 3 * z) * k) / 24 - ((2 * z2 * z - 5 * z) * s * s) / 36;
  const cfVar95Pct = (meanD + zCf * stdD) * 100;

  const avgWin = wins > 0 ? gainSum / wins : 0;
  const avgLoss = losses > 0 ? lossSum / losses : 0;

  return {
    dailyWinRatePct: safeNum((wins / n) * 100, 1),
    monthlyWinRatePct: mTotal > 0 ? safeNum((mWins / mTotal) * 100, 1) : 0,
    profitFactor: lossSum > 1e-12 ? safeNum(gainSum / lossSum, 2) : null,
    payoffRatio: avgLoss > 1e-12 ? safeNum(avgWin / avgLoss, 2) : null,
    omegaRatio: omegaDown > 1e-12 ? safeNum(omegaUp / omegaDown, 2) : null,
    tailRatio,
    ulcerIndex: safeNum(ulcer, 2),
    martinRatio: safeNum(martin, 2),
    cornishFisherVar95Pct: safeNum(cfVar95Pct, 2),
  };
}

export function computeTopDrawdowns(
  dates: string[],
  equity: number[],
  topN: number = 5
): DrawdownEpisode[] {
  const n = Math.min(dates.length, equity.length);
  if (n < 2) return [];

  const episodes: Omit<DrawdownEpisode, "rank">[] = [];
  let peakVal = equity[0];
  let peakIdx = 0;
  let troughVal = equity[0];
  let troughIdx = 0;
  let inDrawdown = false;

  for (let i = 1; i < n; i++) {
    const val = equity[i];
    if (val >= peakVal) {
      if (inDrawdown && troughVal < peakVal) {
        const depthPct = ((troughVal / peakVal) - 1) * 100;
        episodes.push({
          peakDate: dates[peakIdx],
          troughDate: dates[troughIdx],
          recoveryDate: dates[i],
          depthPct: safeNum(depthPct, 2),
          declineDays: troughIdx - peakIdx,
          recoveryDays: i - troughIdx,
          totalDays: i - peakIdx,
          recovered: true,
        });
      }
      peakVal = val;
      peakIdx = i;
      troughVal = val;
      troughIdx = i;
      inDrawdown = false;
    } else {
      inDrawdown = true;
      if (val < troughVal) {
        troughVal = val;
        troughIdx = i;
      }
    }
  }

  if (inDrawdown && troughVal < peakVal) {
    const depthPct = ((troughVal / peakVal) - 1) * 100;
    episodes.push({
      peakDate: dates[peakIdx],
      troughDate: dates[troughIdx],
      recoveryDate: null,
      depthPct: safeNum(depthPct, 2),
      declineDays: troughIdx - peakIdx,
      recoveryDays: null,
      totalDays: n - 1 - peakIdx,
      recovered: false,
    });
  }

  episodes.sort((a, b) => a.depthPct - b.depthPct);
  return episodes.slice(0, topN).map((ep, idx) => ({ rank: idx + 1, ...ep }));
}

function invertMatrix(mat: number[][]): number[][] | null {
  const n = mat.length;
  const aug: number[][] = mat.map((row, i) => [
    ...row,
    ...Array.from({ length: n }, (_, j) => (i === j ? 1 : 0)),
  ]);
  for (let col = 0; col < n; col++) {
    let pivot = col;
    for (let r = col + 1; r < n; r++) {
      if (Math.abs(aug[r][col]) > Math.abs(aug[pivot][col])) pivot = r;
    }
    if (Math.abs(aug[pivot][col]) < 1e-14) return null;
    if (pivot !== col) {
      const tmp = aug[col];
      aug[col] = aug[pivot];
      aug[pivot] = tmp;
    }
    const div = aug[col][col];
    for (let j = 0; j < 2 * n; j++) aug[col][j] /= div;
    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const factor = aug[r][col];
      for (let j = 0; j < 2 * n; j++) aug[r][j] -= factor * aug[col][j];
    }
  }
  return aug.map((row) => row.slice(n));
}

interface FactorSpec {
  id: string;
  name: string;
  proxyLabel: string;
  longTicker: string;
  shortTicker?: string;
}

const FACTOR_SPECS: FactorSpec[] = [
  { id: "market", name: "Market", proxyLabel: "SPY", longTicker: "SPY" },
  { id: "duration", name: "Duration", proxyLabel: "TLT - SHY", longTicker: "TLT", shortTicker: "SHY" },
  { id: "credit", name: "Credit", proxyLabel: "HYG - LQD", longTicker: "HYG", shortTicker: "LQD" },
  { id: "size", name: "Size", proxyLabel: "IWM - SPY", longTicker: "IWM", shortTicker: "SPY" },
  { id: "style", name: "Growth vs Value", proxyLabel: "QQQ - SCHD", longTicker: "QQQ", shortTicker: "SCHD" },
  { id: "gold", name: "Inflation / Gold", proxyLabel: "GLD", longTicker: "GLD" },
];

export function computeFactorAttribution(
  portReturns: number[],
  pricesData: UniversePricesPayload,
  startIdx: number,
  endIdx: number,
  dailyRf: number = 0
): FactorAttributionResult | null {
  const n = portReturns.length;
  if (n < 30) return null;

  const activeSpecs: { spec: FactorSpec; returns: number[] }[] = [];
  for (const spec of FACTOR_SPECS) {
    const longPx = forwardFillSlice(pricesData.series[spec.longTicker], startIdx, endIdx);
    if (!longPx) continue;
    const longR = pricesToReturns(longPx);
    if (spec.shortTicker) {
      const shortPx = forwardFillSlice(pricesData.series[spec.shortTicker], startIdx, endIdx);
      if (!shortPx) continue;
      const shortR = pricesToReturns(shortPx);
      const spread = longR.map((v, i) => v - shortR[i]);
      activeSpecs.push({ spec, returns: spread });
    } else {
      activeSpecs.push({ spec, returns: longR });
    }
  }
  const p = activeSpecs.length;
  if (p === 0 || n <= p + 2) return null;

  const cols = p + 1; // col 0 = intercept
  const xtx: number[][] = Array.from({ length: cols }, () => new Array<number>(cols).fill(0));
  const xty = new Array<number>(cols).fill(0);
  const y = portReturns.map((r) => r - dailyRf);

  for (let t = 0; t < n; t++) {
    const row = new Array<number>(cols);
    row[0] = 1;
    for (let j = 0; j < p; j++) {
      row[j + 1] = activeSpecs[j].spec.shortTicker
        ? activeSpecs[j].returns[t]
        : activeSpecs[j].returns[t] - dailyRf;
    }
    for (let a = 0; a < cols; a++) {
      xty[a] += row[a] * y[t];
      for (let b = a; b < cols; b++) {
        xtx[a][b] += row[a] * row[b];
      }
    }
  }
  for (let a = 0; a < cols; a++) {
    for (let b = 0; b < a; b++) xtx[a][b] = xtx[b][a];
    if (a > 0) xtx[a][a] += 1e-10; // tiny ridge for numerical stability
  }

  const inv = invertMatrix(xtx);
  if (!inv) return null;
  const coef = new Array<number>(cols).fill(0);
  for (let a = 0; a < cols; a++) {
    for (let b = 0; b < cols; b++) coef[a] += inv[a][b] * xty[b];
  }

  let yMean = 0;
  for (let t = 0; t < n; t++) yMean += y[t];
  yMean /= n;
  let ssTot = 0;
  let ssRes = 0;
  for (let t = 0; t < n; t++) {
    let pred = coef[0];
    for (let j = 0; j < p; j++) {
      const fVal = activeSpecs[j].spec.shortTicker
        ? activeSpecs[j].returns[t]
        : activeSpecs[j].returns[t] - dailyRf;
      pred += coef[j + 1] * fVal;
    }
    const err = y[t] - pred;
    ssRes += err * err;
    const dy = y[t] - yMean;
    ssTot += dy * dy;
  }

  const dof = Math.max(1, n - cols);
  const sigma2 = ssRes / dof;
  const r2 = ssTot > 1e-16 ? Math.max(0, Math.min(1, 1 - ssRes / ssTot)) : 0;
  const adjR2 = Math.max(0, 1 - ((1 - r2) * (n - 1)) / dof);

  const factors: FactorExposureItem[] = activeSpecs.map((item, j) => {
    const beta = coef[j + 1];
    const se = Math.sqrt(Math.max(1e-18, sigma2 * inv[j + 1][j + 1]));
    const tStat = beta / se;
    let fMean = 0;
    for (let t = 0; t < n; t++) {
      fMean += item.spec.shortTicker ? item.returns[t] : item.returns[t] - dailyRf;
    }
    fMean /= n;
    return {
      id: item.spec.id,
      name: item.spec.name,
      proxyLabel: item.spec.proxyLabel,
      beta: safeNum(beta, 3),
      tStat: safeNum(tStat, 2),
      annContribPct: safeNum(beta * fMean * 252 * 100, 2),
    };
  });

  return {
    factors,
    rSquared: safeNum(r2, 4),
    adjRSquared: safeNum(adjR2, 4),
    annResidualAlphaPct: safeNum(coef[0] * 252 * 100, 2),
    sampleDays: n,
  };
}

/**
 * Estimate conditional portfolio impact under one or multiple hypothetical macro factor shocks
 * using multivariate linear projection E[r_i | r_F = shock] = Cov(r_i, r_F) * Cov(r_F)^(-1) * shock.
 */
export function estimateHypotheticalShock(
  assetDailyReturns: number[][],
  weights: number[],
  tickers: string[],
  pricesData: UniversePricesPayload,
  startIdx: number,
  endIdx: number,
  shocks: HypotheticalShockInput[],
  initialCapital: number = 10000
): HypotheticalShockResult | null {
  const k = tickers.length;
  const n = k > 0 ? assetDailyReturns[0].length : 0;
  if (k === 0 || n < 20) return null;

  const validShocks: { input: HypotheticalShockInput; returns: number[]; mean: number }[] = [];
  for (const s of shocks) {
    if (!Number.isFinite(s.shockPct) || s.shockPct === 0) continue;
    const px = forwardFillSlice(pricesData.series[s.factorTicker], startIdx, endIdx);
    if (!px) continue;
    const r = pricesToReturns(px);
    if (r.length !== n) continue;
    let m = 0;
    for (let t = 0; t < n; t++) m += r[t];
    validShocks.push({ input: s, returns: r, mean: m / n });
  }
  const mF = validShocks.length;
  if (mF === 0) {
    return {
      estimatedPortfolioImpactPct: 0,
      estimatedPortfolioImpactUsd: 0,
      assetImpacts: tickers.map((t, i) => ({
        ticker: t,
        weightPct: safeNum(weights[i] * 100, 2),
        betaToFactor: 0,
        estimatedAssetReturnPct: 0,
        contributionPct: 0,
      })),
      appliedShocks: [],
    };
  }

  // Factor covariance matrix (mF x mF)
  const fCov: number[][] = Array.from({ length: mF }, () => new Array<number>(mF).fill(0));
  for (let a = 0; a < mF; a++) {
    for (let b = a; b < mF; b++) {
      let s = 0;
      const ra = validShocks[a].returns;
      const rb = validShocks[b].returns;
      const ma = validShocks[a].mean;
      const mb = validShocks[b].mean;
      for (let t = 0; t < n; t++) s += (ra[t] - ma) * (rb[t] - mb);
      const val = s / (n - 1);
      fCov[a][b] = val;
      fCov[b][a] = val;
    }
    fCov[a][a] += 1e-12;
  }
  const fCovInv = invertMatrix(fCov);
  if (!fCovInv) return null;

  const shockVec = validShocks.map((s) => s.input.shockPct / 100);
  const invShock = new Array<number>(mF).fill(0);
  for (let a = 0; a < mF; a++) {
    for (let b = 0; b < mF; b++) invShock[a] += fCovInv[a][b] * shockVec[b];
  }

  let totalImpactPct = 0;
  const assetImpacts = tickers.map((ticker, i) => {
    const ar = assetDailyReturns[i];
    let aMean = 0;
    for (let t = 0; t < n; t++) aMean += ar[t];
    aMean /= n;

    let estRet = 0;
    let leadBeta = 0;
    for (let a = 0; a < mF; a++) {
      let covAF = 0;
      const fr = validShocks[a].returns;
      const fm = validShocks[a].mean;
      for (let t = 0; t < n; t++) covAF += (ar[t] - aMean) * (fr[t] - fm);
      covAF /= n - 1;
      estRet += covAF * invShock[a];
      if (a === 0) leadBeta = covAF / Math.max(1e-12, fCov[0][0]);
    }
    const clampedRetPct = Math.max(-99, Math.min(500, estRet * 100));
    const contribPct = weights[i] * clampedRetPct;
    totalImpactPct += contribPct;
    return {
      ticker,
      weightPct: safeNum(weights[i] * 100, 2),
      betaToFactor: safeNum(leadBeta, 2),
      estimatedAssetReturnPct: safeNum(clampedRetPct, 2),
      contributionPct: safeNum(contribPct, 2),
    };
  });

  const clampedPortPct = Math.max(-99, totalImpactPct);
  return {
    estimatedPortfolioImpactPct: safeNum(clampedPortPct, 2),
    estimatedPortfolioImpactUsd: safeNum((initialCapital * clampedPortPct) / 100, 2),
    assetImpacts,
    appliedShocks: validShocks.map((v) => v.input),
  };
}

function bootstrapRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function quantileSorted(sorted: Float64Array, q: number): number {
  const n = sorted.length;
  if (n === 0) return 0;
  const pos = q * (n - 1);
  const lo = Math.floor(pos);
  const hi = Math.min(n - 1, Math.ceil(pos));
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
}

export interface BootstrapForecastOptions {
  horizonYears?: 1 | 3 | 5;
  paths?: number;
  blockSize?: number;
  initialCapital?: number;
  monthlyDca?: number;
  seed?: number;
}

/**
 * Moving Block Bootstrap Monte Carlo forecast preserving volatility clustering & fat tails.
 * Evaluates 1,000 paths with Float64Array buffers in ~8-15ms client-side.
 */
export function runBootstrapForecast(
  dailyReturns: number[],
  options: BootstrapForecastOptions = {}
): BootstrapForecastResult | null {
  const n = dailyReturns.length;
  if (n < 20) return null;

  const horizonYears = options.horizonYears ?? 3;
  const paths = Math.max(100, Math.min(3000, Math.round(options.paths ?? 1000)));
  const blockSize = Math.max(1, Math.min(n, Math.round(options.blockSize ?? 10)));
  const initialCapital = Math.max(100, options.initialCapital ?? 10000);
  const monthlyDca = Math.max(0, options.monthlyDca ?? 0);
  const months = horizonYears * 12;
  const daysPerMonth = 21;
  const totalDays = months * daysPerMonth;
  const maxStart = Math.max(1, n - blockSize + 1);
  const rand = bootstrapRng(options.seed ?? 20270102);

  // Store wealth at each month checkpoint [month][path]
  const checkpoints: Float64Array[] = Array.from({ length: months + 1 }, () => new Float64Array(paths));
  checkpoints[0].fill(initialCapital);

  const retArr = Float64Array.from(dailyReturns);
  for (let p = 0; p < paths; p++) {
    let wealth = initialCapital;
    let dayIdx = 0;
    let monthIdx = 1;
    let nextMonthDay = daysPerMonth;
    while (dayIdx < totalDays) {
      const start = Math.floor(rand() * maxStart);
      const end = Math.min(blockSize, totalDays - dayIdx);
      for (let b = 0; b < end; b++) {
        wealth *= 1 + retArr[start + b];
        if (wealth < 0) wealth = 0;
        dayIdx += 1;
        if (dayIdx === nextMonthDay && monthIdx <= months) {
          if (monthlyDca > 0) wealth += monthlyDca;
          checkpoints[monthIdx][p] = wealth;
          monthIdx += 1;
          nextMonthDay += daysPerMonth;
        }
      }
    }
  }

  const trajectory: BootstrapPercentilePath[] = [];
  for (let m = 0; m <= months; m++) {
    const col = checkpoints[m];
    col.sort();
    const invested = initialCapital + m * monthlyDca;
    trajectory.push({
      month: m,
      label: m === 0 ? "0M" : m % 12 === 0 ? `${m / 12}Y` : `${m}M`,
      p5: safeNum(quantileSorted(col, 0.05), 2),
      p25: safeNum(quantileSorted(col, 0.25), 2),
      p50: safeNum(quantileSorted(col, 0.5), 2),
      p75: safeNum(quantileSorted(col, 0.75), 2),
      p95: safeNum(quantileSorted(col, 0.95), 2),
      invested: safeNum(invested, 2),
    });
  }

  const terminal = checkpoints[months];
  const totalInvested = initialCapital + months * monthlyDca;
  let lossCount = 0;
  let doubleCount = 0;
  for (let p = 0; p < paths; p++) {
    if (terminal[p] < totalInvested) lossCount += 1;
    if (terminal[p] >= totalInvested * 2) doubleCount += 1;
  }
  const last = trajectory[months];

  return {
    horizonYears,
    pathsCount: paths,
    blockSize,
    initialCapital: safeNum(initialCapital, 2),
    monthlyDca: safeNum(monthlyDca, 2),
    totalInvested: safeNum(totalInvested, 2),
    terminalP5: last.p5,
    terminalP25: last.p25,
    terminalP50: last.p50,
    terminalP75: last.p75,
    terminalP95: last.p95,
    probLossPct: safeNum((lossCount / paths) * 100, 1),
    probDoublePct: safeNum((doubleCount / paths) * 100, 1),
    trajectory,
  };
}

export interface AssetContributionItem {
  ticker: string;
  targetWeightPct: number;
  avgWeightPct: number;
  standaloneCagrPct: number;
  standaloneVolPct: number;
  cumReturnContribPct: number;
  annReturnContribPct: number;
  returnSharePct: number | null;
  dollarPnlContrib: number;
  riskContribPct: number;
  returnToRiskRatio: number | null;
  maxDdContribPct: number;
}

export interface AssetAttributionSummary {
  grossTotalReturnPct: number;
  grossCagrPct: number;
  grossDollarGainUsd: number;
  grossMaxDdPct: number;
  items: AssetContributionItem[];
}

function carinoFactor(ret: number): number {
  if (1 + ret <= 1e-12) return 1;
  return Math.abs(ret) > 1e-9 ? Math.log(1 + ret) / ret : 1;
}

/**
 * Exact Carino (1999) logarithmic return attribution, peak-to-trough max drawdown attribution,
 * and daily compounded dollar P&L attribution (including initial capital & monthly DCA).
 */
export function computeAssetContributions(params: {
  tickers: string[];
  targetWeights: number[];
  assetDailyReturns: number[][];
  dailyStartWeights: number[][];
  grossPortReturns: number[];
  dates: string[];
  initialCapital: number;
  monthlyDca: number;
  riskContribByTicker: Map<string, number>;
  maxDdPeakIdx: number;
  maxDdTroughIdx: number;
}): AssetAttributionSummary {
  const {
    tickers,
    targetWeights,
    assetDailyReturns,
    dailyStartWeights,
    grossPortReturns,
    dates,
    initialCapital,
    monthlyDca,
    riskContribByTicker,
    maxDdPeakIdx,
    maxDdTroughIdx,
  } = params;
  const k = tickers.length;
  const nDays = grossPortReturns.length;
  if (k === 0 || nDays === 0) {
    return { grossTotalReturnPct: 0, grossCagrPct: 0, grossDollarGainUsd: 0, grossMaxDdPct: 0, items: [] };
  }

  let grossEq = 1;
  const kDaily = new Float64Array(nDays);
  for (let d = 0; d < nDays; d++) {
    const r = grossPortReturns[d];
    grossEq *= 1 + r;
    kDaily[d] = carinoFactor(r);
  }
  const years = nDays / 252;
  const grossTotalRet = grossEq - 1;
  const grossCagr = grossEq > 1e-12 ? Math.pow(grossEq, 1 / years) - 1 : -1;
  const kCum = carinoFactor(grossTotalRet);
  const kAnn = carinoFactor(grossCagr);

  const hasDdWindow = maxDdTroughIdx > maxDdPeakIdx && maxDdPeakIdx >= 0 && maxDdTroughIdx <= nDays;
  let ddGrossEq = 1;
  if (hasDdWindow) {
    for (let d = maxDdPeakIdx; d < maxDdTroughIdx; d++) {
      ddGrossEq *= 1 + grossPortReturns[d];
    }
  }
  const ddGrossRet = hasDdWindow ? ddGrossEq - 1 : 0;
  const kDd = hasDdWindow ? carinoFactor(ddGrossRet) : 1;

  // Daily accumulators for exact telescopic identities
  const weightSum = new Float64Array(k);
  const logContrib = new Float64Array(k);
  const ddLogContrib = new Float64Array(k);
  const dollarPnl = new Float64Array(k);

  let grossWealth = initialCapital;
  let totalInvested = initialCapital;
  let prevYm = dates[0]?.slice(0, 7) ?? "";

  for (let d = 0; d < nDays; d++) {
    const ym = dates[d + 1]?.slice(0, 7) ?? prevYm;
    if (monthlyDca > 0 && ym !== prevYm) {
      grossWealth += monthlyDca;
      totalInvested += monthlyDca;
      prevYm = ym;
    }
    const wDay = dailyStartWeights[d];
    const kd = kDaily[d];
    const inDd = hasDdWindow && d >= maxDdPeakIdx && d < maxDdTroughIdx;
    for (let i = 0; i < k; i++) {
      const w = wDay[i];
      const r = assetDailyReturns[i][d];
      const wr = w * r;
      weightSum[i] += w;
      logContrib[i] += kd * wr;
      if (inDd) ddLogContrib[i] += kd * wr;
      dollarPnl[i] += grossWealth * wr;
    }
    grossWealth *= 1 + grossPortReturns[d];
    if (grossWealth < 0) grossWealth = 0;
  }

  const grossTotalReturnPct = safeNum(grossTotalRet * 100, 8);
  const grossCagrPct = safeNum(grossCagr * 100, 8);
  const grossDollarGainUsd = safeNum(grossWealth - totalInvested, 8);
  const grossMaxDdPct = safeNum(ddGrossRet * 100, 8);

  const items: AssetContributionItem[] = tickers.map((ticker, i) => {
    const rets = assetDailyReturns[i];
    let assetEq = 1;
    let sumR = 0;
    for (let d = 0; d < nDays; d++) {
      assetEq *= 1 + rets[d];
      sumR += rets[d];
    }
    const meanR = sumR / nDays;
    let varSum = 0;
    for (let d = 0; d < nDays; d++) {
      const diff = rets[d] - meanR;
      varSum += diff * diff;
    }
    const standaloneCagr = assetEq > 1e-12 ? (Math.pow(assetEq, 1 / years) - 1) * 100 : -100;
    const standaloneVol = nDays > 1 ? Math.sqrt(varSum / (nDays - 1)) * Math.sqrt(252) * 100 : 0;

    const cumContribPct = (logContrib[i] / kCum) * 100;
    const annContribPct = ((logContrib[i] / years) / kAnn) * 100;
    const returnSharePct =
      grossTotalRet > 1e-9 ? safeNum((cumContribPct / (grossTotalRet * 100)) * 100, 2) : null;
    const riskContribPct = safeNum(riskContribByTicker.get(ticker) ?? targetWeights[i] * 100, 2);
    const returnToRiskRatio =
      returnSharePct !== null && riskContribPct > 1.0
        ? safeNum(returnSharePct / riskContribPct, 2)
        : null;
    const maxDdContribPct = hasDdWindow ? safeNum((ddLogContrib[i] / kDd) * 100, 8) : 0;

    return {
      ticker,
      targetWeightPct: safeNum(targetWeights[i] * 100, 2),
      avgWeightPct: safeNum((weightSum[i] / nDays) * 100, 2),
      standaloneCagrPct: safeNum(standaloneCagr, 2),
      standaloneVolPct: safeNum(standaloneVol, 2),
      cumReturnContribPct: safeNum(cumContribPct, 8),
      annReturnContribPct: safeNum(annContribPct, 8),
      returnSharePct,
      dollarPnlContrib: safeNum(dollarPnl[i], 8),
      riskContribPct,
      returnToRiskRatio,
      maxDdContribPct,
    };
  });

  return {
    grossTotalReturnPct,
    grossCagrPct,
    grossDollarGainUsd,
    grossMaxDdPct,
    items,
  };
}

export interface PortfolioHealthMetrics {
  effectiveAssetsWeight: number;
  effectiveAssetsRisk: number;
  diversificationRatio: number;
  maxRiskSource: { ticker: string; riskContribPct: number };
  worstDdDrag: { ticker: string; maxDdContribPct: number };
  bestDdHedge: { ticker: string; maxDdContribPct: number } | null;
}

export function computePortfolioHealth(
  tickers: string[],
  weights: number[],
  covDaily: number[][],
  assetContributions: AssetContributionItem[]
): PortfolioHealthMetrics {
  const k = tickers.length;
  if (k === 0) {
    return {
      effectiveAssetsWeight: 0,
      effectiveAssetsRisk: 0,
      diversificationRatio: 1,
      maxRiskSource: { ticker: "", riskContribPct: 0 },
      worstDdDrag: { ticker: "", maxDdContribPct: 0 },
      bestDdHedge: null,
    };
  }

  let sumW2 = 0;
  for (let i = 0; i < k; i++) sumW2 += weights[i] * weights[i];
  const effW = sumW2 > 1e-12 ? 1 / sumW2 : k;

  let sumRc2 = 0;
  for (const item of assetContributions) {
    const r = item.riskContribPct / 100;
    sumRc2 += r * r;
  }
  const effR = sumRc2 > 1e-12 ? Math.min(k, 1 / sumRc2) : k;

  // Diversification ratio = (sum w_i * sigma_i) / sigma_p
  let weightedVolSum = 0;
  let portVar = 0;
  for (let i = 0; i < k; i++) {
    const sigI = Math.sqrt(Math.max(0, covDaily[i]?.[i] ?? 0));
    weightedVolSum += weights[i] * sigI;
    for (let j = 0; j < k; j++) {
      portVar += weights[i] * weights[j] * (covDaily[i]?.[j] ?? 0);
    }
  }
  const portVol = Math.sqrt(Math.max(0, portVar));
  const divRatio = portVol > 1e-12 ? Math.max(1, weightedVolSum / portVol) : 1;

  let maxRisk = assetContributions[0];
  let worstDd = assetContributions[0];
  let bestHedge: AssetContributionItem | null = null;
  for (const item of assetContributions) {
    if (item.riskContribPct > maxRisk.riskContribPct) maxRisk = item;
    if (item.maxDdContribPct < worstDd.maxDdContribPct) worstDd = item;
    if (item.maxDdContribPct > 1e-6 && (!bestHedge || item.maxDdContribPct > bestHedge.maxDdContribPct)) {
      bestHedge = item;
    }
  }

  return {
    effectiveAssetsWeight: safeNum(effW, 2),
    effectiveAssetsRisk: safeNum(effR, 2),
    diversificationRatio: safeNum(divRatio, 2),
    maxRiskSource: { ticker: maxRisk.ticker, riskContribPct: safeNum(maxRisk.riskContribPct, 2) },
    worstDdDrag: { ticker: worstDd.ticker, maxDdContribPct: safeNum(worstDd.maxDdContribPct, 2) },
    bestDdHedge: bestHedge
      ? { ticker: bestHedge.ticker, maxDdContribPct: safeNum(bestHedge.maxDdContribPct, 2) }
      : null,
  };
}
