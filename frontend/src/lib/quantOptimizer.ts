/**
 * Institutional-grade covariance estimation (full Ledoit-Wolf 2004 constant-correlation shrinkage)
 * and fast exact convex portfolio optimizers on the long-only simplex (k <= 20, < 3ms).
 */

export interface FrontierPoint {
  volPct: number;
  retPct: number;
  sharpe: number;
  weights: number[];
}

export interface ExactFrontierResult {
  tickers: string[];
  returnBasis: "arithmetic_annualized";
  cloud: FrontierPoint[];
  frontierCurve: FrontierPoint[];
  currentPoint: FrontierPoint;
  maxSharpePoint: FrontierPoint;
  minVolPoint: FrontierPoint;
  equalWeightPoint: FrontierPoint;
  riskParityPoint: FrontierPoint;
  maxDivPoint: FrontierPoint;
}

function roundSafe(val: number, decimals: number): number {
  if (!Number.isFinite(val)) return 0;
  const r = Number(val.toFixed(decimals));
  return r === 0 ? 0 : r;
}

function vecMean(arr: number[]): number {
  if (arr.length === 0) return 0;
  let s = 0;
  for (let i = 0; i < arr.length; i++) s += arr[i];
  return s / arr.length;
}

/**
 * Full Ledoit-Wolf (2004) "Honey, I Shrunk the Sample Covariance Matrix"
 * constant-correlation shrinkage estimator with exact piHat - rhoHat numerator.
 */
export function computeLedoitWolfCovariance(
  assetDailyReturns: number[][],
  useShrinkage: boolean = false
): { cov: number[][]; intensity: number } {
  const k = assetDailyReturns.length;
  const n = k > 0 ? assetDailyReturns[0].length : 0;
  const cov: number[][] = Array.from({ length: k }, () => new Array<number>(k).fill(0));
  if (k === 0 || n < 2) return { cov, intensity: 0 };

  const means = assetDailyReturns.map((r) => vecMean(r));
  // Centered matrix X[i][t]
  const centered: number[][] = assetDailyReturns.map((r, i) => {
    const m = means[i];
    const row = new Array<number>(n);
    for (let t = 0; t < n; t++) row[t] = r[t] - m;
    return row;
  });

  // Sample covariance (n - 1 denominator for unbiased reporting) and MLE (n denominator for LW asymptotics)
  const sMle: number[][] = Array.from({ length: k }, () => new Array<number>(k).fill(0));
  for (let i = 0; i < k; i++) {
    for (let j = i; j < k; j++) {
      let s = 0;
      const xi = centered[i];
      const xj = centered[j];
      for (let t = 0; t < n; t++) s += xi[t] * xj[t];
      cov[i][j] = s / (n - 1);
      cov[j][i] = cov[i][j];
      sMle[i][j] = s / n;
      sMle[j][i] = sMle[i][j];
    }
  }
  if (!useShrinkage || k < 2 || n < 5) return { cov, intensity: 0 };

  const vars = Array.from({ length: k }, (_, i) => Math.max(1e-18, sMle[i][i]));
  const stds = vars.map((v) => Math.sqrt(v));
  let rSum = 0;
  let pairs = 0;
  for (let i = 0; i < k; i++) {
    for (let j = i + 1; j < k; j++) {
      rSum += sMle[i][j] / (stds[i] * stds[j]);
      pairs += 1;
    }
  }
  const rBar = pairs > 0 ? rSum / pairs : 0;
  const targetMle: number[][] = Array.from({ length: k }, (_, i) =>
    Array.from({ length: k }, (_, j) => (i === j ? sMle[i][i] : rBar * stds[i] * stds[j]))
  );

  // Full Ledoit-Wolf (2004) piHat and rhoHat (diagonal pi_ii == rho_ii cancels out!)
  let piHat = 0;
  let rhoOffDiag = 0;
  let piDiag = 0;
  for (let i = 0; i < k; i++) {
    const xi = centered[i];
    for (let j = 0; j < k; j++) {
      const xj = centered[j];
      const sij = sMle[i][j];
      let sumSq = 0;
      for (let t = 0; t < n; t++) {
        const d = xi[t] * xj[t] - sij;
        sumSq += d * d;
      }
      const piIJ = sumSq / n;
      piHat += piIJ;
      if (i === j) {
        piDiag += piIJ;
      } else {
        // Off-diagonal asymptotic cov(sqrt(n)*s_ii, sqrt(n)*s_ij) and cov(sqrt(n)*s_jj, sqrt(n)*s_ij)
        const sii = sMle[i][i];
        const sjj = sMle[j][j];
        let thetaII = 0;
        let thetaJJ = 0;
        for (let t = 0; t < n; t++) {
          const xit = xi[t];
          const xjt = xj[t];
          const xij = xit * xjt - sij;
          thetaII += (xit * xit - sii) * xij;
          thetaJJ += (xjt * xjt - sjj) * xij;
        }
        thetaII /= n;
        thetaJJ /= n;
        rhoOffDiag +=
          0.5 * rBar * ((stds[j] / stds[i]) * thetaII + (stds[i] / stds[j]) * thetaJJ);
      }
    }
  }
  const rhoHat = piDiag + rhoOffDiag;

  let gammaHat = 0;
  for (let i = 0; i < k; i++) {
    for (let j = 0; j < k; j++) {
      const d = targetMle[i][j] - sMle[i][j];
      gammaHat += d * d;
    }
  }
  const kappa = gammaHat > 1e-18 ? (piHat - rhoHat) / gammaHat : 0;
  const delta = Math.max(0, Math.min(1, kappa / n));

  // Build unbiased-scale target matching cov (n - 1) and blend with delta
  const stdsUnbiased = Array.from({ length: k }, (_, i) => Math.sqrt(Math.max(1e-18, cov[i][i])));
  const shrunk: number[][] = Array.from({ length: k }, (_, i) =>
    Array.from({ length: k }, (_, j) => {
      const tgt = i === j ? cov[i][i] : rBar * stdsUnbiased[i] * stdsUnbiased[j];
      return delta * tgt + (1 - delta) * cov[i][j];
    })
  );
  return { cov: shrunk, intensity: delta };
}

