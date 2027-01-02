"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  ChevronDown,
  Copy,
  Download,
  FileSpreadsheet,
  FlaskConical,
  Info,
  Pin,
  PinOff,
  Printer,
  RefreshCw,
  RotateCcw,
  Share2,
  Trash2,
  X,
} from "lucide-react";
import EChartBox from "./EChartBox";
import AssetCombobox from "./portfolio/AssetCombobox";
import PortfolioAttributionSection from "./portfolio/PortfolioAttributionSection";
import PortfolioKpiGrid from "./portfolio/PortfolioKpiGrid";
import PortfolioChartsExtra from "./portfolio/PortfolioChartsExtra";
import SavedPortfoliosStrip from "./portfolio/SavedPortfoliosStrip";
import {
  PortfolioFactorsAndTailSection,
  PortfolioShockAndForecastSection,
} from "./portfolio/PortfolioAdvancedAnalytics";
import {
  buildDrawdownOption,
  buildEquityOption,
  buildFrontierOption,
  type ChartHighlightPeriod,
} from "./portfolio/portfolioChartOptions";
import {
  MonthlyHeatmapSection,
  RebalanceComparisonCard,
  RegimeAndRollingColumn,
  StressTestsCard,
} from "./portfolio/PortfolioTablesSection";
import {
  A11Y_LABELS,
  PRESET_LABELS,
  STRESS_SCENARIO_LABELS,
  TEXT,
  translateBenchmark,
  type Locale,
} from "@/lib/i18n";
import { PORTFOLIO_EXTRA_TEXT } from "@/lib/i18nPortfolio";
import {
  serializePortfolioState,
  type ParsedPortfolioUrlState,
} from "@/lib/portfolioUrl";
import {
  analyzePortfolio,
  buildBacktestCsv,
  buildMarkdownReport,
  compareRebalanceStrategies,
  runWalkForwardErc,
  safeZero,
  type BenchmarkKey,
  type PortfolioAnalysisResult,
  type PortfolioHolding,
  type RebalanceMode,
} from "@/lib/riskEngine";
import { getChartPalette, type ThemeMode } from "@/lib/theme";
import type { PresetPortfolio, SentimentHistoryPoint, UniversePricesPayload } from "@/lib/types";

interface PortfolioLabTabProps {
  pricesData: UniversePricesPayload | null;
  pricesError: string | null;
  sentimentHistory: SentimentHistoryPoint[];
  holdings: PortfolioHolding[];
  onChangeHoldings: (next: PortfolioHolding[]) => void;
  locale: Locale;
  theme?: ThemeMode;
  initialAddTicker?: string | null;
  onConsumeAddTicker?: () => void;
  presetSignal?: { id: string; nonce: number } | null;
  onConsumePresetSignal?: () => void;
  initialUrlState?: ParsedPortfolioUrlState | null;
  onConsumeUrlState?: () => void;
  onRetryPrices?: () => void;
  batchTickersSignal?: { id: number; tickers: string[] } | null;
  onConsumeBatchSignal?: () => void;
  onRequestTickerFeedback?: (query: string) => void;
}

const DEFAULT_60_40: PortfolioHolding[] = [
  { ticker: "SPY", weight: 60 },
  { ticker: "IEF", weight: 40 },
];

const CAPITAL_PRESETS = [10000, 50000, 100000];

const WINDOW_OPTIONS: { label: string; value: number | null }[] = [
  { label: "1Y", value: 1 },
  { label: "3Y", value: 3 },
  { label: "5Y", value: 5 },
  { label: "10Y", value: 10 },
  { label: "MAX", value: null },
];

function weightsToExact100(tickers: string[], weights: number[]): PortfolioHolding[] {
  const k = tickers.length;
  if (k === 0) return [];
  const raw = weights.map((w) => Math.max(0, Number.isFinite(w) ? w : 0));
  const sum = raw.reduce((a, b) => a + b, 0);
  if (sum <= 0) return equalWeightHoldings(tickers);
  const scaled = raw.map((w) => Number(((w / sum) * 100).toFixed(1)));
  const diff = Number((100 - scaled.reduce((a, b) => a + b, 0)).toFixed(1));
  if (scaled.length > 0 && Math.abs(diff) <= 1) {
    let maxIdx = 0;
    for (let i = 1; i < scaled.length; i++) if (scaled[i] > scaled[maxIdx]) maxIdx = i;
    scaled[maxIdx] = Number(Math.max(0, scaled[maxIdx] + diff).toFixed(1));
  }
  return tickers.map((ticker, i) => ({ ticker, weight: scaled[i] }));
}

function equalWeightHoldings(tickers: string[]): PortfolioHolding[] {
  const k = tickers.length;
  if (k === 0) return [];
  const base = Number((100 / k).toFixed(1));
  const out = tickers.map((ticker) => ({ ticker, weight: base }));
  const diff = Number((100 - base * k).toFixed(1));
  out[out.length - 1].weight = Number(Math.max(0, base + diff).toFixed(1));
  return out;
}

async function copyTextWithFallback(text: string): Promise<boolean> {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below
    }
  }
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

