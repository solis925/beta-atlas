import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { ASSET_NAMES, PRESET_LABELS } from "../i18n";
import {
  computeFxHedgeInsight,
  FX_HEDGE_COPY,
  getFxHedgePair,
} from "../fxHedgeInsight";
import type { UniversePricesPayload } from "../types";

const UNIVERSE_JSON_PATH = path.resolve(
  __dirname,
  "../../../public/data/universe_prices.json"
);

function loadUniverseSnapshot(): UniversePricesPayload {
  const raw = fs.readFileSync(UNIVERSE_JSON_PATH, "utf8");
  return JSON.parse(raw) as UniversePricesPayload;
}

describe("universe & i18n contract", () => {
  it("keeps ASSET_NAMES keys identical across all 3 locales and 100% aligned with universe_prices.json (>= 84 tickers)", () => {
    const universe = loadUniverseSnapshot();
    const universeTickers = universe.assets.map((a) => a.ticker).sort();
    expect(universeTickers.length).toBeGreaterThanOrEqual(84);

    const twKeys = Object.keys(ASSET_NAMES["zh-TW"]).sort();
    const cnKeys = Object.keys(ASSET_NAMES["zh-CN"]).sort();
    const enKeys = Object.keys(ASSET_NAMES.en).sort();

    expect(twKeys).toEqual(cnKeys);
    expect(twKeys).toEqual(enKeys);
    expect(twKeys).toEqual(universeTickers);
  });

  it("ensures ASSET_NAMES['zh-CN'] contains no traditional Chinese terms (航太/掩護/檔)", () => {
    const forbiddenTerms = ["航太", "掩護", "檔"];
    const offending: string[] = [];
    for (const [ticker, label] of Object.entries(ASSET_NAMES["zh-CN"])) {
      for (const term of forbiddenTerms) {
        if (label.includes(term)) {
          offending.push(`${ticker}: ${label} (contains "${term}")`);
        }
      }
    }
    expect(offending).toEqual([]);
  });

  it("keeps PRESET_LABELS keys identical across all 3 locales and 100% aligned with universe_prices.json presets", () => {
    const universe = loadUniverseSnapshot();
    const presetIds = universe.presets.map((p) => p.id).sort();
    expect(presetIds.length).toBeGreaterThanOrEqual(8);

    const twIds = Object.keys(PRESET_LABELS["zh-TW"]).sort();
    const cnIds = Object.keys(PRESET_LABELS["zh-CN"]).sort();
    const enIds = Object.keys(PRESET_LABELS.en).sort();

    expect(twIds).toEqual(cnIds);
    expect(twIds).toEqual(enIds);
    expect(twIds).toEqual(presetIds);
  });
});

describe("fxHedgeInsight", () => {
  function makeSyntheticFxPrices(days = 253): UniversePricesPayload {
    const dates = Array.from({ length: days }, (_, i) => {
      const d = new Date(Date.UTC(2024, 0, 2 + i));
      return d.toISOString().slice(0, 10);
    });
    // Exact deterministic growth paths:
    // DXJ: 100 -> 100 * 1.21 = 121 (+21% over 252 trading days = 1.0Y)
    // EWJ: 100 -> 100 * 1.10 = 110 (+10% over 252 trading days = 1.0Y)
    // HEFA: alternating +2%/-0.5% higher vol & higher return vs EFA flat +5%
    const dxj = dates.map((_, i) => 100 * Math.pow(1.21, i / 252));
    const ewj = dates.map((_, i) => 100 * Math.pow(1.1, i / 252));
    const hefa: (number | null)[] = [];
    const efa: (number | null)[] = [];
    let h = 100;
    let e = 100;
    for (let i = 0; i < days; i++) {
      if (i > 0) {
        h *= i % 2 === 0 ? 1.008 : 0.994;
        e *= i % 2 === 0 ? 1.002 : 0.999;
      }
      hefa.push(i < 5 ? null : h);
      efa.push(e);
    }
    return {
      calendar_anchor: "SPY",
      start_date: dates[0],
      end_date: dates[dates.length - 1],
      trading_days: days,
      dates,
      assets: [],
      presets: [],
      series: { DXJ: dxj, EWJ: ewj, HEFA: hefa, EFA: efa },
    };
  }

  it("maps DXJ/EWJ to jp and HEFA/EFA to eafe, returning null for unsupported tickers", () => {
    expect(getFxHedgePair("DXJ")).toEqual({ hedged: "DXJ", unhedged: "EWJ", pairKey: "jp" });
    expect(getFxHedgePair("ewj")).toEqual({ hedged: "DXJ", unhedged: "EWJ", pairKey: "jp" });
    expect(getFxHedgePair("HEFA")).toEqual({ hedged: "HEFA", unhedged: "EFA", pairKey: "eafe" });
    expect(getFxHedgePair(" efa ")).toEqual({ hedged: "HEFA", unhedged: "EFA", pairKey: "eafe" });
    expect(getFxHedgePair("SPY")).toBeNull();
    expect(getFxHedgePair("^VIX")).toBeNull();
  });

  it("computes exact cumulative spread, CAGR spread, and vol diff for DXJ/EWJ and HEFA/EFA", () => {
    const prices = makeSyntheticFxPrices(253);

    const jpFromDxj = computeFxHedgeInsight(prices, "DXJ");
    const jpFromEwj = computeFxHedgeInsight(prices, "EWJ");
    expect(jpFromDxj).not.toBeNull();
    expect(jpFromEwj).toEqual(jpFromDxj);
    expect(jpFromDxj!.pair.pairKey).toBe("jp");
    expect(jpFromDxj!.years).toBe(1.0);
    expect(jpFromDxj!.cumSpreadPct).toBeCloseTo(11.0, 1);
    expect(jpFromDxj!.cagrSpreadPct).toBeCloseTo(11.0, 2);
    expect(jpFromDxj!.volDiffPct).toBeCloseTo(0, 2);

    const eafeFromHefa = computeFxHedgeInsight(prices, "HEFA");
    const eafeFromEfa = computeFxHedgeInsight(prices, "EFA");
    expect(eafeFromHefa).not.toBeNull();
    expect(eafeFromEfa).toEqual(eafeFromHefa);
    expect(eafeFromHefa!.pair.pairKey).toBe("eafe");
    expect(eafeFromHefa!.startDate).toBe(prices.dates[5]);
    expect(eafeFromHefa!.endDate).toBe(prices.dates[252]);
    expect(eafeFromHefa!.volDiffPct).toBeGreaterThan(0);

    expect(computeFxHedgeInsight(prices, "SPY")).toBeNull();
    expect(computeFxHedgeInsight(null, "DXJ")).toBeNull();
    expect(computeFxHedgeInsight(makeSyntheticFxPrices(40), "DXJ")).toBeNull();
  });

  it("exposes idiomatic localized copy for both jp and eafe pairs", () => {
    expect(FX_HEDGE_COPY.jp["zh-TW"].sub).toBe(
      "共同區間實測：日圓對沖 vs 未對沖日本股票 ETF"
    );
    expect(FX_HEDGE_COPY.eafe["zh-TW"].title).toContain("HEFA vs EFA");
    expect(FX_HEDGE_COPY.eafe["zh-CN"].title).toContain("HEFA vs EFA");
    expect(FX_HEDGE_COPY.eafe.en.title).toContain("HEFA vs EFA");
  });
});