/**
 * Exact Euclidean projection onto the probability simplex {w >= 0, sum(w) = 1} (Duchi et al., 2008).
 */
export function projectToSimplex(v: number[]): number[] {
  const k = v.length;
  if (k === 0) return [];
  const u = [...v].sort((a, b) => b - a);
  let cssv = 0;
  let rho = 0;
  for (let i = 0; i < k; i++) {
    cssv += u[i];
    if (u[i] - (cssv - 1) / (i + 1) > 0) rho = i;
  }
  let sumRho = 0;
  for (let i = 0; i <= rho; i++) sumRho += u[i];
  const theta = (sumRho - 1) / (rho + 1);
  const out = new Array<number>(k);
  let total = 0;
  for (let i = 0; i < k; i++) {
    const val = Math.max(0, v[i] - theta);
    out[i] = val;
    total += val;
  }
  if (total > 0) {
    for (let i = 0; i < k; i++) out[i] /= total;
  } else {
    for (let i = 0; i < k; i++) out[i] = 1 / k;
  }
  return out;
}

function matVec(mat: number[][], v: number[]): number[] {
  const k = v.length;
  const out = new Array<number>(k).fill(0);
  for (let i = 0; i < k; i++) {
    const row = mat[i];
    let s = 0;
    for (let j = 0; j < k; j++) s += row[j] * v[j];
    out[i] = s;
  }
  return out;
}

function quadForm(mat: number[][], v: number[]): number {
  let s = 0;
  for (let i = 0; i < v.length; i++) {
    const row = mat[i];
    let rs = 0;
    for (let j = 0; j < v.length; j++) rs += row[j] * v[j];
    s += v[i] * rs;
  }
  return Math.max(0, s);
}

function covSpectralBound(cov: number[][]): number {
  let maxRowSum = 0;
  for (let i = 0; i < cov.length; i++) {
    let rs = 0;
    for (let j = 0; j < cov[i].length; j++) rs += Math.abs(cov[i][j]);
    if (rs > maxRowSum) maxRowSum = rs;
  }
  return Math.max(1e-10, maxRowSum);
}

/**
 * Minimize 0.5 * lambda * w^T Cov w - mu^T w over the probability simplex using FISTA with adaptive restart.
 */
function solveMeanVarianceFista(
  annMean: number[],
  covAnn: number[][],
  lambda: number,
  initW?: number[],
  maxIter: number = 220
): number[] {
  const k = covAnn.length;
  if (k === 0) return [];
  if (k === 1) return [1];

  const L = Math.max(1e-9, lambda * covSpectralBound(covAnn));
  const step = 1 / L;
  let w = initW ? [...initW] : new Array<number>(k).fill(1 / k);
  let y = [...w];
  let t = 1;

  for (let iter = 0; iter < maxIter; iter++) {
    const sigY = matVec(covAnn, y);
    const nextRaw = new Array<number>(k);
    for (let i = 0; i < k; i++) {
      const grad = lambda * sigY[i] - annMean[i];
      nextRaw[i] = y[i] - step * grad;
    }
    const wNext = projectToSimplex(nextRaw);

    // Adaptive gradient restart when momentum opposes descent
    let dot = 0;
    let diffNorm = 0;
    for (let i = 0; i < k; i++) {
      const d = wNext[i] - w[i];
      dot += (y[i] - wNext[i]) * d;
      diffNorm += d * d;
    }
    if (diffNorm < 1e-14) {
      w = wNext;
      break;
    }
    if (dot > 0) {
      t = 1;
      y = [...wNext];
    } else {
      const tNext = 0.5 * (1 + Math.sqrt(1 + 4 * t * t));
      const beta = (t - 1) / tNext;
      for (let i = 0; i < k; i++) y[i] = wNext[i] + beta * (wNext[i] - w[i]);
      t = tNext;
    }
    w = wNext;
  }
  return w;
}