function triggerFileDownload(content: string, filename: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function matchActivePresetId(
  holdings: PortfolioHolding[],
  presets: PresetPortfolio[]
): string | null {
  const positive = holdings.filter((h) => Number.isFinite(h.weight) && h.weight > 0);
  const sum = positive.reduce((acc, h) => acc + h.weight, 0);
  if (sum <= 0) return null;
  const currentMap = new Map<string, number>();
  for (const h of positive) {
    const key = h.ticker.toUpperCase();
    currentMap.set(key, (currentMap.get(key) ?? 0) + (h.weight / sum) * 100);
  }
  for (const preset of presets) {
    const entries = Object.entries(preset.weights).filter(([, w]) => w > 0);
    if (entries.length !== currentMap.size) continue;
    const pSum = entries.reduce((acc, [, w]) => acc + w, 0);
    if (pSum <= 0) continue;
    const isMatch = entries.every(([ticker, w]) => {
      const curPct = currentMap.get(ticker.toUpperCase());
      if (curPct === undefined) return false;
      const targetPct = (w / pSum) * 100;
      return Math.abs(curPct - targetPct) <= 0.5;
    });
    if (isMatch) return preset.id;
  }
  return null;
}

export default function PortfolioLabTab({
  pricesData,
  pricesError,
  sentimentHistory,
  holdings,
  onChangeHoldings,
  locale,
  theme = "dark",
  initialAddTicker = null,
  onConsumeAddTicker,
  presetSignal = null,
  onConsumePresetSignal,
  initialUrlState = null,
  onConsumeUrlState,
  onRetryPrices,
  batchTickersSignal = null,
  onConsumeBatchSignal,
  onRequestTickerFeedback,
}: PortfolioLabTabProps) {
  const [rebalanceMode, setRebalanceMode] = useState<RebalanceMode>("monthly");
  const [benchmark, setBenchmark] = useState<BenchmarkKey>("SPY");
  const [riskFreeRatePct, setRiskFreeRatePct] = useState<number>(0);
  const [txCostBps, setTxCostBps] = useState<number>(0);
  const [useShrinkage, setUseShrinkage] = useState<boolean>(false);
  const [windowYears, setWindowYears] = useState<number | null>(null);
  const [initialCapital, setInitialCapital] = useState<number>(10000);
  const [monthlyDca, setMonthlyDca] = useState<number>(0);
  const [scaleMode, setScaleMode] = useState<"index" | "dollar">("index");
  const [axisScale, setAxisScale] = useState<"linear" | "log">("linear");
  const [showWalkForwardErc, setShowWalkForwardErc] = useState<boolean>(false);
  const [selectedStressId, setSelectedStressId] = useState<string | null>(null);
  const [pinnedSnapshot, setPinnedSnapshot] = useState<PortfolioAnalysisResult | null>(null);
  const [whatIfState, setWhatIfState] = useState<{
    excludedTicker: string;
    prevHoldings: PortfolioHolding[];
  } | null>(null);
  const [copiedShare, setCopiedShare] = useState<boolean>(false);
  const [copiedReport, setCopiedReport] = useState<boolean>(false);
  const [exportMenuOpen, setExportMenuOpen] = useState<boolean>(false);
  const [highlightedTicker, setHighlightedTicker] = useState<string | null>(null);
  const [tickerBanner, setTickerBanner] = useState<string | null>(null);
  const [invalidTickersWarning, setInvalidTickersWarning] = useState<string[]>([]);

  const lastPresetNonceRef = useRef<number | null>(null);
  const lastBatchIdRef = useRef<number | null>(null);
  const exportMenuRef = useRef<HTMLDivElement | null>(null);
  const holdingsRef = useRef<PortfolioHolding[]>(holdings);
  holdingsRef.current = holdings;

  const t = TEXT[locale].portfolio;
  const tx = PORTFOLIO_EXTRA_TEXT[locale];
  const a11y = A11Y_LABELS[locale];
  const palette = useMemo(() => getChartPalette(theme), [theme]);

  const investableAssets = useMemo(
    () => (pricesData ? pricesData.assets.filter((a) => a.investable) : []),
    [pricesData]
  );

  const availableToAdd = useMemo(() => {
    const heldSet = new Set(holdings.map((h) => h.ticker.toUpperCase()));
    return investableAssets.filter((a) => !heldSet.has(a.ticker.toUpperCase()));
  }, [investableAssets, holdings]);

  useEffect(() => {
    if (!exportMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (exportMenuRef.current && !exportMenuRef.current.contains(e.target as Node)) {
        setExportMenuOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setExportMenuOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleKey);
    };
  }, [exportMenuOpen]);

  useEffect(() => {
    if (!initialUrlState) return;
    if (initialUrlState.rebalanceMode) setRebalanceMode(initialUrlState.rebalanceMode);
    if (initialUrlState.benchmark) setBenchmark(initialUrlState.benchmark);
    if (initialUrlState.windowYears !== undefined) setWindowYears(initialUrlState.windowYears);
    if (initialUrlState.riskFreeRatePct !== undefined) setRiskFreeRatePct(initialUrlState.riskFreeRatePct);
    if (initialUrlState.txCostBps !== undefined) setTxCostBps(initialUrlState.txCostBps);
    if (initialUrlState.useShrinkage !== undefined) setUseShrinkage(initialUrlState.useShrinkage);
    if (initialUrlState.initialCapital !== undefined) {
      setInitialCapital(initialUrlState.initialCapital);
      if (initialUrlState.initialCapital !== 10000) setScaleMode("dollar");
    }
    if (initialUrlState.monthlyDca !== undefined) {
      setMonthlyDca(initialUrlState.monthlyDca);
      if (initialUrlState.monthlyDca > 0) setScaleMode("dollar");
    }
    if (initialUrlState.invalidTickers.length > 0) {
      setInvalidTickersWarning(initialUrlState.invalidTickers);
    }
    onConsumeUrlState?.();
  }, [initialUrlState, onConsumeUrlState]);

  useEffect(() => {
    if (!batchTickersSignal || !pricesData) return;
    if (lastBatchIdRef.current === batchTickersSignal.id) return;
    lastBatchIdRef.current = batchTickersSignal.id;
    const valid = Array.from(
      new Set(
        batchTickersSignal.tickers
          .map((x) => x.trim().toUpperCase())
          .filter(
            (tk) =>
              pricesData.assets.some((a) => a.investable && a.ticker.toUpperCase() === tk) &&
              Boolean(pricesData.series[tk])
          )
      )
    );
    if (valid.length > 0) {
      onChangeHoldings(equalWeightHoldings(valid));
      setTickerBanner(`${valid.join(", ")} · ${tx.applyEqualWeight}`);
    }
    onConsumeBatchSignal?.();
  }, [batchTickersSignal, pricesData, onChangeHoldings, onConsumeBatchSignal, tx.applyEqualWeight]);

  const activePresetId = useMemo(
    () => (pricesData ? matchActivePresetId(holdings, pricesData.presets) : null),
    [holdings, pricesData]
  );

  useEffect(() => {
    if (!initialAddTicker || !pricesData) return;
    const normalizedTicker = initialAddTicker.trim().toUpperCase();
    const assetExists =
      pricesData.assets.some(
        (a) => a.investable && a.ticker.toUpperCase() === normalizedTicker
      ) && Boolean(pricesData.series[normalizedTicker]);

    if (assetExists) {
      const current = holdingsRef.current;
      const alreadyExists = current.some((h) => h.ticker.toUpperCase() === normalizedTicker);
      if (!alreadyExists) {
        onChangeHoldings([...current, { ticker: normalizedTicker, weight: 10 }]);
        setTickerBanner(`${normalizedTicker} ${tx.addedNotice}`);
      } else {
        setTickerBanner(`${normalizedTicker} ${tx.alreadyInNotice}`);
      }
      setHighlightedTicker(normalizedTicker);
    }
    onConsumeAddTicker?.();
  }, [initialAddTicker, pricesData, onChangeHoldings, onConsumeAddTicker, tx.addedNotice, tx.alreadyInNotice]);

  useEffect(() => {
    if (!tickerBanner && !highlightedTicker) return;
    const timer = window.setTimeout(() => {
      setHighlightedTicker(null);
      setTickerBanner(null);
    }, 3200);
    return () => window.clearTimeout(timer);
  }, [tickerBanner, highlightedTicker]);

  useEffect(() => {
    if (!presetSignal || !pricesData) return;
    if (lastPresetNonceRef.current === presetSignal.nonce) return;
    const targetPreset = pricesData.presets.find((p) => p.id === presetSignal.id);
    if (!targetPreset) {
      onConsumePresetSignal?.();
      return;
    }
    lastPresetNonceRef.current = presetSignal.nonce;
    onChangeHoldings(
      Object.entries(targetPreset.weights).map(([ticker, w]) => ({
        ticker,
        weight: Number((w * 100).toFixed(1)),
      }))
    );
    onConsumePresetSignal?.();
  }, [presetSignal, pricesData, onChangeHoldings, onConsumePresetSignal]);

  const rawWeightSum = useMemo(
    () => holdings.reduce((acc, h) => acc + (Number.isFinite(h.weight) ? Math.max(0, h.weight) : 0), 0),
    [holdings]
  );

  const analysis = useMemo(() => {
    if (!pricesData) return null;
    return analyzePortfolio(pricesData, holdings, sentimentHistory, {
      rebalanceMode,
      benchmark,
      riskFreeRatePct,
      txCostBps,
      useShrinkage,
      windowYears,
      initialCapital,
      monthlyDca,
    });
  }, [
    pricesData,
    holdings,
    sentimentHistory,
    rebalanceMode,
    benchmark,
    riskFreeRatePct,
    txCostBps,
    useShrinkage,
    windowYears,
    initialCapital,
    monthlyDca,
  ]);

  const rebalanceComparison = useMemo(() => {
    if (!pricesData || rawWeightSum <= 0) return [];
    return compareRebalanceStrategies(pricesData, holdings, {
      benchmark,
      riskFreeRatePct,
      txCostBps,
      windowYears,
    });
  }, [pricesData, holdings, rawWeightSum, benchmark, riskFreeRatePct, txCostBps, windowYears]);

  const walkForwardErc = useMemo(() => {
    if (!pricesData || !showWalkForwardErc || rawWeightSum <= 0) return null;
    return runWalkForwardErc(pricesData, holdings, {
      rebalanceMode,
      benchmark,
      riskFreeRatePct,
      txCostBps,
      windowYears,
    });
  }, [
    pricesData,
    showWalkForwardErc,
    holdings,
    rawWeightSum,
    rebalanceMode,
    benchmark,
    riskFreeRatePct,
    txCostBps,
    windowYears,
  ]);

  const canRunWalkForward = useMemo(() => {
    if (!analysis) return false;
    return analysis.normalizedWeights.length >= 2 && analysis.tradingDays >= 280;
  }, [analysis]);

  const highlightPeriod: ChartHighlightPeriod | null = useMemo(() => {
    if (!analysis || !selectedStressId) return null;
    const match = analysis.stressTests.find((s) => s.id === selectedStressId && s.applicable);
    if (!match) return null;
    return {
      startDate: match.startDate,
      endDate: match.endDate,
      label: STRESS_SCENARIO_LABELS[locale][match.id] ?? match.name,
    };
  }, [analysis, selectedStressId, locale]);

  const equityOption = useMemo(
    () =>
      analysis
        ? buildEquityOption({
            analysis,
            benchmark,
            locale,
            theme,
            scaleMode,
            axisScale,
            snapshot: pinnedSnapshot,
            highlightPeriod,
            walkForwardErc: showWalkForwardErc ? walkForwardErc : null,
          })
        : {},
    [
      analysis,
      benchmark,
      locale,
      theme,
      scaleMode,
      axisScale,
      pinnedSnapshot,
      highlightPeriod,
      showWalkForwardErc,
      walkForwardErc,
    ]
  );

  const drawdownOption = useMemo(
    () =>
      analysis
        ? buildDrawdownOption({
            analysis,
            benchmark,
            locale,
            theme,
            snapshot: pinnedSnapshot,
            highlightPeriod,
          })
        : {},
    [analysis, benchmark, locale, theme, pinnedSnapshot, highlightPeriod]
  );

  const frontierOption = useMemo(
    () => (analysis ? buildFrontierOption({ analysis, locale, theme }) : {}),
    [analysis, locale, theme]
  );

  const handleShareUrl = async () => {
    const qs = serializePortfolioState({
      holdings,
      rebalanceMode,
      benchmark,
      windowYears,
      riskFreeRatePct,
      txCostBps,
      useShrinkage,
      initialCapital,
      monthlyDca,
      lang: locale,
    });
    const baseUrl = `${window.location.origin}${window.location.pathname}`;
    const fullUrl = qs ? `${baseUrl}?${qs}` : baseUrl;
    const ok = await copyTextWithFallback(fullUrl);
    if (ok) {
      setCopiedShare(true);
      window.setTimeout(() => setCopiedShare(false), 1800);
    } else {
      setTickerBanner(tx.clipboardFallbackHint);
    }
  };

  const handleCopyReport = async () => {
    if (!analysis) return;
    setExportMenuOpen(false);
    const md = buildMarkdownReport(analysis, rebalanceMode, benchmark, locale);
    const ok = await copyTextWithFallback(md);
    if (ok) {
      setCopiedReport(true);
      window.setTimeout(() => setCopiedReport(false), 1800);
    } else {
      setTickerBanner(tx.clipboardFallbackHint);
    }
  };

  const handleDownloadReport = () => {
    if (!analysis) return;
    setExportMenuOpen(false);
    const md = buildMarkdownReport(analysis, rebalanceMode, benchmark, locale);
    triggerFileDownload(md, `beta-atlas-risk-report-${analysis.endDate}.md`, "text/markdown;charset=utf-8");
  };

  const handleDownloadCsv = () => {
    if (!analysis) return;
    setExportMenuOpen(false);
    const csv = `\uFEFF${buildBacktestCsv(analysis)}`;
    triggerFileDownload(csv, `beta-atlas-backtest-${analysis.endDate}.csv`, "text/csv;charset=utf-8");
  };

  const handlePrintReport = () => {
    setExportMenuOpen(false);
    window.print();
  };

  if (pricesError) {
    return (
      <div className="atlas-card flex flex-wrap items-center justify-between gap-4 border-[var(--negative)]/40 p-6 text-sm text-[var(--negative)]">
        <div>
          {t.loadFail}
          {pricesError}
        </div>
        {onRetryPrices && (
          <button
            type="button"
            aria-label={a11y.retryLoad}
            onClick={onRetryPrices}
            className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 py-1.5 text-[13px] font-medium text-[var(--text-primary)] transition-colors duration-150 hover:border-[var(--accent)] hover:text-[var(--accent)]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            {tx.retryPricesBtn}
          </button>
        )}
      </div>
    );
  }

  if (!pricesData) {
    return (
      <div className="atlas-card p-10 text-center text-sm text-[var(--text-secondary)]">
        {t.loadingMatrix}
      </div>
    );
  }

  const normalizeInUi = () => {
    if (rawWeightSum <= 0) return;
    onChangeHoldings(
      weightsToExact100(
        holdings.map((h) => h.ticker),
        holdings.map((h) => h.weight)
      )
    );
  };

  const applyEqualWeight = () => {
    if (holdings.length === 0) return;
    onChangeHoldings(equalWeightHoldings(holdings.map((h) => h.ticker)));
  };

  const applyFrontierPoint = (weights: number[], label: string) => {
    if (!analysis?.frontier) return;
    onChangeHoldings(weightsToExact100(analysis.frontier.tickers, weights));
    setTickerBanner(label);
  };

  const addHoldingByTicker = (ticker: string) => {
    const upper = ticker.trim().toUpperCase();
    if (!upper || holdings.some((h) => h.ticker.toUpperCase() === upper)) return;
    onChangeHoldings([...holdings, { ticker: upper, weight: 10 }]);
    setHighlightedTicker(upper);
    setTickerBanner(`${upper} ${tx.addedNotice}`);
  };

  const handleWhatIfExclude = (ticker: string) => {
    if (!analysis) return;
    const upper = ticker.toUpperCase();
    const remaining = holdings.filter(
      (h) => h.ticker.toUpperCase() !== upper && Number.isFinite(h.weight) && h.weight > 0
    );
    if (remaining.length === 0) return;
    const prevSnapshot = whatIfState ? pinnedSnapshot : analysis;
    const prevHoldings = whatIfState ? whatIfState.prevHoldings : holdings.map((h) => ({ ...h }));
    setPinnedSnapshot(prevSnapshot);
    setWhatIfState({ excludedTicker: upper, prevHoldings });
    onChangeHoldings(
      weightsToExact100(
        remaining.map((h) => h.ticker),
        remaining.map((h) => h.weight)
      )
    );
  };

  const handleRestoreWhatIf = () => {
    if (!whatIfState) return;
    onChangeHoldings(whatIfState.prevHoldings);
    setWhatIfState(null);
    setPinnedSnapshot(null);
  };

  const positiveHoldingsCount = holdings.filter((h) => Number.isFinite(h.weight) && h.weight > 0).length;
  const assetFirstDateMap = new Map<string, string | null>(
    pricesData.assets.map((a) => [a.ticker.toUpperCase(), a.first_date])
  );

  return (
    <div className="space-y-6">
      {/* Builder & Controls */}
      <section className="atlas-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-[var(--text-primary)]">{t.builderTitle}</h2>
            <p className="text-[13px] text-[var(--text-secondary)]">
              {t.builderSub}{" "}
              {analysis ? (
                <span className="tabular-nums font-medium text-[var(--text-primary)]">
                  {tx.effectiveWindowLabel}: {analysis.commonStartDate} – {analysis.endDate} (
                  {(analysis.tradingDays / 252).toFixed(1)}Y · {analysis.tradingDays}{" "}
                  {tx.tradingDaysUnit})
                </span>
              ) : (
                t.selectValid
              )}
            </p>
          </div>
          <div className="atlas-no-print flex flex-wrap items-center gap-2">
            {pinnedSnapshot ? (
              <button
                type="button"
                onClick={() => setPinnedSnapshot(null)}
                className="inline-flex items-center gap-1.5 rounded-md border border-[var(--warning)]/55 bg-[var(--warning)]/12 px-3 py-1.5 text-[13px] font-medium text-[var(--warning)] transition-colors duration-150 hover:border-[var(--warning)]"
              >
                <PinOff className="h-3.5 w-3.5" />
                {tx.clearSnapshotBtn}
              </button>
            ) : (
              <button
                type="button"
                disabled={!analysis}
                onClick={() => analysis && setPinnedSnapshot(analysis)}
                className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-1.5 text-[13px] text-[var(--text-primary)] transition-colors duration-150 hover:border-[var(--border-strong)] hover:bg-[var(--bg-elevated)] disabled:opacity-40"
              >
                <Pin className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
                {tx.pinSnapshotBtn}
              </button>
            )}

            <button
              type="button"
              onClick={handleShareUrl}
              className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-1.5 text-[13px] text-[var(--text-primary)] transition-colors duration-150 hover:border-[var(--border-strong)] hover:bg-[var(--bg-elevated)]"
            >
              {copiedShare ? (
                <Check className="h-3.5 w-3.5 text-[var(--positive)]" />
              ) : (
                <Share2 className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
              )}
              {copiedShare ? t.linkCopied : t.shareUrl}
            </button>

            <div ref={exportMenuRef} className="relative">
              <button
                type="button"
                disabled={!analysis}
                aria-haspopup="menu"
                aria-expanded={exportMenuOpen}
                onClick={() => setExportMenuOpen((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-md border border-[var(--accent)]/45 bg-[var(--accent-soft)] px-3 py-1.5 text-[13px] font-medium text-[var(--accent)] transition-colors duration-150 hover:border-[var(--accent)] disabled:opacity-40"
              >
                <Download className="h-3.5 w-3.5" />
                {copiedReport ? t.copiedMd : tx.exportMenuLabel}
                <ChevronDown className="h-3.5 w-3.5" />
              </button>
              {exportMenuOpen && analysis && (
                <div
                  role="menu"
                  className="absolute right-0 z-30 mt-1.5 w-52 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] p-1 shadow-lg"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={handleDownloadReport}
                    className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-[13px] text-[var(--text-primary)] transition-colors duration-150 hover:bg-[var(--bg-subtle)]"
                  >
                    <Download className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
                    {t.exportMd}
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    aria-label={a11y.exportCsv}
                    onClick={handleDownloadCsv}
                    className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-[13px] text-[var(--text-primary)] transition-colors duration-150 hover:bg-[var(--bg-subtle)]"
                  >
                    <FileSpreadsheet className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
                    {tx.exportCsv}
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={handleCopyReport}
                    className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-[13px] text-[var(--text-primary)] transition-colors duration-150 hover:bg-[var(--bg-subtle)]"
                  >
                    <Copy className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
                    {t.copyMd}
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={handlePrintReport}
                    className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-[13px] text-[var(--text-primary)] transition-colors duration-150 hover:bg-[var(--bg-subtle)]"
                  >
                    <Printer className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
                    {tx.printReportBtn}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Preset Portfolios + Window Toggle */}
        <div className="mt-4 flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
            <span className="mr-1 text-[13px] text-[var(--text-secondary)]">{t.presetsLabel}</span>
            {pricesData.presets.map((preset) => {
              const locPreset = PRESET_LABELS[locale][preset.id];
              const isActive = activePresetId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => {
                    setWhatIfState(null);
                    onChangeHoldings(
                      Object.entries(preset.weights).map(([ticker, w]) => ({
                        ticker,
                        weight: Number((w * 100).toFixed(1)),
                      }))
                    );
                  }}
                  title={locPreset?.desc ?? preset.description}
                  className={`rounded-md border px-2.5 py-1 text-[12px] transition-colors duration-150 ${
                    isActive
                      ? "border-[var(--accent)] bg-[var(--accent-soft)] font-medium text-[var(--accent)]"
                      : "border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-primary)] hover:border-[var(--border-strong)]"
                  }`}
                >
                  {locPreset?.name ?? preset.name}
                </button>
              );
            })}
            {!activePresetId && (
              <span className="rounded-md bg-[var(--bg-subtle)] px-2 py-1 text-[12px] text-[var(--text-muted)]">
                {tx.customAllocation}
              </span>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <span className="text-[13px] text-[var(--text-secondary)]">{tx.windowLabel}:</span>
            <div
              role="group"
              aria-label={tx.windowLabel}
              className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-0.5"
            >
              {WINDOW_OPTIONS.map((opt) => {
                const active = windowYears === opt.value;
                return (
                  <button
                    key={opt.label}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setWindowYears(opt.value)}
                    className={`tabular-nums rounded-md px-2.5 py-1 text-[13px] font-medium transition-colors duration-150 ${
                      active
                        ? "atlas-tab-active"
                        : "border border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <SavedPortfoliosStrip
          holdings={holdings}
          locale={locale}
          onLoadHoldings={(next, name) => {
            setWhatIfState(null);
            onChangeHoldings(next);
            setTickerBanner(name);
          }}
        />

        {analysis?.limitingTicker && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-md border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-3 py-2 text-[12px] text-[var(--text-secondary)]">
            <span className="flex items-center gap-2">
              <Info className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" />
              <span>
                {tx.limitingTickerPrefix}{" "}
                <strong className="font-semibold text-[var(--text-primary)]">
                  {analysis.limitingTicker.ticker} ({analysis.limitingTicker.firstDate})
                </strong>{" "}
                {tx.limitingTickerSuffix}
              </span>
            </span>
            {holdings.length > 1 && (
              <button
                type="button"
                onClick={() => {
                  const limitTk = analysis.limitingTicker!.ticker.toUpperCase();
                  const next = holdings.filter((h) => h.ticker.toUpperCase() !== limitTk);
                  if (next.length > 0) {
                    onChangeHoldings(
                      weightsToExact100(
                        next.map((h) => h.ticker),
                        next.map((h) => h.weight)
                      )
                    );
                  }
                }}
                className="shrink-0 rounded border border-[var(--accent)]/45 bg-[var(--accent-soft)] px-2 py-0.5 text-[12px] font-medium text-[var(--accent)] transition-colors duration-150 hover:border-[var(--accent)]"
              >
                {locale === "zh-TW"
                  ? `移除 ${analysis.limitingTicker.ticker} 恢復更長歷史`
                  : locale === "zh-CN"
                    ? `移除 ${analysis.limitingTicker.ticker} 恢复更长历史`
                    : `Remove ${analysis.limitingTicker.ticker} for longer history`}
              </button>
            )}
          </div>
        )}

        {whatIfState && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-md border border-[var(--accent)]/50 bg-[var(--accent-soft)] px-3 py-2 text-[12px] text-[var(--accent)]">
            <span className="flex items-center gap-1.5 font-medium">
              <FlaskConical className="h-3.5 w-3.5 shrink-0" />
              {locale === "zh-TW"
                ? `What-if 試算中：已剔除 ${whatIfState.excludedTicker}（KPI Δ 顯示相較原組合變化）`
                : locale === "zh-CN"
                  ? `What-if 试算中：已剔除 ${whatIfState.excludedTicker}（KPI Δ 显示相较原组合变化）`
                  : `What-if Active: Excluding ${whatIfState.excludedTicker} (KPI Δ vs original portfolio)`}
            </span>
            <button
              type="button"
              onClick={handleRestoreWhatIf}
              className="inline-flex items-center gap-1 rounded border border-[var(--accent)]/60 bg-[var(--bg-surface)] px-2.5 py-0.5 text-[12px] font-medium text-[var(--accent)] transition-colors duration-150 hover:bg-[var(--accent-soft)]"
            >
              <RotateCcw className="h-3 w-3" />
              {locale === "zh-TW" ? "還原原組合" : locale === "zh-CN" ? "还原原组合" : "Restore Original"}
            </button>
          </div>
        )}

        {invalidTickersWarning.length > 0 && (
          <div
            role="alert"
            className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-md border border-[var(--warning)]/45 bg-[var(--warning)]/10 px-3 py-2 text-[13px] text-[var(--warning)]"
          >
            <span>
              {tx.invalidTickersWarning}{" "}
              <strong className="font-semibold">{invalidTickersWarning.join(", ")}</strong>
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onChangeHoldings(DEFAULT_60_40);
                  setInvalidTickersWarning([]);
                }}
                className="rounded border border-[var(--warning)]/60 px-2 py-0.5 text-[12px] font-medium transition-colors duration-150 hover:bg-[var(--warning)]/15"
              >
                {tx.resetDefaultPortfolioBtn}
              </button>
              <button
                type="button"
                aria-label={a11y.closeDialog}
                onClick={() => setInvalidTickersWarning([])}
                className="p-0.5 opacity-80 hover:opacity-100"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

        {pinnedSnapshot && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-md border border-[var(--warning)]/40 bg-[var(--warning)]/10 px-3 py-1.5 text-[12px] text-[var(--warning)]">
            <span>
              {tx.snapshotPinnedBadge} · CAGR {safeZero(pinnedSnapshot.cagrPct, 2).toFixed(2)}% · Sharpe{" "}
              {safeZero(pinnedSnapshot.sharpe, 2).toFixed(2)} · MaxDD{" "}
              {safeZero(pinnedSnapshot.maxDrawdownPct, 2).toFixed(2)}%
            </span>
            <button
              type="button"
              onClick={() => setPinnedSnapshot(null)}
              className="underline underline-offset-2 hover:opacity-80"
            >
              {tx.clearSnapshotBtn}
            </button>
          </div>
        )}

        {tickerBanner && (
          <div
            role="status"
            aria-live="polite"
            className="mt-3 rounded-md border border-[var(--accent)]/40 bg-[var(--accent-soft)] px-3 py-2 text-[13px] font-medium text-[var(--accent)]"
          >
            {tickerBanner}
          </div>
        )}

        {/* Holdings Editor + Simulation Parameters */}
        <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="flex min-w-0 flex-col justify-between gap-4 lg:col-span-7">
            <div>
              {/* 6px Proportional Allocation Color Strip */}
              {rawWeightSum > 0 && (
                <div
                  aria-hidden="true"
                  className="mb-2 flex h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]"
                >
                  {holdings.map((h, i) => {
                    const pct = (Math.max(0, h.weight) / rawWeightSum) * 100;
                    if (pct <= 0) return null;
                    const segColor = palette.seriesColors[i % palette.seriesColors.length];
                    return (
                      <div
                        key={h.ticker}
                        title={`${h.ticker}: ${pct.toFixed(1)}%`}
                        style={{ width: `${pct}%`, backgroundColor: segColor }}
                        className="h-full border-r border-[var(--bg-surface)] last:border-r-0"
                      />
                    );
                  })}
                </div>
              )}

              <div className="divide-y divide-[var(--border-subtle)] border-y border-[var(--border-subtle)]">
                {holdings.map((h, idx) => {
                  const isHighlighted = highlightedTicker === h.ticker.toUpperCase();
                  const dotColor = palette.seriesColors[idx % palette.seriesColors.length];
                  const firstDt = assetFirstDateMap.get(h.ticker.toUpperCase());
                  const startYr = firstDt && firstDt.length >= 4 ? firstDt.slice(0, 4) : "";
                  return (
                    <div
                      key={h.ticker}
                      className={`grid grid-cols-[auto_1fr_auto] items-center gap-x-2 gap-y-2 px-2 py-2.5 transition-colors duration-200 sm:flex sm:items-center sm:gap-3 ${
                        isHighlighted ? "bg-[var(--accent-soft)]" : "bg-transparent"
                      }`}
                    >
                      <span className="col-start-1 row-start-1 flex w-22 shrink-0 items-center gap-1.5 text-sm font-semibold text-[var(--text-primary)]">
                        <span
                          aria-hidden="true"
                          style={{ backgroundColor: dotColor }}
                          className="h-2 w-2 shrink-0 rounded-full"
                        />
                        <span>{h.ticker}</span>
                        {startYr && (
                          <span
                            title={`${tx.assetStartDateLabel}: ${firstDt}`}
                            className="tabular-nums text-[12px] font-normal text-[var(--text-muted)]"
                          >
                            {startYr}
                          </span>
                        )}
                      </span>
                      <input
                        aria-label={`${h.ticker} ${a11y.weightSliderSuffix}`}
                        type="range"
                        min={0}
                        max={100}
                        step={1}
                        value={h.weight}
                        onChange={(e) => {
                          const next = [...holdings];
                          next[idx] = { ...h, weight: Number(e.target.value) };
                          onChangeHoldings(next);
                        }}
                        className="atlas-slider col-span-3 row-start-2 w-full sm:order-2 sm:min-w-0 sm:flex-1"
                      />
                      <div className="col-start-3 row-start-1 flex shrink-0 items-center gap-1.5 justify-self-end sm:order-3">
                        <input
                          aria-label={`${h.ticker} ${a11y.weightInputSuffix}`}
                          type="number"
                          min={0}
                          max={100}
                          step={0.5}
                          value={h.weight}
                          onChange={(e) => {
                            const next = [...holdings];
                            next[idx] = { ...h, weight: Math.max(0, Number(e.target.value) || 0) };
                            onChangeHoldings(next);
                          }}
                          className="tabular-nums w-18 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2 py-1 text-right text-[13px] text-[var(--text-primary)] sm:w-20"
                        />
                        <span className="text-[13px] text-[var(--text-secondary)]">%</span>
                        <button
                          type="button"
                          aria-label={`${a11y.removeAssetPrefix} ${h.ticker}`}
                          disabled={holdings.length <= 1}
                          onClick={() => onChangeHoldings(holdings.filter((_, i) => i !== idx))}
                          className="p-0.5 text-[var(--text-muted)] transition-colors duration-150 hover:text-[var(--negative)] disabled:opacity-30"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="space-y-3">
              <AssetCombobox
                availableAssets={availableToAdd}
                locale={locale}
                onAddTicker={addHoldingByTicker}
                onRequestTickerFeedback={onRequestTickerFeedback}
              />

              <div className="flex flex-wrap items-center justify-between gap-2 text-[13px]">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[12px] text-[var(--text-secondary)]">{tx.optBarLabel}:</span>
                  <button
                    type="button"
                    onClick={applyEqualWeight}
                    className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2 py-1 text-[12px] text-[var(--text-primary)] transition-colors duration-150 hover:border-[var(--accent)] hover:text-[var(--accent)]"
                  >
                    {tx.applyEqualWeight}
                  </button>
                  <button
                    type="button"
                    disabled={!analysis?.frontier}
                    onClick={() =>
                      analysis?.frontier &&
                      applyFrontierPoint(analysis.frontier.minVolPoint.weights, tx.applyMinVolShort)
                    }
                    className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2 py-1 text-[12px] text-[var(--text-primary)] transition-colors duration-150 hover:border-[var(--accent)] hover:text-[var(--accent)] disabled:opacity-40"
                  >
                    {tx.applyMinVolShort}
                  </button>
                  <button
                    type="button"
                    disabled={!analysis?.frontier}
                    onClick={() =>
                      analysis?.frontier &&
                      applyFrontierPoint(analysis.frontier.maxSharpePoint.weights, tx.applyMaxSharpeShort)
                    }
                    className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2 py-1 text-[12px] text-[var(--text-primary)] transition-colors duration-150 hover:border-[var(--positive)] hover:text-[var(--positive)] disabled:opacity-40"
                  >
                    {tx.applyMaxSharpeShort}
                  </button>
                  <button
                    type="button"
                    disabled={!analysis?.frontier}
                    onClick={() =>
                      analysis?.frontier &&
                      applyFrontierPoint(analysis.frontier.riskParityPoint.weights, tx.applyRiskParity)
                    }
                    className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2 py-1 text-[12px] text-[var(--text-primary)] transition-colors duration-150 hover:border-[var(--accent)] hover:text-[var(--accent)] disabled:opacity-40"
                  >
                    {tx.applyRiskParity}
                  </button>
                  <button
                    type="button"
                    disabled={!analysis?.frontier}
                    onClick={() =>
                      analysis?.frontier &&
                      applyFrontierPoint(analysis.frontier.maxDivPoint.weights, tx.applyMaxDiv)
                    }
                    className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2 py-1 text-[12px] text-[var(--text-primary)] transition-colors duration-150 hover:border-[var(--accent)] hover:text-[var(--accent)] disabled:opacity-40"
                  >
                    {tx.applyMaxDiv}
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <span
                    className={
                      rawWeightSum <= 0 || Math.abs(rawWeightSum - 100) > 0.2
                        ? "text-[var(--warning)]"
                        : "text-[var(--text-secondary)]"
                    }
                  >
                    {t.rawSum}{" "}
                    <span className="tabular-nums font-semibold">{rawWeightSum.toFixed(1)}%</span>
                  </span>
                  {rawWeightSum > 0 && Math.abs(rawWeightSum - 100) > 0.2 && (
                    <button
                      type="button"
                      onClick={normalizeInUi}
                      className="rounded-md border border-[var(--warning)]/60 px-2.5 py-0.5 text-[12px] text-[var(--warning)] transition-colors duration-150 hover:bg-[var(--warning)]/10"
                    >
                      {t.normBtn}
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 border-t border-[var(--border-subtle)] pt-4 sm:grid-cols-2 lg:col-span-5 lg:grid-cols-1 lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
            <label className="block text-[13px] text-[var(--text-secondary)]">
              {t.rebalLabel}
              <select
                value={rebalanceMode}
                onChange={(e) => setRebalanceMode(e.target.value as RebalanceMode)}
                className="mt-1 w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2 text-[13px] text-[var(--text-primary)]"
              >
                <option value="monthly">{t.rebalMonthly}</option>
                <option value="quarterly">{t.rebalQtr}</option>
                <option value="annual">{t.rebalAnnual}</option>
                <option value="threshold_5">{t.rebalThreshold5}</option>
                <option value="buy_and_hold">{t.rebalBh}</option>
              </select>
            </label>

            <label className="block text-[13px] text-[var(--text-secondary)]">
              {t.benchLabel}
              <select
                value={benchmark}
                onChange={(e) => setBenchmark(e.target.value as BenchmarkKey)}
                className="mt-1 w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2 text-[13px] text-[var(--text-primary)]"
              >
                <option value="SPY">{translateBenchmark("SPY", locale)}</option>
                <option value="QQQ">{translateBenchmark("QQQ", locale)}</option>
                <option value="CLASSIC_60_40">{translateBenchmark("CLASSIC_60_40", locale)}</option>
              </select>
            </label>

            <div className="grid grid-cols-2 gap-2.5">
              <label className="block text-[13px] text-[var(--text-secondary)]">
                <span className="flex items-center justify-between gap-1">
                  <span className="truncate">{tx.initialCapitalLabel}</span>
                </span>
                <input
                  aria-label={a11y.initialCapitalInput}
                  type="number"
                  min={100}
                  max={100000000}
                  step={1000}
                  value={initialCapital}
                  onChange={(e) => {
                    const v = Math.max(100, Number(e.target.value) || 100);
                    setInitialCapital(v);
                  }}
                  className="tabular-nums mt-1 w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2.5 py-1.5 text-[13px] text-[var(--text-primary)]"
                />
                <div className="mt-1.5 flex items-center gap-1">
                  {CAPITAL_PRESETS.map((cap) => (
                    <button
                      key={cap}
                      type="button"
                      onClick={() => {
                        setInitialCapital(cap);
                        setScaleMode("dollar");
                      }}
                      className={`tabular-nums rounded px-1.5 py-0.5 text-[11px] transition-colors duration-150 ${
                        initialCapital === cap
                          ? "bg-[var(--accent-soft)] font-medium text-[var(--accent)]"
                          : "bg-[var(--bg-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      ${cap / 1000}k
                    </button>
                  ))}
                </div>
              </label>

              <label className="block text-[13px] text-[var(--text-secondary)]">
                <span className="block truncate">{tx.monthlyDcaLabel}</span>
                <input
                  aria-label={a11y.monthlyDcaInput}
                  type="number"
                  min={0}
                  max={10000000}
                  step={100}
                  value={monthlyDca}
                  onChange={(e) => {
                    const v = Math.max(0, Number(e.target.value) || 0);
                    setMonthlyDca(v);
                    if (v > 0) setScaleMode("dollar");
                  }}
                  className="tabular-nums mt-1 w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2.5 py-1.5 text-[13px] text-[var(--text-primary)]"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block text-[13px] text-[var(--text-secondary)]">
                {t.rfLabel}
                <select
                  value={riskFreeRatePct}
                  onChange={(e) => setRiskFreeRatePct(Number(e.target.value))}
                  className="mt-1 w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2.5 py-1.5 text-[13px] text-[var(--text-primary)]"
                >
                  <option value={0}>{t.rfZero}</option>
                  <option value={2}>2.0%</option>
                  <option value={4}>4.0%</option>
                </select>
              </label>

              <label className="block text-[13px] text-[var(--text-secondary)]">
                <span className="flex items-center justify-between">
                  <span className="truncate">{t.txCostLabel}</span>
                  <span className="tabular-nums font-medium text-[var(--text-primary)]">{txCostBps} bps</span>
                </span>
                <input
                  aria-label={a11y.txCostSlider}
                  type="range"
                  min={0}
                  max={50}
                  step={1}
                  value={txCostBps}
                  onChange={(e) => setTxCostBps(Number(e.target.value))}
                  className="atlas-slider mt-3 w-full"
                />
              </label>
            </div>

            <label className="flex cursor-pointer items-center gap-2.5 pt-1 text-[13px] text-[var(--text-primary)] sm:col-span-2 lg:col-span-1">
              <input
                type="checkbox"
                checked={useShrinkage}
                onChange={(e) => setUseShrinkage(e.target.checked)}
                className="atlas-checkbox"
              />
              <span>{t.shrinkLabel}</span>
            </label>
          </div>
        </div>
      </section>

      {rawWeightSum <= 0 && (
        <div
          role="alert"
          className="atlas-card flex flex-wrap items-center justify-between gap-3 border-[var(--warning)]/45 p-5 text-sm text-[var(--warning)]"
        >
          <span>{tx.zeroWeightWarning}</span>
          <div className="flex flex-wrap items-center gap-2">
            {holdings.length > 0 && (
              <button
                type="button"
                onClick={applyEqualWeight}
                className="rounded-md border border-[var(--warning)]/60 px-3 py-1.5 text-[13px] font-medium text-[var(--warning)] transition-colors duration-150 hover:bg-[var(--warning)]/10"
              >
                {tx.applyEqualWeight}
              </button>
            )}
            <button
              type="button"
              onClick={() => onChangeHoldings(DEFAULT_60_40)}
              className="rounded-md border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 py-1.5 text-[13px] font-medium text-[var(--text-primary)] transition-colors duration-150 hover:border-[var(--accent)] hover:text-[var(--accent)]"
            >
              {tx.resetDefaultPortfolioBtn}
            </button>
          </div>
        </div>
      )}

      {analysis && (
        <>
          {/* Quick In-Page Section Anchor Bar */}
          <nav
            aria-label={t.builderTitle}
            className="atlas-no-print flex items-center gap-1.5 overflow-x-auto pb-1"
          >
            {[
              { href: "#portfolio-kpi", label: tx.anchorKpi },
              { href: "#portfolio-curves", label: tx.anchorCurves },
              { href: "#portfolio-attribution", label: tx.anchorAttribution },
              { href: "#portfolio-risk", label: tx.anchorRisk },
              { href: "#portfolio-factors", label: tx.anchorFactors },
              { href: "#portfolio-stress", label: tx.anchorStress },
              { href: "#portfolio-forecast", label: tx.anchorForecast },
              { href: "#portfolio-calendar", label: tx.anchorCalendar },
            ].map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="shrink-0 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1 text-[12px] font-medium text-[var(--text-secondary)] transition-colors duration-150 hover:border-[var(--accent)] hover:text-[var(--accent)]"
              >
                {item.label}
              </a>
            ))}
          </nav>

          <PortfolioKpiGrid
            analysis={analysis}
            benchmark={benchmark}
            locale={locale}
            scaleMode={scaleMode}
            snapshot={pinnedSnapshot}
          />

          {/* Cumulative Equity + Drawdown */}
          <section id="portfolio-curves" className="scroll-mt-24 grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="atlas-card p-5">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-base font-semibold text-[var(--text-primary)]">
                  {scaleMode === "dollar"
                    ? locale === "zh-TW"
                      ? "累積資產淨值走勢（美元 $）"
                      : locale === "zh-CN"
                        ? "累计资产净值走势（美元 $）"
                        : "Cumulative Portfolio Value (USD $)"
                    : t.equityTitle}
                </h3>
                <div className="atlas-no-print flex flex-wrap items-center gap-1.5">
                  {canRunWalkForward && (
                    <button
                      type="button"
                      aria-pressed={showWalkForwardErc}
                      onClick={() => {
                        const next = !showWalkForwardErc;
                        if (next && scaleMode === "dollar" && monthlyDca > 0) {
                          setScaleMode("index");
                        }
                        setShowWalkForwardErc(next);
                      }}
                      className={`rounded-md border px-2 py-0.5 text-[12px] font-medium transition-colors duration-150 ${
                        showWalkForwardErc
                          ? "border-[var(--positive)]/60 bg-[var(--positive)]/15 text-[var(--positive)]"
                          : "border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      {locale === "zh-TW"
                        ? "OOS 動態 ERC"
                        : locale === "zh-CN"
                          ? "OOS 动态 ERC"
                          : "OOS Dynamic ERC"}
                    </button>
                  )}
                  <div className="inline-flex rounded-md border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-0.5 text-[12px]">
                    <button
                      type="button"
                      aria-pressed={scaleMode === "index"}
                      onClick={() => setScaleMode("index")}
                      className={`rounded px-2 py-0.5 transition-colors duration-150 ${
                        scaleMode === "index"
                          ? "atlas-tab-active"
                          : "border border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      {tx.scaleModeIndex}
                    </button>
                    <button
                      type="button"
                      aria-pressed={scaleMode === "dollar"}
                      onClick={() => setScaleMode("dollar")}
                      className={`rounded px-2 py-0.5 transition-colors duration-150 ${
                        scaleMode === "dollar"
                          ? "atlas-tab-active"
                          : "border border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      {tx.scaleModeDollar}
                    </button>
                  </div>
                  <div className="inline-flex rounded-md border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-0.5 text-[12px]">
                    <button
                      type="button"
                      aria-pressed={axisScale === "linear"}
                      onClick={() => setAxisScale("linear")}
                      className={`rounded px-2 py-0.5 transition-colors duration-150 ${
                        axisScale === "linear"
                          ? "atlas-tab-active"
                          : "border border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      {tx.axisScaleLinear}
                    </button>
                    <button
                      type="button"
                      aria-pressed={axisScale === "log"}
                      onClick={() => setAxisScale("log")}
                      className={`rounded px-2 py-0.5 transition-colors duration-150 ${
                        axisScale === "log"
                          ? "atlas-tab-active"
                          : "border border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      {tx.axisScaleLog}
                    </button>
                  </div>
                </div>
              </div>
              {showWalkForwardErc && walkForwardErc && (
                <div className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md bg-[var(--positive)]/10 px-2.5 py-1 text-[12px] text-[var(--positive)]">
                  <span className="font-medium">
                    {locale === "zh-TW"
                      ? "樣本外滾動 ERC (252D LW)"
                      : locale === "zh-CN"
                        ? "样本外滚动 ERC (252D LW)"
                        : "Out-of-Sample Rolling ERC (252D LW)"}
                  </span>
                  <span className="tabular-nums">CAGR {safeZero(walkForwardErc.cagrPct, 2).toFixed(2)}%</span>
                  <span className="tabular-nums">Sharpe {safeZero(walkForwardErc.sharpe, 2).toFixed(2)}</span>
                  <span className="tabular-nums">MaxDD {safeZero(walkForwardErc.maxDrawdownPct, 2).toFixed(2)}%</span>
                </div>
              )}
              <EChartBox
                option={equityOption}
                height={305}
                theme={theme}
                exportName="beta-atlas-equity-curve"
                exportLabel={tx.exportPngLabel}
              />
            </div>
            <div className="atlas-card p-5">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-base font-semibold text-[var(--text-primary)]">{t.ddTitle}</h3>
                {highlightPeriod && (
                  <button
                    type="button"
                    onClick={() => setSelectedStressId(null)}
                    className="atlas-no-print inline-flex items-center gap-1 rounded-full border border-[var(--negative)]/40 bg-[var(--negative)]/10 px-2.5 py-0.5 text-[12px] text-[var(--negative)] transition-colors duration-150 hover:border-[var(--negative)]"
                  >
                    <span>{highlightPeriod.label}</span>
                    <X className="h-3 w-3" />
                  </button>
                )}
              </div>
              <EChartBox
                option={drawdownOption}
                height={305}
                theme={theme}
                exportName="beta-atlas-drawdown"
                exportLabel={tx.exportPngLabel}
              />
            </div>
          </section>

          <PortfolioAttributionSection
            analysis={analysis}
            locale={locale}
            theme={theme}
            canWhatIfExclude={positiveHoldingsCount >= 2}
            onWhatIfExclude={handleWhatIfExclude}
          />

          <PortfolioChartsExtra analysis={analysis} locale={locale} theme={theme} />

          <PortfolioFactorsAndTailSection analysis={analysis} locale={locale} theme={theme} />

          {/* 5-Mode Rebalance Comparison + Interactive Stress Tests */}
          <section id="portfolio-stress" className="scroll-mt-24 grid grid-cols-1 gap-6 lg:grid-cols-12">
            <RebalanceComparisonCard
              rows={rebalanceComparison}
              activeMode={rebalanceMode}
              locale={locale}
              onSelectMode={(mode) => setRebalanceMode(mode)}
            />

            <StressTestsCard
              analysis={analysis}
              benchmark={benchmark}
              locale={locale}
              selectedStressId={selectedStressId}
              onToggleStress={(id) =>
                setSelectedStressId((prev) => (prev === id ? null : id))
              }
            />
          </section>

          {/* CNN Regime Attribution + Rolling Win Rates + Efficient Frontier */}
          <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <RegimeAndRollingColumn analysis={analysis} locale={locale} />

            <div className="atlas-card p-5 lg:col-span-6">
              <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="text-base font-semibold text-[var(--text-primary)]">{t.frontierTitle}</h3>
                  <p className="text-[13px] text-[var(--text-secondary)]">
                    {t.frontierSubPrefix}{" "}
                    <span className="tabular-nums">
                      ({analysis.commonStartDate} – {analysis.endDate})
                    </span>
                  </p>
                </div>
                {analysis.frontier && (
                  <div className="atlas-no-print flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        applyFrontierPoint(
                          analysis.frontier!.maxSharpePoint.weights,
                          t.applyMaxSharpe
                        )
                      }
                      className="rounded-md border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-2.5 py-1 text-[12px] font-medium text-[var(--text-primary)] transition-colors duration-150 hover:border-[var(--positive)] hover:text-[var(--positive)]"
                    >
                      {tx.applyMaxSharpeShort}{" "}
                      <span className="tabular-nums">
                        ({safeZero(analysis.frontier.maxSharpePoint.sharpe, 2).toFixed(2)})
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        applyFrontierPoint(
                          analysis.frontier!.minVolPoint.weights,
                          tx.applyMinVol
                        )
                      }
                      className="rounded-md border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-2.5 py-1 text-[12px] font-medium text-[var(--text-primary)] transition-colors duration-150 hover:border-[var(--accent)] hover:text-[var(--accent)]"
                    >
                      {tx.applyMinVolShort}{" "}
                      <span className="tabular-nums">
                        ({safeZero(analysis.frontier.minVolPoint.volPct, 1).toFixed(1)}%)
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        applyFrontierPoint(
                          analysis.frontier!.riskParityPoint.weights,
                          tx.applyRiskParity
                        )
                      }
                      className="rounded-md border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-2.5 py-1 text-[12px] font-medium text-[var(--text-primary)] transition-colors duration-150 hover:border-[var(--accent)] hover:text-[var(--accent)]"
                    >
                      {tx.applyRiskParity}
                    </button>
                  </div>
                )}
              </div>

              {analysis.frontier ? (
                <>
                  <EChartBox
                    option={frontierOption}
                    height={390}
                    theme={theme}
                    exportName="beta-atlas-efficient-frontier"
                    exportLabel={tx.exportPngLabel}
                  />
                  <p className="mt-2 text-[12px] text-[var(--text-muted)]">
                    {tx.frontierMethodNote}
                  </p>
                </>
              ) : (
                <div className="flex h-[320px] items-center justify-center text-[13px] text-[var(--text-secondary)]">
                  {t.frontierNeedRange}
                </div>
              )}
            </div>
          </section>

          <PortfolioShockAndForecastSection
            analysis={analysis}
            pricesData={pricesData}
            locale={locale}
            theme={theme}
          />

          <MonthlyHeatmapSection analysis={analysis} locale={locale} theme={theme} />
        </>
      )}
    </div>
  );
}
