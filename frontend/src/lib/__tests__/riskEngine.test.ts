import { describe, expect, it, vi } from "vitest";
import { clearDataLoaderCache, loadCoreData, loadUniversePrices } from "../dataLoader";
import { parsePortfolioStateFromSearch, serializePortfolioState } from "../portfolioUrl";
import {
  analyzePortfolio,
  buildBacktestCsv,
  buildMarkdownReport,
  compareRebalanceStrategies,
  computeBenchmarkAttribution,
  computeCorrelationMatrix,
  computeCovarianceMatrix,
  computeDailyReturnsFromPrices,
  computeReturnDistribution,
  computeRiskContributions,
  computeRollingRiskSeries,
  computeVaRAndCVaR,
  equityAndDrawdown,
  formatBenchmarkLabel,
  formatRebalanceLabel,
  normalizeHoldings,
  runBootstrapForecast,
  runPortfolioShockScenario,
  runWalkForwardErc,
  safeZero,
  simulatePortfolioReturnsWithStats,
  solveMaxDiversificationWeights,
  solveMaxSharpeWeights,
  solveMinVarianceWeights,
  solveRiskParityWeights,
} from "../riskEngine";
import type { SentimentHistoryPoint, UniversePricesPayload } from "../types";

function makeSyntheticUniverse(): UniversePricesPayload {
  // Generate business-like dates from 2008-08-01 to 2023-06-30 (~3900 days)
  const dates: string[] = [];
  const d = new Date("2008-08-01T00:00:00Z");
  const end = new Date("2023-06-30T00:00:00Z");
  while (d <= end) {
    const day = d.getUTCDay();
    if (day !== 0 && day !== 6) {
      dates.push(d.toISOString().slice(0, 10));
    }
    d.setUTCDate(d.getUTCDate() + 1);
  }

  const spy: number[] = [];
  const ief: number[] = [];
  const xlre: (number | null)[] = [];

  for (let i = 0; i < dates.length; i++) {
    const dt = dates[i];
    // Simulate GFC drop in late 2008 and recovery afterwards
    let spyVal = 100 * Math.exp(0.0003 * i + 0.03 * Math.sin(i / 25));
    if (dt >= "2008-09-02" && dt <= "2009-03-09") {
      spyVal *= 0.68;
    }
    spy.push(Number(spyVal.toFixed(2)));
    ief.push(Number((100 * Math.exp(0.00012 * i + 0.01 * Math.cos(i / 30))).toFixed(2)));
    // XLRE only listed starting 2015-10-08
    xlre.push(dt >= "2015-10-08" ? Number((30 * Math.exp(0.0002 * i)).toFixed(2)) : null);
  }

  return {
    calendar_anchor: "SPY",
    start_date: dates[0],
    end_date: dates[dates.length - 1],
    trading_days: dates.length,
    dates,
    assets: [
      { ticker: "SPY", name: "S&P 500", category: "benchmark", first_date: dates[0], investable: true },
      { ticker: "IEF", name: "7-10Y Treasury", category: "cross_asset", first_date: dates[0], investable: true },
      { ticker: "XLRE", name: "Real Estate", category: "sector", first_date: "2015-10-08", investable: true },
    ],
    presets: [],
    series: { SPY: spy, IEF: ief, XLRE: xlre },
  };
}