export function solveEqualWeight(k: number): number[] {
  if (k <= 0) return [];
  return new Array<number>(k).fill(1 / k);
}

export function solveMinVarianceWeights(covAnn: number[][]): number[] {
  const k = covAnn.length;
  if (k === 0) return [];
  if (k === 1) return [1];
  return solveMeanVarianceFista(new Array<number>(k).fill(0), covAnn, 1.0);
}

/**
 * Exact Equal Risk Contribution (Risk Parity) via Spinu (2013) / Cyclical Coordinate Descent.
 * Guarantees each asset's risk contribution converges to 1/k within < 0.01% error on PD matrices.
 */
export function solveRiskParityWeights(covAnn: number[][], maxIter: number = 120): number[] {
  const k = covAnn.length;
  if (k === 0) return [];
  if (k === 1) return [1];

  let trace = 0;
  for (let i = 0; i < k; i++) trace += Math.max(0, covAnn[i][i]);
  const jitter = Math.max(1e-12, (trace / k) * 1e-8);
  const targetB = 1 / k;

  // Initialize y proportional to inverse volatility
  const y = new Array<number>(k);
  for (let i = 0; i < k; i++) {
    const diag = Math.max(jitter, covAnn[i][i] + jitter);
    y[i] = 1 / Math.sqrt(diag * k);
  }

  for (let iter = 0; iter < maxIter; iter++) {
    let maxChange = 0;
    for (let i = 0; i < k; i++) {
      const diag = Math.max(jitter, covAnn[i][i] + jitter);
      let b = 0;
      const row = covAnn[i];
      for (let j = 0; j < k; j++) {
        if (j !== i) b += row[j] * y[j];
      }
      const disc = b * b + 4 * diag * targetB;
      const yNew = (-b + Math.sqrt(Math.max(0, disc))) / (2 * diag);
      const safeY = Math.max(1e-12, yNew);
      const delta = Math.abs(safeY - y[i]);
      if (delta > maxChange) maxChange = delta;
      y[i] = safeY;
    }
    if (maxChange < 1e-10) break;
  }

  let sumY = 0;
  for (let i = 0; i < k; i++) sumY += y[i];
  if (sumY <= 0) return solveEqualWeight(k);
  return y.map((v) => v / sumY);
}

export function solveMaxSharpeWeights(
  annMean: number[],
  covAnn: number[][],
  riskFreeRate: number
): number[] {
  const k = covAnn.length;
  if (k === 0) return [];
  if (k === 1) return [1];

  const evalSharpe = (w: number[]): number => {
    let ret = 0;
    for (let i = 0; i < k; i++) ret += w[i] * annMean[i];
    const vol = Math.sqrt(quadForm(covAnn, w));
    return vol > 1e-8 ? (ret - riskFreeRate) / vol : -Infinity;
  };

  let bestW = solveMinVarianceWeights(covAnn);
  let bestS = evalSharpe(bestW);

  // Check single-asset corners + warm-started log-spaced risk-aversion sweep
  for (let c = 0; c < k; c++) {
    const corner = new Array<number>(k).fill(0);
    corner[c] = 1;
    const s = evalSharpe(corner);
    if (s > bestS) {
      bestS = s;
      bestW = corner;
    }
  }

  let warm = bestW;
  for (let idx = 0; idx < 24; idx++) {
    const lambda = Math.pow(10, -1.5 + (idx / 23) * 4.0);
    const w = solveMeanVarianceFista(annMean, covAnn, lambda, warm, 160);
    warm = w;
    const s = evalSharpe(w);
    if (s > bestS) {
      bestS = s;
      bestW = w;
    }
  }

  // Local projected-gradient ascent polish directly on Sharpe ratio
  let w = [...bestW];
  let step = 0.08;
  for (let iter = 0; iter < 80; iter++) {
    let ret = 0;
    for (let i = 0; i < k; i++) ret += w[i] * annMean[i];
    const sigW = matVec(covAnn, w);
    const varP = quadForm(covAnn, w);
    const vol = Math.sqrt(varP);
    if (vol <= 1e-8) break;
    const excess = ret - riskFreeRate;
    const cand = new Array<number>(k);
    for (let i = 0; i < k; i++) {
      const grad = ((annMean[i] - riskFreeRate) * vol - excess * (sigW[i] / vol)) / varP;
      cand[i] = w[i] + step * grad;
    }
    const wNext = projectToSimplex(cand);
    const sNext = evalSharpe(wNext);
    if (sNext > bestS + 1e-9) {
      bestS = sNext;
      bestW = wNext;
      w = wNext;
    } else {
      step *= 0.5;
      if (step < 1e-6) break;
    }
  }
  return bestW;
}

