import { describe, expect, it } from "vitest";
import {
  analyzePortfolio,
  buildMarkdownReport,
  computeBenchmarkAttribution,
  computeCovarianceMatrix,
  computeDailyReturnsFromPrices,
  computeRiskContributions,
  computeVaRAndCVaR,
  equityAndDrawdown,
  normalizeHoldings,
  simulatePortfolioReturnsWithStats,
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
});
