import type { Locale } from "./i18n";
import type { AssetInfo } from "./types";
import type { BenchmarkKey, PortfolioHolding, RebalanceMode } from "./riskEngine";

export interface PortfolioUrlState {
  holdings: PortfolioHolding[];
  rebalanceMode?: RebalanceMode;
  benchmark?: BenchmarkKey;
  windowYears?: number | null;
  riskFreeRatePct?: number;
  txCostBps?: number;
  useShrinkage?: boolean;
  initialCapital?: number;
  monthlyDca?: number;
  lang?: Locale;
}

export interface ParsedPortfolioUrlState {
  holdings: PortfolioHolding[];
  invalidTickers: string[];
  rebalanceMode?: RebalanceMode;
  benchmark?: BenchmarkKey;
  windowYears?: number | null;
  riskFreeRatePct?: number;
  txCostBps?: number;
  useShrinkage?: boolean;
  initialCapital?: number;
  monthlyDca?: number;
  lang?: Locale;
}

const VALID_REBAL = new Set<RebalanceMode>([
  "monthly",
  "quarterly",
  "annual",
  "threshold_5",
  "buy_and_hold",
]);
const VALID_BENCH = new Set<BenchmarkKey>(["SPY", "QQQ", "CLASSIC_60_40"]);
const VALID_LANG = new Set<Locale>(["zh-TW", "zh-CN", "en"]);

function clampNum(raw: string | null, min: number, max: number): number | undefined {
  if (raw === null || raw.trim() === "") return undefined;
  const n = Number(raw);
  if (!Number.isFinite(n)) return undefined;
  return Math.min(max, Math.max(min, n));
}

export function serializePortfolioState(state: PortfolioUrlState): string {
  const params = new URLSearchParams();
  const merged = new Map<string, number>();
  for (const h of state.holdings) {
    const t = h.ticker.trim().toUpperCase();
    if (!t || !Number.isFinite(h.weight) || h.weight <= 0) continue;
    merged.set(t, (merged.get(t) ?? 0) + h.weight);
  }
  const assetsStr = Array.from(merged.entries())
    .map(([t, w]) => `${t}:${Number(w.toFixed(2))}`)
    .join(",");
  if (assetsStr) params.set("assets", assetsStr);
  if (state.rebalanceMode && state.rebalanceMode !== "monthly") params.set("rebal", state.rebalanceMode);
  if (state.benchmark && state.benchmark !== "SPY") params.set("bench", state.benchmark);
  if (state.windowYears != null && state.windowYears > 0) params.set("win", String(state.windowYears));
  if (state.riskFreeRatePct && state.riskFreeRatePct > 0) params.set("rf", String(Number(state.riskFreeRatePct.toFixed(2))));
  if (state.txCostBps && state.txCostBps > 0) params.set("tx", String(Number(state.txCostBps.toFixed(1))));
  if (state.useShrinkage) params.set("shrink", "1");
  if (state.initialCapital != null && state.initialCapital !== 10000 && state.initialCapital >= 100) {
    params.set("cap", String(Math.round(state.initialCapital)));
  }
  if (state.monthlyDca && state.monthlyDca > 0) params.set("dca", String(Math.round(state.monthlyDca)));
  if (state.lang && state.lang !== "zh-TW") params.set("lang", state.lang);
  return params.toString();
}

export function parsePortfolioStateFromSearch(
  search: string,
  assets?: AssetInfo[]
): ParsedPortfolioUrlState {
  const params = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  const rawAssets = params.get("assets");
  const merged = new Map<string, number>();
  const invalidTickers: string[] = [];

  const assetMap = assets ? new Map(assets.map((a) => [a.ticker.toUpperCase(), a])) : null;

  if (rawAssets) {
    for (const token of rawAssets.split(",")) {
      const [rawT, rawW] = token.split(":");
      const ticker = (rawT ?? "").trim().toUpperCase();
      const weight = Number(rawW);
      if (!ticker) continue;
      if (!Number.isFinite(weight) || weight <= 0) {
        if (!invalidTickers.includes(ticker)) invalidTickers.push(ticker);
        continue;
      }
      if (assetMap) {
        const meta = assetMap.get(ticker);
        if (!meta || !meta.investable) {
          if (!invalidTickers.includes(ticker)) invalidTickers.push(ticker);
          continue;
        }
      }
      merged.set(ticker, (merged.get(ticker) ?? 0) + weight);
    }
  }

  const holdings: PortfolioHolding[] = Array.from(merged.entries()).map(([ticker, weight]) => ({
    ticker,
    weight,
  }));

  const rawRebal = params.get("rebal") as RebalanceMode | null;
  const rebalanceMode = rawRebal && VALID_REBAL.has(rawRebal) ? rawRebal : undefined;

  const rawBench = params.get("bench")?.toUpperCase() as BenchmarkKey | undefined;
  const benchmark = rawBench && VALID_BENCH.has(rawBench) ? rawBench : undefined;

  const rawWin = params.get("win");
  const windowYears =
    rawWin === "max" || rawWin === "MAX"
      ? null
      : clampNum(rawWin, 0.25, 30);

  const riskFreeRatePct = clampNum(params.get("rf"), 0, 20);
  const txCostBps = clampNum(params.get("tx"), 0, 500);
  const rawShrink = params.get("shrink");
  const useShrinkage =
    rawShrink === "1" || rawShrink === "true"
      ? true
      : rawShrink === "0" || rawShrink === "false"
        ? false
        : undefined;

  const initialCapital = clampNum(params.get("cap"), 100, 1_000_000_000);
  const monthlyDca = clampNum(params.get("dca"), 0, 10_000_000);

  const rawLang = params.get("lang") as Locale | null;
  const lang = rawLang && VALID_LANG.has(rawLang) ? rawLang : undefined;

  return {
    holdings,
    invalidTickers,
    rebalanceMode,
    benchmark,
    windowYears,
    riskFreeRatePct,
    txCostBps,
    useShrinkage,
    initialCapital,
    monthlyDca,
    lang,
  };
}