describe("riskEngine mathematical invariants", () => {
  it("normalizes duplicate and unnormalized holdings weights to sum=1", () => {
    const norm = normalizeHoldings([
      { ticker: "spy", weight: 30 },
      { ticker: "SPY", weight: 30 },
      { ticker: "IEF", weight: 40 },
      { ticker: "BAD", weight: 0 },
    ]);
    expect(norm).toHaveLength(2);
    expect(norm[0]).toEqual({ ticker: "SPY", weight: 0.6 });
    expect(norm[1]).toEqual({ ticker: "IEF", weight: 0.4 });
  });

  it("computes exact MaxDD and underwater duration on known equity path", () => {
    // Prices: 100 -> 120 (+20%) -> 90 (-25% from peak 120) -> 120 (recovered)
    const rets = computeDailyReturnsFromPrices([100, 120, 90, 120]);
    const res = equityAndDrawdown(rets);
    expect(res.maxDrawdownPct).toBeCloseTo(-25.0, 6);
    expect(res.maxUnderwaterDays).toBe(1);
  });

  it("satisfies component risk contribution sum === 100%", () => {
    const r1 = [0.01, -0.02, 0.015, -0.005, 0.02, -0.01];
    const r2 = [-0.005, 0.01, -0.004, 0.006, -0.003, 0.004];
    const rc = computeRiskContributions([r1, r2], [0.6, 0.4], ["SPY", "IEF"]);
    const sumRc = rc.reduce((acc, item) => acc + item.riskContributionPct, 0);
    expect(sumRc).toBeCloseTo(100.0, 6);
  });

  it("enforces VaR >= CVaR (tail loss is at least as severe as quantile)", () => {
    const sample = [-0.08, -0.05, -0.03, -0.01, 0.0, 0.01, 0.02, 0.03, 0.04, 0.05];
    const { varPct, cvarPct } = computeVaRAndCVaR(sample, 0.2);
    expect(cvarPct).toBeLessThanOrEqual(varPct);
  });

  it("handles Missing History Contract during 2008 GFC when late-listed XLRE is included", () => {
    const universe = makeSyntheticUniverse();
    const sent: SentimentHistoryPoint[] = universe.dates.slice(-40).map((date) => ({
      date,
      score: 40,
      rating: "fear",
    }));

    const result = analyzePortfolio(
      universe,
      [
        { ticker: "SPY", weight: 50 },
        { ticker: "IEF", weight: 30 },
        { ticker: "XLRE", weight: 20 },
      ],
      sent,
      { rebalanceMode: "monthly", benchmark: "SPY" }
    );

    expect(result).not.toBeNull();
    const gfc = result!.stressTests.find((s) => s.id === "gfc_2008")!;
    expect(gfc.applicable).toBe(true);
    expect(gfc.coveredWeightPct).toBeCloseTo(80.0, 1);
    expect(gfc.excludedTickers.map((e) => e.ticker)).toEqual(["XLRE"]);
    expect(result!.commonStartDate).toBe("2015-10-08");

    const mdEn = buildMarkdownReport(result!, "monthly", "SPY", "en");
    expect(mdEn).toContain("BetaAtlas Portfolio Risk Report");
    expect(mdEn).toContain("80%");

    const mdTw = buildMarkdownReport(result!, "monthly", "SPY", "zh-TW");
    expect(mdTw).toContain("BetaAtlas 投資組合風險報告");

    const mdCn = buildMarkdownReport(result!, "monthly", "SPY", "zh-CN");
    expect(mdCn).toContain("BetaAtlas 投资组合风险报告");
  });

  it("computes lagged t-1 sentiment regime attribution without look-ahead", () => {
    const universe = makeSyntheticUniverse();
    const tailDates = universe.dates.slice(-10);
    const sentBase: SentimentHistoryPoint[] = tailDates.map((date) => ({
      date,
      score: 30,
      rating: "fear",
    }));
    const sentMutated = sentBase.map((s, idx) =>
      idx === sentBase.length - 1 ? { ...s, score: 90, rating: "extreme greed" } : s
    );

    const rBase = analyzePortfolio(universe, [{ ticker: "SPY", weight: 100 }], sentBase);
    const rMut = analyzePortfolio(universe, [{ ticker: "SPY", weight: 100 }], sentMutated);

    expect(rBase!.regimeAttribution).toEqual(rMut!.regimeAttribution);
  });

  it("tracks turnover and transaction cost drag monotonically across rebalance modes", () => {
    const universe = makeSyntheticUniverse();
    const dates = universe.dates.slice(1);
    const spyR = computeDailyReturnsFromPrices(universe.series.SPY.map((v) => v ?? 0));
    const iefR = computeDailyReturnsFromPrices(universe.series.IEF.map((v) => v ?? 0));

    const bh = simulatePortfolioReturnsWithStats([spyR, iefR], [0.6, 0.4], dates, "buy_and_hold", 20);
    expect(bh.annualizedTurnoverPct).toBe(0);
    expect(bh.totalCostDragPct).toBe(0);

    const m0 = simulatePortfolioReturnsWithStats([spyR, iefR], [0.6, 0.4], dates, "monthly", 0);
    const m20 = simulatePortfolioReturnsWithStats([spyR, iefR], [0.6, 0.4], dates, "monthly", 20);
    const q20 = simulatePortfolioReturnsWithStats([spyR, iefR], [0.6, 0.4], dates, "quarterly", 20);
    expect(m20.annualizedTurnoverPct).toBeGreaterThan(0);
    expect(m20.totalCostDragPct).toBeGreaterThan(0);
    expect(q20.annualizedTurnoverPct).toBeLessThan(m20.annualizedTurnoverPct);

    const eq0 = equityAndDrawdown(m0.returns).equity.at(-1)!;
    const eq20 = equityAndDrawdown(m20.returns).equity.at(-1)!;
    expect(eq20).toBeLessThan(eq0);
  });

  it("computes exact Beta=1, Alpha=0, Up/Down Capture=100 for benchmark vs itself", () => {
    const sample = [0.01, -0.015, 0.02, -0.005, 0.008, -0.012, 0.004];
    const attr = computeBenchmarkAttribution(sample, sample, 0);
    expect(attr.beta).toBeCloseTo(1.0, 2);
    expect(attr.annAlphaPct).toBeCloseTo(0.0, 2);
    expect(attr.upCapturePct).toBeCloseTo(100.0, 1);
    expect(attr.downCapturePct).toBeCloseTo(100.0, 1);
  });

  it("keeps Ledoit-Wolf shrinkage intensity in [0,1] and risk contributions summing to 100%", () => {
    const r1 = [0.01, -0.02, 0.015, -0.005, 0.02, -0.01, 0.007, -0.008];
    const r2 = [-0.005, 0.01, -0.004, 0.006, -0.003, 0.004, -0.002, 0.005];
    const { cov, intensity } = computeCovarianceMatrix([r1, r2], true);
    expect(intensity).toBeGreaterThanOrEqual(0);
    expect(intensity).toBeLessThanOrEqual(1);
    expect(cov[0][1]).toBeCloseTo(cov[1][0], 12);

    const rc = computeRiskContributions([r1, r2], [0.6, 0.4], ["SPY", "IEF"], true);
    const sumRc = rc.reduce((acc, item) => acc + item.riskContributionPct, 0);
    expect(sumRc).toBeCloseTo(100.0, 6);
  });

  it("slices windowYears accurately, renormalizes equity to 100, and preserves stress Missing History Contract", () => {
    const universe = makeSyntheticUniverse();
    const sent: SentimentHistoryPoint[] = [];
    const rMax = analyzePortfolio(
      universe,
      [
        { ticker: "SPY", weight: 60 },
        { ticker: "IEF", weight: 40 },
      ],
      sent,
      { windowYears: null }
    )!;
    const r3 = analyzePortfolio(
      universe,
      [
        { ticker: "SPY", weight: 60 },
        { ticker: "IEF", weight: 40 },
      ],
      sent,
      { windowYears: 3 }
    )!;
    expect(r3.tradingDays).toBe(3 * 252 + 1);
    expect(r3.tradingDays).toBeLessThan(rMax.tradingDays);
    expect(r3.portfolioEquity[0]).toBe(100);
    expect(r3.benchmarkEquity[0]).toBe(100);
    expect(r3.portfolioDrawdownPct[0]).toBe(0);
    expect(r3.actualWindowLabel).toBe("3Y");
    expect(r3.requestedWindowYears).toBe(3);
    expect(r3.endDate).toBe(rMax.endDate);
    expect(r3.stressTests.find((s) => s.id === "gfc_2008")!.applicable).toBe(true);

    // 請求超過共通區間長度時保留全部並標記 MAX
    const rLate = analyzePortfolio(
      universe,
      [
        { ticker: "SPY", weight: 50 },
        { ticker: "XLRE", weight: 50 },
      ],
      sent,
      { windowYears: 15 }
    )!;
    expect(rLate.commonStartDate).toBe("2015-10-08");
    expect(rLate.actualWindowLabel.startsWith("MAX (")).toBe(true);
  });

  it("computes rolling 252D vol, beta=1.0 vs self, and Sharpe accurately", () => {
    const universe = makeSyntheticUniverse();
    const result = analyzePortfolio(
      universe,
      [{ ticker: "SPY", weight: 100 }],
      [],
      { benchmark: "SPY", riskFreeRatePct: 2 }
    )!;
    expect(result.rollingMetrics.length).toBeGreaterThan(0);
    expect(result.rollingMetrics[result.rollingMetrics.length - 1].date).toBe(result.endDate);
    for (const pt of result.rollingMetrics) {
      expect(pt.rollingBeta).toBeCloseTo(1.0, 3);
      expect(pt.rollingVolPct).not.toBeNull();
      expect(pt.rollingVolPct!).toBeGreaterThan(0);
      expect(Number.isFinite(pt.rollingSharpe!)).toBe(true);
    }

    // 短於 252 日應優雅降級回傳空陣列
    const shortDates = universe.dates.slice(1, 101);
    const shortRets = new Array<number>(100).fill(0.001);
    expect(computeRollingRiskSeries(shortDates, shortRets, shortRets, 0, 252)).toEqual([]);
  });

  it("builds returnDistribution with exact bin count sum, valid normal curve, and finite moments", () => {
    const universe = makeSyntheticUniverse();
    const result = analyzePortfolio(
      universe,
      [
        { ticker: "SPY", weight: 70 },
        { ticker: "IEF", weight: 30 },
      ],
      []
    )!;
    const dist = result.returnDistribution;
    expect(dist.bins.length).toBeGreaterThanOrEqual(24);
    expect(dist.bins.length).toBeLessThanOrEqual(32);
    const totalCount = dist.bins.reduce((acc, b) => acc + b.count, 0);
    expect(totalCount).toBe(result.tradingDays - 1);
    const totalNormalPct = dist.bins.reduce((acc, b) => acc + b.normalFreqPct, 0);
    expect(totalNormalPct).toBeGreaterThan(50);
    expect(totalNormalPct).toBeLessThanOrEqual(100.1);
    expect(Number.isFinite(dist.skewness)).toBe(true);
    expect(Number.isFinite(dist.excessKurtosis)).toBe(true);
    expect(dist.var95Pct).toBe(result.var95Pct);
    expect(dist.cvar95Pct).toBe(result.cvar95Pct);
    expect(dist.var99Pct).toBe(result.var99Pct);
    expect(dist.cvar99Pct).toBe(result.cvar99Pct);

    // 零波動常數序列應安全處理不產生 NaN
    const flatDist = computeReturnDistribution(new Array(20).fill(0), 0, 0, 0, 0, 24);
    expect(flatDist.bins.reduce((a, b) => a + b.count, 0)).toBe(20);
    expect(flatDist.skewness).toBe(0);
    expect(flatDist.excessKurtosis).toBe(0);
  });

  it("computes symmetric holdings correlation matrix with unit diagonal in [-1, 1]", () => {
    const r1 = [0.01, -0.02, 0.015, -0.005, 0.02, -0.01];
    const r2 = [-0.01, 0.02, -0.015, 0.005, -0.02, 0.01];
    const r3 = [0.005, 0.01, -0.004, 0.006, 0.003, -0.004];
    const corr = computeCorrelationMatrix([r1, r2, r3], ["A", "B", "C"]);
    expect(corr.tickers).toEqual(["A", "B", "C"]);
    expect(corr.matrix[0][1]).toBeCloseTo(-1, 4);
    for (let i = 0; i < 3; i++) {
      expect(corr.matrix[i][i]).toBe(1);
      for (let j = 0; j < 3; j++) {
        expect(corr.matrix[i][j]).toBe(corr.matrix[j][i]);
        expect(corr.matrix[i][j]).toBeGreaterThanOrEqual(-1);
        expect(corr.matrix[i][j]).toBeLessThanOrEqual(1);
      }
    }
  });

  it("exports backtest CSV with exact header, row count, and minVol <= maxSharpe frontier invariant", () => {
    const universe = makeSyntheticUniverse();
    const result = analyzePortfolio(
      universe,
      [
        { ticker: "SPY", weight: 60 },
        { ticker: "IEF", weight: 40 },
      ],
      [],
      { windowYears: 5 }
    )!;
    const csv = buildBacktestCsv(result);
    const lines = csv.split("\n");
    expect(lines[0]).toBe(
      "date,portfolio_nav,benchmark_nav,portfolio_dd_pct,benchmark_dd_pct,rolling_vol_pct,rolling_beta,rolling_sharpe"
    );
    expect(lines.length).toBe(result.dates.length + 1);
    expect(result.tradingDays).toBeGreaterThan(1000);
    expect(result.rollingMetrics.length).toBe(result.tradingDays - 252);
    // 前 252 日 (line 1..252) 尚無完整 252D 滾動視窗，自 line 253 起每一列皆須有滾動指標無空洞
    for (let idx = 253; idx < lines.length; idx++) {
      const cols = lines[idx].split(",");
      expect(cols[5]).not.toBe("");
      expect(cols[6]).not.toBe("");
      expect(cols[7]).not.toBe("");
      expect(Number.isFinite(Number(cols[5]))).toBe(true);
    }
    const midCols = lines[Math.floor((253 + lines.length) / 2)].split(",");
    expect(Number(midCols[5])).toBeGreaterThan(0);
    const lastCols = lines[lines.length - 1].split(",");
    expect(lastCols[0]).toBe(result.endDate);
    expect(Number(lastCols[5])).toBeGreaterThan(0);

    expect(result.frontier).not.toBeNull();
    expect(result.frontier!.minVolPoint.volPct).toBeLessThanOrEqual(
      result.frontier!.maxSharpePoint.volPct
    );
  });

  it("handles windowYears=1 boundary with exact 253 price days and 1 rolling point", () => {
    const universe = makeSyntheticUniverse();
    const r1 = analyzePortfolio(
      universe,
      [
        { ticker: "SPY", weight: 60 },
        { ticker: "IEF", weight: 40 },
      ],
      [],
      { windowYears: 1 }
    )!;
    expect(r1.tradingDays).toBe(253);
    expect(r1.actualWindowLabel).toBe("1Y");
    expect(r1.requestedWindowYears).toBe(1);
    expect(r1.portfolioEquity[0]).toBe(100);
    expect(r1.benchmarkEquity[0]).toBe(100);
    expect(r1.rollingMetrics.length).toBe(1);
    expect(r1.rollingMetrics[0].date).toBe(r1.endDate);
    expect(r1.rollingMetrics[0].rollingVolPct).not.toBeNull();
  });

  it("eliminates negative zero and non-finite edge cases in safeZero", () => {
    expect(Object.is(safeZero(-0), 0)).toBe(true);
    expect(Object.is(safeZero(-0.0004, 2), 0)).toBe(true);
    expect(Object.is(safeZero(-0.04, 1), 0)).toBe(true);
    expect(safeZero(-1.236, 2)).toBe(-1.24);
    expect(safeZero(Number.NaN)).toBe(0);
    expect(safeZero(Number.POSITIVE_INFINITY, 2)).toBe(0);

    // 確認相關係數與月報酬表均不產生 -0
    const tiny = computeCorrelationMatrix(
      [
        [0.01, -0.01, 0.01, -0.01],
        [0.01, 0.01, -0.01, -0.01],
      ],
      ["X", "Y"]
    );
    expect(Object.is(tiny.matrix[0][1], -0)).toBe(false);
  });

  it("survives mid-series null price gaps without -100% crash and guards degenerate inputs", () => {
    const universe = makeSyntheticUniverse();
    // Inject a 5-day internal null outage into IEF
    const iefCopy = [...universe.series.IEF];
    for (let i = 1500; i < 1505; i++) iefCopy[i] = null;
    const gappedUniverse: UniversePricesPayload = {
      ...universe,
      series: { ...universe.series, IEF: iefCopy },
    };
    const res = analyzePortfolio(
      gappedUniverse,
      [
        { ticker: "SPY", weight: 50 },
        { ticker: "IEF", weight: 50 },
      ],
      []
    )!;
    expect(res).not.toBeNull();
    expect(res.maxDrawdownPct).toBeGreaterThan(-60);
    expect(res.portfolioEquity.every((v) => v > 10)).toBe(true);

    // Degenerate inputs return null safely
    expect(analyzePortfolio(universe, [], [])).toBeNull();
    expect(analyzePortfolio(universe, [{ ticker: "SPY", weight: 0 }], [])).toBeNull();
    expect(analyzePortfolio(universe, [{ ticker: "NO_SUCH_TICKER", weight: 100 }], [])).toBeNull();
    // All-positive benchmark returns & negative txCostBps clamp
    const attrPos = computeBenchmarkAttribution([0.01, 0.02, 0.015], [0.01, 0.02, 0.015], 0);
    expect(Number.isFinite(attrPos.downCapturePct)).toBe(true);
    const negTx = simulatePortfolioReturnsWithStats([[0.01, -0.01]], [1], ["2025-01-02", "2025-01-03"], "monthly", -50);
    expect(negTx.totalCostDragPct).toBe(0);
  });

  it("enforces exact ceil(alpha*n) VaR/CVaR, supports annual/threshold_5 rebalance and localized reports", () => {
    const sorted100 = Array.from({ length: 100 }, (_, i) => (i - 50) / 1000);
    const v5 = computeVaRAndCVaR(sorted100, 0.05);
    expect(v5.varPct).toBeCloseTo(sorted100[4] * 100, 8);
    expect(v5.cvarPct).toBeCloseTo(((sorted100[0] + sorted100[1] + sorted100[2] + sorted100[3] + sorted100[4]) / 5) * 100, 8);

    const universe = makeSyntheticUniverse();
    const dates = universe.dates.slice(1);
    const spyR = computeDailyReturnsFromPrices(universe.series.SPY.map((v) => v ?? 0));
    const iefR = computeDailyReturnsFromPrices(universe.series.IEF.map((v) => v ?? 0));
    const ann = simulatePortfolioReturnsWithStats([spyR, iefR], [0.6, 0.4], dates, "annual", 15);
    const qtr = simulatePortfolioReturnsWithStats([spyR, iefR], [0.6, 0.4], dates, "quarterly", 15);
    const thr = simulatePortfolioReturnsWithStats([spyR, iefR], [0.6, 0.4], dates, "threshold_5", 15);
    expect(ann.annualizedTurnoverPct).toBeGreaterThan(0);
    expect(ann.annualizedTurnoverPct).toBeLessThan(qtr.annualizedTurnoverPct);
    expect(thr.annualizedTurnoverPct).toBeGreaterThan(0);

    // Compounded real cost drag equals (1 - eq_net/eq_gross)*100
    const noCost = simulatePortfolioReturnsWithStats([spyR, iefR], [0.6, 0.4], dates, "monthly", 0);
    const withCost = simulatePortfolioReturnsWithStats([spyR, iefR], [0.6, 0.4], dates, "monthly", 25);
    const eqGross = equityAndDrawdown(noCost.returns).equity.at(-1)!;
    const eqNet = equityAndDrawdown(withCost.returns).equity.at(-1)!;
    expect(withCost.totalCostDragPct).toBeCloseTo((1 - eqNet / eqGross) * 100, 6);

    // Localized labels never leak raw CLASSIC_60_40 or buy_and_hold enums
    const res6040 = analyzePortfolio(universe, [{ ticker: "SPY", weight: 100 }], [], {
      benchmark: "CLASSIC_60_40",
      rebalanceMode: "buy_and_hold",
    })!;
    expect(formatBenchmarkLabel("CLASSIC_60_40", "zh-TW")).toContain("經典 60/40");
    expect(formatRebalanceLabel("threshold_5", "en")).toContain("Threshold");
    const mdEn = buildMarkdownReport(res6040, "buy_and_hold", "CLASSIC_60_40", "en");
    expect(mdEn).not.toContain("CLASSIC_60_40");
    expect(mdEn).not.toContain("buy_and_hold");
    expect(mdEn).toContain("Classic 60/40");
    expect(mdEn).toContain("Buy & Hold");
  });

  it("solves exact Min-Vol, Max-Sharpe, Max-Div and Risk Parity (ERC < 0.5% RC spread)", () => {
    const covAnn = [
      [0.04, 0.004, -0.002],
      [0.004, 0.01, 0.001],
      [-0.002, 0.001, 0.0225],
    ];
    const annMean = [0.11, 0.04, 0.075];

    const wMin = solveMinVarianceWeights(covAnn);
    const wMaxS = solveMaxSharpeWeights(annMean, covAnn, 0.02);
    const wErc = solveRiskParityWeights(covAnn);
    const wMaxD = solveMaxDiversificationWeights(covAnn);

    for (const w of [wMin, wMaxS, wErc, wMaxD]) {
      expect(w.reduce((a, b) => a + b, 0)).toBeCloseTo(1.0, 5);
      expect(w.every((x) => x >= -1e-9)).toBe(true);
    }

    // Verify ERC risk contributions are equal to 33.33% within < 0.5%
    const sigW = covAnn.map((row) => row.reduce((acc, v, j) => acc + v * wErc[j], 0));
    const portVar = wErc.reduce((acc, wi, i) => acc + wi * sigW[i], 0);
    const rcs = wErc.map((wi, i) => ((wi * sigW[i]) / portVar) * 100);
    const maxSpread = Math.max(...rcs) - Math.min(...rcs);
    expect(maxSpread).toBeLessThan(0.5);

    // Min-Vol variance <= any single asset and <= equal-weight
    const varOf = (w: number[]) =>
      w.reduce((a, wi, i) => a + wi * covAnn[i].reduce((b, c, j) => b + c * w[j], 0), 0);
    expect(varOf(wMin)).toBeLessThanOrEqual(varOf([1 / 3, 1 / 3, 1 / 3]) + 1e-8);
    expect(varOf(wMin)).toBeLessThanOrEqual(0.01 + 1e-8);

    // Max-Sharpe >= Min-Vol & Equal-Weight Sharpe
    const sharpeOf = (w: number[]) => {
      const r = w.reduce((a, wi, i) => a + wi * annMean[i], 0);
      return (r - 0.02) / Math.sqrt(varOf(w));
    };
    expect(sharpeOf(wMaxS)).toBeGreaterThanOrEqual(sharpeOf(wMin) - 1e-5);
    expect(sharpeOf(wMaxS)).toBeGreaterThanOrEqual(sharpeOf([1 / 3, 1 / 3, 1 / 3]) - 1e-5);

    // Full analyzePortfolio frontier includes 25-point curve & all anchor points
    const universe = makeSyntheticUniverse();
    const res = analyzePortfolio(
      universe,
      [
        { ticker: "SPY", weight: 50 },
        { ticker: "IEF", weight: 30 },
        { ticker: "XLRE", weight: 20 },
      ],
      []
    )!;
    expect(res.frontier).not.toBeNull();
    expect(res.frontier!.frontierCurve.length).toBeGreaterThanOrEqual(5);
    expect(res.frontier!.minVolPoint.volPct).toBeLessThanOrEqual(res.frontier!.equalWeightPoint.volPct + 0.05);
    expect(res.frontier!.maxSharpePoint.sharpe).toBeGreaterThanOrEqual(res.frontier!.minVolPoint.sharpe - 0.01);
  });

  it("computes DCA wealth, advanced tail stats, top drawdowns, factor OLS, shock & bootstrap forecast", () => {
    const universe = makeSyntheticUniverse();
    const resNoDca = analyzePortfolio(
      universe,
      [
        { ticker: "SPY", weight: 60 },
        { ticker: "IEF", weight: 40 },
      ],
      [],
      { initialCapital: 25000, monthlyDca: 0 }
    )!;
    expect(resNoDca.totalInvestedUsd).toBe(25000);
    const endEq = resNoDca.portfolioEquity[resNoDca.portfolioEquity.length - 1];
    // portfolioEquity is rounded to 2 decimals (±0.005 * 250 = ±1.25 max rounding diff vs exact wealth)
    expect(Math.abs(resNoDca.terminalValueUsd - (25000 * endEq) / 100)).toBeLessThanOrEqual(1.3);
    expect(resNoDca.maxDrawdownUsd).toBeLessThanOrEqual(0);
    expect(resNoDca.var95Usd).toBeLessThanOrEqual(0);

    const resDca = analyzePortfolio(
      universe,
      [
        { ticker: "SPY", weight: 60 },
        { ticker: "IEF", weight: 40 },
      ],
      [],
      { initialCapital: 10000, monthlyDca: 500 }
    )!;
    expect(resDca.totalInvestedUsd).toBeGreaterThan(10000);
    expect(resDca.portfolioWealthUsd.length).toBe(resDca.dates.length);
    expect(resDca.stressTests.length).toBe(6);

    // Advanced tail stats & top drawdowns
    expect(resNoDca.advancedStats.dailyWinRatePct).toBeGreaterThanOrEqual(0);
    expect(resNoDca.advancedStats.dailyWinRatePct).toBeLessThanOrEqual(100);
    expect(resNoDca.advancedStats.ulcerIndex).toBeGreaterThanOrEqual(0);
    expect(resNoDca.topDrawdowns.length).toBeGreaterThan(0);
    for (let i = 1; i < resNoDca.topDrawdowns.length; i++) {
      expect(resNoDca.topDrawdowns[i - 1].depthPct).toBeLessThanOrEqual(resNoDca.topDrawdowns[i].depthPct);
    }

    // Factor OLS attribution & hypothetical shock on 100% SPY
    const resSpy = analyzePortfolio(universe, [{ ticker: "SPY", weight: 100 }], [], { initialCapital: 10000 })!;
    expect(resSpy.factorAttribution).not.toBeNull();
    const mkt = resSpy.factorAttribution!.factors.find((f) => f.id === "market")!;
    expect(mkt.beta).toBeCloseTo(1.0, 2);
    expect(resSpy.factorAttribution!.rSquared).toBeCloseTo(1.0, 2);

    const shock = runPortfolioShockScenario(universe, resSpy, [{ factorTicker: "SPY", shockPct: -20 }])!;
    expect(shock.estimatedPortfolioImpactPct).toBeCloseTo(-20.0, 1);

    // Moving Block Bootstrap deterministic & monotonic percentiles
    const fc1 = runBootstrapForecast(resNoDca.dailyReturns, { horizonYears: 3, paths: 500, initialCapital: 10000, monthlyDca: 200 });
    const fc2 = runBootstrapForecast(resNoDca.dailyReturns, { horizonYears: 3, paths: 500, initialCapital: 10000, monthlyDca: 200 });
    expect(fc1).toEqual(fc2);
    expect(fc1!.terminalP5).toBeLessThanOrEqual(fc1!.terminalP25);
    expect(fc1!.terminalP25).toBeLessThanOrEqual(fc1!.terminalP50);
    expect(fc1!.terminalP50).toBeLessThanOrEqual(fc1!.terminalP75);
    expect(fc1!.terminalP75).toBeLessThanOrEqual(fc1!.terminalP95);
    expect(fc1!.probLossPct).toBeGreaterThanOrEqual(0);
    expect(fc1!.probLossPct).toBeLessThanOrEqual(100);
  });

  it("serializes/parses full portfolio URL state, filters invalid/non-investable tickers, and caches/retries dataLoader", async () => {
    const qs = serializePortfolioState({
      holdings: [
        { ticker: "spy", weight: 30 },
        { ticker: "SPY", weight: 30 },
        { ticker: "IEF", weight: 40 },
      ],
      rebalanceMode: "threshold_5",
      benchmark: "CLASSIC_60_40",
      windowYears: 5,
      riskFreeRatePct: 3.5,
      txCostBps: 10,
      useShrinkage: true,
      initialCapital: 50000,
      monthlyDca: 1000,
      lang: "en",
    });
    expect(qs).toContain("assets=SPY%3A60%2CIEF%3A40");
    expect(qs).toContain("rebal=threshold_5");
    expect(qs).toContain("cap=50000");

    const universe = makeSyntheticUniverse();
    const assetsWithVix = [
      ...universe.assets,
      { ticker: "^VIX", name: "VIX", category: "volatility", first_date: universe.dates[0], investable: false },
    ];
    const parsed = parsePortfolioStateFromSearch(
      `?assets=SPY:30,SPY:30,FAKE:20,^VIX:10,IEF:40&rebal=annual&bench=QQQ&win=3&rf=2.5&tx=15&shrink=1&cap=25000&dca=500&lang=zh-CN`,
      assetsWithVix
    );
    expect(parsed.holdings).toEqual([
      { ticker: "SPY", weight: 60 },
      { ticker: "IEF", weight: 40 },
    ]);
    expect(parsed.invalidTickers).toEqual(["FAKE", "^VIX"]);
    expect(parsed.rebalanceMode).toBe("annual");
    expect(parsed.benchmark).toBe("QQQ");
    expect(parsed.windowYears).toBe(3);
    expect(parsed.riskFreeRatePct).toBe(2.5);
    expect(parsed.txCostBps).toBe(15);
    expect(parsed.useShrinkage).toBe(true);
    expect(parsed.initialCapital).toBe(25000);
    expect(parsed.monthlyDca).toBe(500);
    expect(parsed.lang).toBe("zh-CN");

    // dataLoader versioned cache & explicit retry after failure
    clearDataLoaderCache();
    let calls = 0;
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      calls += 1;
      const url = String(input);
      if (url.includes("universe_prices.json") && calls === 5) {
        return new Response("err", { status: 503 });
      }
      if (url.includes("meta.json")) {
        return new Response(JSON.stringify({ generated_at_utc: "2027-01-02T00:00:00Z" }), { status: 200 });
      }
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    });
    vi.stubGlobal("fetch", fetchMock);
    try {
      await loadCoreData();
      // Subsequent call hits memory cache
      await loadCoreData();
      expect(fetchMock).toHaveBeenCalledTimes(4);
      // Verify versioned query string attached to non-meta JSON
      expect(String(fetchMock.mock.calls[1][0])).toContain("?v=2027-01-02T00%3A00%3A00Z");

      // First universe load fails (call #5), retry succeeds (call #6)
      await expect(loadUniversePrices()).rejects.toThrow("HTTP 503");
      const univ = await loadUniversePrices({ forceReload: true });
      expect(univ).toBeTruthy();
      expect(String(fetchMock.mock.calls[5][0])).toContain("universe_prices.json?v=2027-01-02T00%3A00%3A00Z");
    } finally {
      vi.unstubAllGlobals();
      clearDataLoaderCache();
    }
  });

  it("computes O(N) rolling 252D risk over ~3900 trading days well under 100ms", () => {
    const universe = makeSyntheticUniverse();
    const dates = universe.dates.slice(1);
    const spyR = computeDailyReturnsFromPrices(universe.series.SPY.map((v) => v ?? 0));
    const iefR = computeDailyReturnsFromPrices(universe.series.IEF.map((v) => v ?? 0));
    const t0 = performance.now();
    const series = computeRollingRiskSeries(dates, spyR, iefR, 0.02, 252);
    const elapsed = performance.now() - t0;
    expect(series.length).toBe(dates.length - 251);
    expect(elapsed).toBeLessThan(100);
  });

  it("enforces exact Carino return/CAGR/MaxDD/dollar attribution identities and limitingTicker", () => {
    const universe = makeSyntheticUniverse();
    const res = analyzePortfolio(
      universe,
      [
        { ticker: "SPY", weight: 50 },
        { ticker: "IEF", weight: 30 },
        { ticker: "XLRE", weight: 20 },
      ],
      [],
      { rebalanceMode: "monthly", initialCapital: 20000, monthlyDca: 500, txCostBps: 0 }
    )!;

    // Late-listed XLRE determines commonStartDate when windowYears is null (MAX)
    expect(res.limitingTicker).toEqual({ ticker: "XLRE", firstDate: "2015-10-08" });

    // Under a shorter window (3Y), XLRE no longer limits the active window
    const res3y = analyzePortfolio(
      universe,
      [
        { ticker: "SPY", weight: 50 },
        { ticker: "IEF", weight: 30 },
        { ticker: "XLRE", weight: 20 },
      ],
      [],
      { windowYears: 3 }
    )!;
    expect(res3y.limitingTicker).toBeNull();

    // Carino exact additive identities (< 1e-6)
    const items = res.assetContributions;
    expect(items).toHaveLength(3);
    const sumCum = items.reduce((a, x) => a + x.cumReturnContribPct, 0);
    const sumAnn = items.reduce((a, x) => a + x.annReturnContribPct, 0);
    const sumDollar = items.reduce((a, x) => a + x.dollarPnlContrib, 0);
    const sumMaxDd = items.reduce((a, x) => a + x.maxDdContribPct, 0);
    const sumRisk = items.reduce((a, x) => a + x.riskContribPct, 0);
    const sumAvgW = items.reduce((a, x) => a + x.avgWeightPct, 0);

    expect(Math.abs(sumCum - res.grossTotalReturnPct)).toBeLessThan(1e-6);
    expect(Math.abs(sumAnn - res.grossCagrPct)).toBeLessThan(1e-6);
    expect(Math.abs(sumDollar - res.grossDollarGainUsd)).toBeLessThan(1e-5);
    expect(Math.abs(sumDollar - res.totalGainUsd)).toBeLessThan(0.05);
    expect(Math.abs(sumMaxDd - res.maxDrawdownPct)).toBeLessThan(0.02);
    expect(sumRisk).toBeCloseTo(100, 1);
    expect(sumAvgW).toBeCloseTo(100, 1);

    // Monotonic rising equity (zero drawdown) should yield exact 0 maxDdContribPct
    const flatUpDates = universe.dates.slice(0, 60);
    const upUniverse: UniversePricesPayload = {
      calendar_anchor: "SPY",
      start_date: flatUpDates[0],
      end_date: flatUpDates[flatUpDates.length - 1],
      trading_days: flatUpDates.length,
      dates: flatUpDates,
      assets: [
        { ticker: "SPY", name: "SPY", category: "benchmark", first_date: flatUpDates[0], investable: true },
        { ticker: "IEF", name: "IEF", category: "cross_asset", first_date: flatUpDates[0], investable: true },
      ],
      presets: [],
      series: {
        SPY: flatUpDates.map((_, i) => 100 + i),
        IEF: flatUpDates.map((_, i) => 100 + i * 0.5),
      },
    };
    const upRes = analyzePortfolio(
      upUniverse,
      [
        { ticker: "SPY", weight: 60 },
        { ticker: "IEF", weight: 40 },
      ],
      []
    )!;
    expect(upRes.maxDrawdownPct).toBe(0);
    expect(upRes.assetContributions.every((x) => x.maxDdContribPct === 0)).toBe(true);

    // Markdown report contains Carino attribution table
    const mdTw = buildMarkdownReport(res, "monthly", "SPY", "zh-TW");
    expect(mdTw).toContain("Carino");
    expect(mdTw).toContain("XLRE");
  });

  it("computes PortfolioHealthMetrics and compares all 5 rebalance strategies consistently", () => {
    const universe = makeSyntheticUniverse();
    const holdings = [
      { ticker: "SPY", weight: 60 },
      { ticker: "IEF", weight: 40 },
    ];
    const res = analyzePortfolio(universe, holdings, [], {
      rebalanceMode: "quarterly",
      txCostBps: 15,
      riskFreeRatePct: 2,
      windowYears: 5,
    })!;

    // Effective assets by weight: 1 / (0.6^2 + 0.4^2) = 1 / 0.52 = 1.923 -> 1.92
    expect(res.health.effectiveAssetsWeight).toBeCloseTo(1.92, 2);
    expect(res.health.effectiveAssetsRisk).toBeGreaterThanOrEqual(1);
    expect(res.health.effectiveAssetsRisk).toBeLessThanOrEqual(2);
    expect(res.health.diversificationRatio).toBeGreaterThanOrEqual(1);
    expect(["SPY", "IEF"]).toContain(res.health.maxRiskSource.ticker);
    expect(["SPY", "IEF"]).toContain(res.health.worstDdDrag.ticker);
    if (res.health.bestDdHedge !== null) {
      expect(res.health.bestDdHedge.maxDdContribPct).toBeGreaterThan(0);
    }

    const cmp = compareRebalanceStrategies(universe, holdings, {
      txCostBps: 15,
      riskFreeRatePct: 2,
      windowYears: 5,
    });
    expect(cmp).toHaveLength(5);
    expect(cmp.map((r) => r.mode)).toEqual(["monthly", "quarterly", "annual", "threshold_5", "buy_and_hold"]);

    // Quarterly row in comparison matches analyzePortfolio exactly
    const qRow = cmp.find((r) => r.mode === "quarterly")!;
    expect(qRow.cagrPct).toBe(res.cagrPct);
    expect(qRow.volPct).toBe(res.annVolPct);
    expect(qRow.maxDrawdownPct).toBe(res.maxDrawdownPct);
    expect(qRow.sharpe).toBe(res.sharpe);
    expect(qRow.annualTurnoverPct).toBe(res.annualizedTurnoverPct);

    // Buy & Hold has 0 turnover and 0 cost drag; monthly >= quarterly >= annual turnover
    const bhRow = cmp.find((r) => r.mode === "buy_and_hold")!;
    const mRow = cmp.find((r) => r.mode === "monthly")!;
    const aRow = cmp.find((r) => r.mode === "annual")!;
    expect(bhRow.annualTurnoverPct).toBe(0);
    expect(bhRow.totalCostDragPct).toBe(0);
    expect(mRow.annualTurnoverPct).toBeGreaterThanOrEqual(qRow.annualTurnoverPct);
    expect(qRow.annualTurnoverPct).toBeGreaterThanOrEqual(aRow.annualTurnoverPct);
  });

  it("runs zero-lookahead Walk-Forward OOS ERC under 50ms and anchors cleanly at day 252", () => {
    const universe = makeSyntheticUniverse();
    const holdings = [
      { ticker: "SPY", weight: 60 },
      { ticker: "IEF", weight: 40 },
    ];
    const main = analyzePortfolio(universe, holdings, [], { txCostBps: 10 })!;

    const t0 = performance.now();
    const wf = runWalkForwardErc(universe, holdings, { txCostBps: 10 })!;
    const elapsed = performance.now() - t0;

    expect(wf).not.toBeNull();
    expect(elapsed).toBeLessThan(50);
    expect(wf.dates).toEqual(main.dates);
    expect(wf.equityCurve.length).toBe(main.dates.length);
    for (let i = 0; i < 252; i++) expect(wf.equityCurve[i]).toBeNull();
    expect(wf.equityCurve[252]).toBe(main.portfolioEquity[252]);
    expect(wf.equityCurve[wf.equityCurve.length - 1]).not.toBeNull();
    expect(wf.rebalanceCount).toBeGreaterThan(10);
    expect(wf.annualTurnoverPct).toBeGreaterThan(0);

    // Strict zero look-ahead: mutating future prices after index 600 must NOT alter equityCurve[0..600]
    const spyMut = [...universe.series.SPY];
    for (let i = 601; i < spyMut.length; i++) spyMut[i] = (spyMut[i] ?? 100) * 1.8;
    const mutatedUniverse: UniversePricesPayload = {
      ...universe,
      series: { ...universe.series, SPY: spyMut },
    };
    const wfMut = runWalkForwardErc(mutatedUniverse, holdings, { txCostBps: 10 })!;
    expect(wfMut.equityCurve.slice(0, 601)).toEqual(wf.equityCurve.slice(0, 601));

    // Guardrails: single asset or window < 280 days returns null
    expect(runWalkForwardErc(universe, [{ ticker: "SPY", weight: 100 }])).toBeNull();
    expect(runWalkForwardErc(universe, holdings, { windowYears: 1 })).toBeNull();
  });
});
