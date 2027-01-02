"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  AlertTriangle,
  Compass,
  Database,
  Layers,
  MessageSquarePlus,
  Moon,
  RefreshCw,
  Search,
  Sun,
} from "lucide-react";
import BrandLogo from "@/components/BrandLogo";
import CommandPalette, { type CommandTabId } from "@/components/CommandPalette";
import DataCoveragePopover from "@/components/DataCoveragePopover";
import FeedbackModal, { type FeedbackCategory } from "@/components/FeedbackModal";
import PortfolioLabTab from "@/components/PortfolioLabTab";
import SectorRotationTab from "@/components/SectorRotationTab";
import SentimentTab from "@/components/SentimentTab";
import { loadCoreData, loadUniversePrices, type CoreDashboardData } from "@/lib/dataLoader";
import {
  A11Y_LABELS,
  DEFAULT_LOCALE,
  DOCUMENT_TITLE,
  LOCALE_OPTIONS,
  TEXT,
  translateRating,
  type Locale,
} from "@/lib/i18n";
import {
  parsePortfolioStateFromSearch,
  type ParsedPortfolioUrlState,
} from "@/lib/portfolioUrl";
import type { PortfolioHolding } from "@/lib/riskEngine";
import { THEME_STORAGE_KEY, type ThemeMode } from "@/lib/theme";
import type { UniversePricesPayload } from "@/lib/types";

type ActiveTab = CommandTabId;

export interface PresetSignal {
  id: string;
  nonce: number;
}

const DEFAULT_HOLDINGS: PortfolioHolding[] = [
  { ticker: "SPY", weight: 60 },
  { ticker: "IEF", weight: 40 },
];

const LOCALE_STORAGE_KEY = "beta_atlas_locale";

const SHORT_LOCALE_LABEL: Record<Locale, string> = {
  "zh-TW": "繁",
  "zh-CN": "简",
  en: "EN",
};

function isValidLocale(val: string | null): val is Locale {
  return val === "zh-TW" || val === "zh-CN" || val === "en";
}

function isValidTheme(val: string | null): val is ThemeMode {
  return val === "dark" || val === "light";
}

function runWithViewTransition(update: () => void) {
  if (typeof document === "undefined" || typeof window === "undefined") {
    update();
    return;
  }
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const doc = document as Document & {
    startViewTransition?: (cb: () => void) => void;
  };
  if (reduced || typeof doc.startViewTransition !== "function") {
    update();
    return;
  }
  doc.startViewTransition(() => {
    update();
  });
}

function scrollTopRespectMotion() {
  if (typeof window === "undefined") return;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  window.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" });
}