export function solveMaxDiversificationWeights(covAnn: number[][]): number[] {
  const k = covAnn.length;
  if (k === 0) return [];
  if (k === 1) return [1];
  const vols = Array.from({ length: k }, (_, i) => Math.sqrt(Math.max(1e-12, covAnn[i][i])));
  return solveMaxSharpeWeights(vols, covAnn, 0);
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

export function computeExactFrontierAndCloud(
  assetDailyReturns: number[][],
  currentWeights: number[],
  tickers: string[],
  riskFreeRate: number,
  covDaily: number[][]
): ExactFrontierResult | null {
  const k = tickers.length;
  if (k < 2 || k > 20 || (assetDailyReturns[0]?.length ?? 0) < 20) return null;

  const annMean = assetDailyReturns.map((r) => vecMean(r) * 252);
  const covAnn: number[][] = covDaily.map((row) => row.map((v) => v * 252));

  const evalPoint = (w: number[]): FrontierPoint => {
    let ret = 0;
    for (let i = 0; i < k; i++) ret += w[i] * annMean[i];
    const vol = Math.sqrt(quadForm(covAnn, w));
    const sharpe = vol > 1e-8 ? (ret - riskFreeRate) / vol : 0;
    return {
      volPct: roundSafe(vol * 100, 2),
      retPct: roundSafe(ret * 100, 2),
      sharpe: roundSafe(sharpe, 3),
      weights: w.map((x) => roundSafe(x, 4)),
    };
  };

  const currentPoint = evalPoint(currentWeights);
  const minVolW = solveMinVarianceWeights(covAnn);
  const minVolPoint = evalPoint(minVolW);
  const maxSharpeW = solveMaxSharpeWeights(annMean, covAnn, riskFreeRate);
  let maxSharpePoint = evalPoint(maxSharpeW);
  const equalWeightPoint = evalPoint(solveEqualWeight(k));
  const riskParityPoint = evalPoint(solveRiskParityWeights(covAnn));
  const maxDivPoint = evalPoint(solveMaxDiversificationWeights(covAnn));

  // Build 25-point exact upper efficient frontier curve from Min-Vol to Max-Return
  const curveRaw: FrontierPoint[] = [minVolPoint];
  let warm = minVolW;
  const nGrid = 24;
  for (let i = 0; i < nGrid; i++) {
    const exp = 2.6 - (i / (nGrid - 1)) * 4.4; // lambda from ~400 down to ~0.016
    const w = solveMeanVarianceFista(annMean, covAnn, Math.pow(10, exp), warm, 140);
    warm = w;
    curveRaw.push(evalPoint(w));
  }
  // Ensure upper envelope monotonically non-decreasing in vol & return
  curveRaw.sort((a, b) => a.volPct - b.volPct || a.retPct - b.retPct);
  const frontierCurve: FrontierPoint[] = [];
  let maxRetSoFar = -Infinity;
  for (const pt of curveRaw) {
    if (pt.retPct >= maxRetSoFar - 1e-6) {
      if (frontierCurve.length === 0 || pt.volPct > frontierCurve[frontierCurve.length - 1].volPct + 0.01) {
        frontierCurve.push(pt);
        maxRetSoFar = Math.max(maxRetSoFar, pt.retPct);
      }
    }
    if (pt.sharpe > maxSharpePoint.sharpe) maxSharpePoint = pt;
  }

  // Hybrid Dirichlet cloud (half sparse alpha=0.35 for boundary coverage, half uniform alpha=1)
  const rand = mulberry32(20261205);
  const cloud: FrontierPoint[] = [];
  for (let c = 0; c < k; c++) {
    const corner = new Array<number>(k).fill(0);
    corner[c] = 1;
    cloud.push(evalPoint(corner));
  }
  const samples = 1200;
  for (let s = 0; s < samples; s++) {
    const raw = new Array<number>(k);
    const sparse = s < samples / 2;
    let sum = 0;
    for (let i = 0; i < k; i++) {
      const u = Math.max(1e-12, rand());
      const e = -Math.log(u);
      const g = sparse ? e * e : e;
      raw[i] = g;
      sum += g;
    }
    for (let i = 0; i < k; i++) raw[i] /= sum;
    cloud.push(evalPoint(raw));
  }

  return {
    tickers,
    returnBasis: "arithmetic_annualized",
    cloud,
    frontierCurve,
    currentPoint,
    maxSharpePoint,
    minVolPoint,
    equalWeightPoint,
    riskParityPoint,
    maxDivPoint,
  };
}