export default function HomePage() {
  const [locale, setLocale] = useState<Locale>(DEFAULT_LOCALE);
  const [theme, setTheme] = useState<ThemeMode>("dark");
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [coverageOpen, setCoverageOpen] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [feedbackCat, setFeedbackCat] = useState<FeedbackCategory>("ticker");
  const [feedbackTitle, setFeedbackTitle] = useState("");
  const [activeTab, setActiveTab] = useState<ActiveTab>("sentiment");
  const [core, setCore] = useState<CoreDashboardData | null>(null);
  const [coreError, setCoreError] = useState<string | null>(null);
  const [pricesData, setPricesData] = useState<UniversePricesPayload | null>(null);
  const [pricesLoading, setPricesLoading] = useState(false);
  const [pricesError, setPricesError] = useState<string | null>(null);
  const [holdings, setHoldings] = useState<PortfolioHolding[]>(DEFAULT_HOLDINGS);
  const [pendingTicker, setPendingTicker] = useState<string | null>(null);
  const [presetSignal, setPresetSignal] = useState<PresetSignal | null>(null);
  const [batchTickersSignal, setBatchTickersSignal] = useState<{
    id: number;
    tickers: string[];
  } | null>(null);
  const [rawInitialSearch, setRawInitialSearch] = useState<string | null>(null);
  const [initialUrlState, setInitialUrlState] = useState<ParsedPortfolioUrlState | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const urlStateHydratedRef = useRef(false);

  const fetchCore = useCallback((forceReload = false) => {
    setCoreError(null);
    loadCoreData({ forceReload })
      .then(setCore)
      .catch((err: unknown) =>
        setCoreError(err instanceof Error ? err.message : TEXT[DEFAULT_LOCALE].nav.loadFailFallback)
      );
  }, []);

  const fetchPrices = useCallback(
    (forceReload = false) => {
      setPricesError(null);
      setPricesLoading(true);
      loadUniversePrices({
        forceReload,
        version: core?.meta.generated_at_utc,
      })
        .then((payload) => {
          setPricesData(payload);
          setPricesLoading(false);
        })
        .catch((err: unknown) => {
          setPricesLoading(false);
          setPricesError(
            err instanceof Error ? err.message : TEXT[DEFAULT_LOCALE].nav.priceMatrixFailFallback
          );
        });
    },
    [core?.meta.generated_at_utc]
  );

  const handleEnsurePrices = useCallback(() => {
    if (pricesData || pricesLoading || pricesError) return;
    fetchPrices(false);
  }, [pricesData, pricesLoading, pricesError, fetchPrices]);

  const handleRetryPrices = useCallback(() => {
    fetchPrices(true);
  }, [fetchPrices]);

  useEffect(() => {
    const search = window.location.search;
    const params = new URLSearchParams(search);
    const queryLang = params.get("lang");
    const savedLocale = window.localStorage.getItem(LOCALE_STORAGE_KEY);
    if (isValidLocale(queryLang)) {
      setLocale(queryLang);
    } else if (isValidLocale(savedLocale)) {
      setLocale(savedLocale);
    }

    const savedTheme = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (isValidTheme(savedTheme)) {
      setTheme(savedTheme);
    } else if (document.documentElement.classList.contains("light")) {
      setTheme("light");
    }

    const parsedPreview = parsePortfolioStateFromSearch(search);
    if (
      params.has("assets") ||
      parsedPreview.rebalanceMode ||
      parsedPreview.benchmark ||
      parsedPreview.windowYears !== undefined ||
      parsedPreview.initialCapital !== undefined ||
      parsedPreview.monthlyDca !== undefined
    ) {
      setRawInitialSearch(search);
      setActiveTab("portfolio");
      if (parsedPreview.holdings.length > 0) {
        setHoldings(parsedPreview.holdings);
      }
    }

    setHydrated(true);
    fetchCore(false);
  }, [fetchCore]);

  useEffect(() => {
    if (!rawInitialSearch || !pricesData || urlStateHydratedRef.current) return;
    urlStateHydratedRef.current = true;
    const validated = parsePortfolioStateFromSearch(rawInitialSearch, pricesData.assets);
    if (validated.holdings.length > 0) {
      setHoldings(validated.holdings);
    } else if (validated.invalidTickers.length > 0) {
      setHoldings(DEFAULT_HOLDINGS);
    }
    setInitialUrlState(validated);
  }, [rawInitialSearch, pricesData]);

  useEffect(() => {
    if (!hydrated) return;
    const root = document.documentElement;
    root.classList.remove("dark", "light");
    root.classList.add(theme);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage failures in restricted contexts
    }
  }, [theme, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    const htmlLang = locale === "zh-TW" ? "zh-Hant" : locale === "zh-CN" ? "zh-Hans" : "en";
    document.documentElement.lang = htmlLang;
    document.title = DOCUMENT_TITLE[locale];
    try {
      window.localStorage.setItem(LOCALE_STORAGE_KEY, locale);
      const url = new URL(window.location.href);
      if (url.searchParams.has("lang")) {
        if (locale === DEFAULT_LOCALE) {
          url.searchParams.delete("lang");
        } else {
          url.searchParams.set("lang", locale);
        }
        window.history.replaceState(null, "", url.toString());
      }
    } catch {
      // Ignore storage or history failures in restricted contexts
    }
  }, [locale, hydrated]);

  useEffect(() => {
    if (activeTab !== "portfolio" || pricesData || pricesLoading || pricesError) return;
    fetchPrices(false);
  }, [activeTab, pricesData, pricesLoading, pricesError, fetchPrices]);

  const clearPortfolioQuery = useCallback(() => {
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    const portfolioKeys = ["assets", "rebal", "bench", "win", "rf", "tx", "shrink", "cap", "dca"];
    let dirty = false;
    for (const k of portfolioKeys) {
      if (url.searchParams.has(k)) {
        url.searchParams.delete(k);
        dirty = true;
      }
    }
    if (dirty) {
      window.history.replaceState(null, "", url.toString());
    }
  }, []);

  const handleHoldingsChange = useCallback((next: PortfolioHolding[]) => {
    setHoldings(next);
  }, []);

  const handleToggleTheme = useCallback((nextTheme: ThemeMode) => {
    runWithViewTransition(() => setTheme(nextTheme));
  }, []);

  const handleSelectTab = useCallback(
    (nextTab: ActiveTab) => {
      if (nextTab !== "portfolio") {
        clearPortfolioQuery();
      }
      runWithViewTransition(() => setActiveTab(nextTab));
      scrollTopRespectMotion();
    },
    [clearPortfolioQuery]
  );

  const handleAddToPortfolio = useCallback((ticker: string) => {
    setPendingTicker(ticker.trim().toUpperCase());
    runWithViewTransition(() => setActiveTab("portfolio"));
    scrollTopRespectMotion();
  }, []);

  const handleAddTickersBatch = useCallback((tickers: string[]) => {
    const clean = Array.from(
      new Set(tickers.map((tk) => tk.trim().toUpperCase()).filter(Boolean))
    );
    if (clean.length === 0) return;
    setBatchTickersSignal({ id: Date.now(), tickers: clean });
    runWithViewTransition(() => setActiveTab("portfolio"));
    scrollTopRespectMotion();
  }, []);

  const handleConsumeAddTicker = useCallback(() => {
    setPendingTicker(null);
  }, []);

  const handleConsumeBatchSignal = useCallback(() => {
    setBatchTickersSignal(null);
  }, []);

  const handleConsumeUrlState = useCallback(() => {
    setInitialUrlState(null);
  }, []);

  const handleSelectPreset = useCallback((presetId: string) => {
    setPresetSignal({ id: presetId, nonce: Date.now() });
    runWithViewTransition(() => setActiveTab("portfolio"));
    scrollTopRespectMotion();
  }, []);

  const handleConsumePresetSignal = useCallback(() => {
    setPresetSignal(null);
  }, []);

  const openFeedback = useCallback((cat: FeedbackCategory = "ticker", prefill = "") => {
    setFeedbackCat(cat);
    setFeedbackTitle(prefill);
    setFeedbackOpen(true);
  }, []);

  // Linear-style global shortcuts (only when no modal/input is focused)
  useEffect(() => {
    const onGlobalShortcut = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (paletteOpen || coverageOpen || feedbackOpen) return;
      const target = e.target as HTMLElement | null;
      if (target) {
        const tag = target.tagName;
        if (
          tag === "INPUT" ||
          tag === "TEXTAREA" ||
          tag === "SELECT" ||
          target.isContentEditable ||
          target.closest('[role="dialog"]')
        ) {
          return;
        }
      }
      const key = e.key.toLowerCase();
      if (key === "1") {
        e.preventDefault();
        handleSelectTab("sentiment");
      } else if (key === "2") {
        e.preventDefault();
        handleSelectTab("sectors");
      } else if (key === "3") {
        e.preventDefault();
        handleSelectTab("portfolio");
      } else if (key === "t") {
        e.preventDefault();
        handleToggleTheme(theme === "dark" ? "light" : "dark");
      } else if (key === "d" && core) {
        e.preventDefault();
        setCoverageOpen(true);
      } else if (key === "f") {
        e.preventDefault();
        openFeedback("ticker", "");
      }
    };
    window.addEventListener("keydown", onGlobalShortcut);
    return () => window.removeEventListener("keydown", onGlobalShortcut);
  }, [paletteOpen, coverageOpen, feedbackOpen, handleSelectTab, handleToggleTheme, theme, core, openFeedback]);

  const universeItems = useMemo(() => {
    if (pricesData?.assets && pricesData.assets.length > 0) {
      return pricesData.assets.map((a) => ({
        ticker: a.ticker,
        name: a.name,
        category: a.category,
      }));
    }
    return (core?.scannerAndCorr.scanner ?? []).map((row) => ({
      ticker: row.ticker,
      name: row.name,
      category: row.category,
    }));
  }, [core, pricesData]);

  const t = TEXT[locale].nav;
  const a11y = A11Y_LABELS[locale];
  const fgScore = core?.sentiment.current.score;
  const fgRating = core?.sentiment.current.rating;
  const cov = core?.meta.data_coverage;
  const priceStartYear = (cov?.price_start_date ?? core?.meta.history_start ?? "2006").slice(0, 4);
  const priceEndYear = (cov?.price_end_date ?? core?.meta.latest_trading_day ?? "2026").slice(0, 4);
  const universeCount = core?.meta.universe_count ?? universeItems.length;
  const compactDataSpan = `${priceStartYear}–${priceEndYear} · ${universeCount}`;
  const fullDataSpan = cov
    ? `${cov.price_start_date} – ${cov.price_end_date} (${cov.price_trading_days.toLocaleString()} ${t.dataSpanDaysUnit})`
    : core
      ? `${core.meta.history_start} – ${core.meta.latest_trading_day}`
      : "";
  const sentimentDates = useMemo(() => {
    const h = core?.sentiment.history ?? [];
    if (h.length === 0) return undefined;
    return { start: h[0].date, end: h[h.length - 1].date, count: h.length };
  }, [core?.sentiment.history]);
  const rrgDates = useMemo(() => {
    const firstTrail = core?.sectors.sectors[0]?.trail ?? [];
    if (firstTrail.length === 0) return undefined;
    return {
      start: firstTrail[0].date,
      end: firstTrail[firstTrail.length - 1].date,
      weeks: firstTrail.length,
    };
  }, [core?.sectors.sectors]);
  const isFallback =
    core?.meta.cnn_status !== "ok" || core?.meta.yf_status !== "ok";
  const showHealthBanner = Boolean(
    core && (core.meta.staleness_days > 3 || core.meta.failed_tickers.length > 0 || isFallback)
  );

  const tabItems: { id: ActiveTab; label: string; icon: typeof Activity }[] = [
    { id: "sentiment", label: t.sentiment, icon: Activity },
    { id: "sectors", label: t.sectors, icon: Compass },
    { id: "portfolio", label: t.portfolio, icon: Layers },
  ];

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] transition-colors duration-150">
      {/* Sticky Top Bar: desktop single row; mobile 390px compact 2 rows (<= 112px) */}
      <header className="sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--header-bg)] backdrop-blur-md">
        <div className="mx-auto max-w-7xl px-2.5 py-2 sm:px-6 lg:flex lg:items-center lg:justify-between lg:gap-4 lg:py-2.5">
          {/* Row 1 (mobile): Brand + date on left, actions on right */}
          <div className="flex items-center justify-between gap-1.5 sm:gap-2 lg:shrink-0">
            <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={() => handleSelectTab("sentiment")}
                className="flex min-w-0 items-center gap-1.5 rounded-md text-left transition-colors duration-150 hover:opacity-90 sm:gap-2"
              >
                <BrandLogo className="h-6 w-6 shrink-0 sm:h-7 sm:w-7" />
                <h1 className="shrink-0 whitespace-nowrap text-[15px] font-semibold tracking-tight text-[var(--text-primary)]">
                  BetaAtlas
                </h1>
              </button>
              {core && (
                <button
                  type="button"
                  onClick={() => setCoverageOpen(true)}
                  aria-label={a11y.coverageBtn}
                  className="tabular-nums shrink-0 whitespace-nowrap rounded px-1 py-0.5 text-[13px] text-[var(--text-secondary)] transition-colors duration-150 hover:text-[var(--text-primary)] lg:hidden"
                >
                  {core.meta.latest_trading_day}
                </button>
              )}
            </div>

            {/* Mobile compact actions */}
            <div className="flex shrink-0 items-center gap-1 lg:hidden">
              <button
                type="button"
                onClick={() => openFeedback("ticker", "")}
                aria-label={a11y.feedbackBtn}
                className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] transition-colors duration-150 hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
              >
                <MessageSquarePlus className="h-3.5 w-3.5" strokeWidth={1.7} />
              </button>

              <button
                type="button"
                onClick={() => setPaletteOpen(true)}
                aria-label={a11y.commandPalette}
                className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] transition-colors duration-150 hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
              >
                <Search className="h-3.5 w-3.5" strokeWidth={1.7} />
              </button>

              <div
                role="group"
                aria-label={a11y.languageSwitcher}
                className="inline-flex items-center rounded-md border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-0.5 text-[13px]"
              >
                {LOCALE_OPTIONS.map((opt) => (
                  <button
                    key={opt.code}
                    type="button"
                    aria-pressed={locale === opt.code}
                    onClick={() => setLocale(opt.code)}
                    aria-label={opt.label}
                    className={`rounded px-1 py-0.5 leading-tight transition-colors duration-150 sm:px-1.5 ${
                      locale === opt.code
                        ? "atlas-tab-active"
                        : "border border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    {SHORT_LOCALE_LABEL[opt.code]}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => handleToggleTheme(theme === "dark" ? "light" : "dark")}
                aria-label={theme === "dark" ? a11y.themeToLight : a11y.themeToDark}
                className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] transition-colors duration-150 hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
              >
                {theme === "dark" ? (
                  <Sun className="h-3.5 w-3.5" strokeWidth={1.7} />
                ) : (
                  <Moon className="h-3.5 w-3.5" strokeWidth={1.7} />
                )}
              </button>
            </div>
          </div>

          {/* Row 2 (mobile) / Center (desktop): Primary tabs */}
          <nav
            aria-label={a11y.primaryNav}
            className="mt-2 grid grid-cols-3 gap-0.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-0.5 text-[13px] lg:mt-0 lg:flex lg:shrink-0 lg:items-center lg:gap-1"
          >
            {tabItems.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => handleSelectTab(tab.id)}
                  aria-current={active ? "page" : undefined}
                  className={`inline-flex min-w-0 items-center justify-center gap-1.5 rounded-md px-1.5 py-1.5 font-medium transition-colors duration-150 lg:shrink-0 lg:px-3 ${
                    active
                      ? "atlas-tab-active"
                      : "border border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <Icon className="hidden h-3.5 w-3.5 shrink-0 lg:inline" strokeWidth={1.6} />
                  <span className="truncate lg:whitespace-nowrap">{tab.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Desktop right status & controls */}
          <div className="hidden shrink-0 items-center gap-2 text-[13px] text-[var(--text-secondary)] lg:flex">
            {core && (
              <>
                <button
                  type="button"
                  onClick={() => setCoverageOpen(true)}
                  aria-label={a11y.coverageBtn}
                  title={fullDataSpan}
                  className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-md border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2.5 text-[13px] text-[var(--text-secondary)] transition-colors duration-150 hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
                >
                  <Database className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" strokeWidth={1.7} />
                  <span className="tabular-nums font-medium text-[var(--text-primary)]">
                    {compactDataSpan}
                  </span>
                </button>
                {fgScore !== undefined && fgRating && (
                  <span className="hidden whitespace-nowrap xl:inline">
                    {t.fgShort}{" "}
                    <span className="tabular-nums font-medium text-[var(--text-primary)]">
                      {fgScore.toFixed(1)}
                    </span>{" "}
                    <span className="text-[var(--text-muted)]">
                      · {translateRating(fgRating, locale)}
                    </span>
                  </span>
                )}
              </>
            )}

            <button
              type="button"
              onClick={() => openFeedback("ticker", "")}
              aria-label={a11y.feedbackBtn}
              title={t.feedbackBtn}
              className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-md border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2.5 text-[13px] text-[var(--text-secondary)] transition-colors duration-150 hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
            >
              <MessageSquarePlus className="h-3.5 w-3.5" strokeWidth={1.7} />
              <span className="hidden 2xl:inline">{t.feedbackBtn}</span>
            </button>

            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              aria-label={a11y.commandPalette}
              className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-md border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2.5 text-[13px] text-[var(--text-secondary)] transition-colors duration-150 hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
            >
              <Search className="h-3.5 w-3.5" strokeWidth={1.7} />
              <span className="tabular-nums">⌘K</span>
            </button>

            <div
              role="group"
              aria-label={a11y.languageSwitcher}
              className="inline-flex items-center gap-0.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-0.5 text-[13px]"
            >
              {LOCALE_OPTIONS.map((opt) => (
                <button
                  key={opt.code}
                  type="button"
                  aria-pressed={locale === opt.code}
                  onClick={() => setLocale(opt.code)}
                  className={`whitespace-nowrap rounded-md px-2 py-1 transition-colors duration-150 ${
                    locale === opt.code
                      ? "atlas-tab-active"
                      : "border border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => handleToggleTheme(theme === "dark" ? "light" : "dark")}
              aria-label={theme === "dark" ? a11y.themeToLight : a11y.themeToDark}
              title={theme === "dark" ? a11y.themeToLight : a11y.themeToDark}
              className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] transition-colors duration-150 hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
            >
              {theme === "dark" ? (
                <Sun className="h-4 w-4" strokeWidth={1.6} />
              ) : (
                <Moon className="h-4 w-4" strokeWidth={1.6} />
              )}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {showHealthBanner && core && (
          <div
            role="status"
            aria-live="polite"
            className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-[var(--warning)]/35 bg-[var(--bg-surface)] px-3.5 py-2 text-[13px] text-[var(--warning)]"
          >
            <AlertTriangle className="h-4 w-4 shrink-0" strokeWidth={1.6} />
            {isFallback && <span className="font-medium">{t.fallback}</span>}
            {core.meta.staleness_days > 3 && (
              <span className="tabular-nums">
                {t.stalePrefix}
                {core.meta.staleness_days}
                {t.staleSuffix}
              </span>
            )}
            {core.meta.failed_tickers.length > 0 && (
              <span className="tabular-nums">
                {t.failedPrefix}
                {core.meta.failed_tickers.join(", ")}
              </span>
            )}
          </div>
        )}

        {coreError && (
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--negative)]/40 bg-[var(--bg-surface)] p-4 text-[14px] text-[var(--negative)]">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0" strokeWidth={1.6} />
              <span>
                {t.loadFail}
                {coreError}
              </span>
            </div>
            <button
              type="button"
              onClick={() => fetchCore(true)}
              aria-label={a11y.retryLoad}
              className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-3 py-1.5 text-[13px] font-medium text-[var(--text-primary)] transition-colors duration-150 hover:border-[var(--accent)]"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              {t.retryBtn}
            </button>
          </div>
        )}

        {!core && !coreError && (
          <div className="atlas-card p-12 text-center text-[14px] text-[var(--text-secondary)]">
            {t.loading}
          </div>
        )}

        {core && activeTab === "sentiment" && (
          <div key="tab-sentiment" className="atlas-view-enter">
            <SentimentTab
              sentiment={core.sentiment}
              scannerData={core.scannerAndCorr}
              meta={core.meta}
              locale={locale}
              theme={theme}
              pricesData={pricesData}
              pricesLoading={pricesLoading}
              pricesError={pricesError}
              onEnsurePrices={handleEnsurePrices}
              onRetryPrices={handleRetryPrices}
              onAddToPortfolio={handleAddToPortfolio}
              onAddTickersBatch={handleAddTickersBatch}
              onRequestFeedback={openFeedback}
            />
          </div>
        )}

        {core && activeTab === "sectors" && (
          <div key="tab-sectors" className="atlas-view-enter">
            <SectorRotationTab
              sectorsData={core.sectors}
              scannerAndCorr={core.scannerAndCorr}
              meta={core.meta}
              locale={locale}
              theme={theme}
              onAddToPortfolio={handleAddToPortfolio}
              onAddTickersBatch={handleAddTickersBatch}
            />
          </div>
        )}

        {core && activeTab === "portfolio" && (
          <div key="tab-portfolio" className="atlas-view-enter">
            <PortfolioLabTab
              pricesData={pricesData}
              pricesError={pricesError}
              sentimentHistory={core.sentiment.history}
              holdings={holdings}
              onChangeHoldings={handleHoldingsChange}
              locale={locale}
              theme={theme}
              initialAddTicker={pendingTicker}
              onConsumeAddTicker={handleConsumeAddTicker}
              presetSignal={presetSignal}
              onConsumePresetSignal={handleConsumePresetSignal}
              initialUrlState={initialUrlState}
              onConsumeUrlState={handleConsumeUrlState}
              onRetryPrices={handleRetryPrices}
              batchTickersSignal={batchTickersSignal}
              onConsumeBatchSignal={handleConsumeBatchSignal}
              onRequestTickerFeedback={(q) => openFeedback("ticker", q)}
            />
          </div>
        )}
      </main>

      <footer className="mx-auto mt-10 max-w-7xl border-t border-[var(--border-subtle)] px-4 py-6 text-[13px] text-[var(--text-secondary)] sm:px-6">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1">
            <p className="text-[var(--text-primary)]">{t.footerLeft}</p>
            <p className="text-[var(--text-muted)]">{t.footerMethod}</p>
            {core && fullDataSpan && (
              <p className="tabular-nums text-[var(--text-muted)]">
                {t.dataSpanPrefix} {fullDataSpan} · {t.asOf} {core.meta.latest_trading_day}
              </p>
            )}
          </div>
          <div className="flex flex-col items-start gap-2 lg:items-end">
            <div className="atlas-no-print flex flex-wrap items-center gap-3">
              {core && (
                <button
                  type="button"
                  onClick={() => setCoverageOpen(true)}
                  className="inline-flex items-center gap-1 text-[var(--text-secondary)] underline-offset-4 transition-colors duration-150 hover:text-[var(--accent)] hover:underline"
                >
                  <Database className="h-3.5 w-3.5" strokeWidth={1.7} />
                  <span>{t.coverageBtn}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => openFeedback("ticker", "")}
                className="inline-flex items-center gap-1 text-[var(--text-secondary)] underline-offset-4 transition-colors duration-150 hover:text-[var(--accent)] hover:underline"
              >
                <MessageSquarePlus className="h-3.5 w-3.5" strokeWidth={1.7} />
                <span>{t.feedbackBtn}</span>
              </button>
            </div>
            <p className="shrink-0 text-[var(--text-muted)]">{t.footerRight}</p>
          </div>
        </div>
      </footer>

      <CommandPalette
        open={paletteOpen}
        onOpenChange={setPaletteOpen}
        locale={locale}
        theme={theme}
        activeTab={activeTab}
        universe={universeItems}
        onSelectTab={handleSelectTab}
        onToggleTheme={handleToggleTheme}
        onSelectLocale={setLocale}
        onSelectPreset={handleSelectPreset}
        onAddToPortfolio={handleAddToPortfolio}
        onOpenFeedback={openFeedback}
        onOpenCoverage={core ? () => setCoverageOpen(true) : undefined}
      />

      {core && (
        <DataCoveragePopover
          open={coverageOpen}
          onClose={() => setCoverageOpen(false)}
          locale={locale}
          meta={core.meta}
          sentimentDates={sentimentDates}
          rrgDates={rrgDates}
          assetsCount={universeCount}
          onOpenFeedbackWithTicker={() => openFeedback("ticker", "")}
        />
      )}

      <FeedbackModal
        open={feedbackOpen}
        onClose={() => setFeedbackOpen(false)}
        locale={locale}
        initialCategory={feedbackCat}
        initialTitle={feedbackTitle}
        context={{
          activeTab,
          theme,
          latestTradingDay: core?.meta.latest_trading_day,
          dataSpan: fullDataSpan || undefined,
        }}
      />
    </div>
  );
}
