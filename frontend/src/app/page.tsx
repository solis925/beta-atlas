"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  Compass,
  Layers,
  Moon,
  Search,
  Sun,
} from "lucide-react";
import BrandLogo from "@/components/BrandLogo";
import CommandPalette, { type CommandTabId } from "@/components/CommandPalette";
import PortfolioLabTab from "@/components/PortfolioLabTab";
import SectorRotationTab from "@/components/SectorRotationTab";
import SentimentTab from "@/components/SentimentTab";
import { loadCoreData, loadUniversePrices, type CoreDashboardData } from "@/lib/dataLoader";
import {
  DEFAULT_LOCALE,
  LOCALE_OPTIONS,
  TEXT,
  translateRating,
  type Locale,
} from "@/lib/i18n";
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

const SHELL_COPY: Record<
  Locale,
  {
    cmdAria: string;
    themeToLight: string;
    themeToDark: string;
    stalePrefix: string;
    staleSuffix: string;
    failedPrefix: string;
    fallbackBadge: string;
    footerMethod: string;
  }
> = {
  "zh-TW": {
    cmdAria: "開啟快速命令面板 (Cmd/Ctrl+K)",
    themeToLight: "切換為淺色閱讀主題",
    themeToDark: "切換為暗色終端主題",
    stalePrefix: "快照已落後 ",
    staleSuffix: " 日",
    failedPrefix: "部分標的抓取失敗：",
    fallbackBadge: "快取降級模式",
    footerMethod: "方法論：JdK 相對輪動比值、t-1 無前視情緒分組、瀏覽器端歷史模擬與壓力測試。",
  },
  "zh-CN": {
    cmdAria: "打开快速命令面板 (Cmd/Ctrl+K)",
    themeToLight: "切换为浅色阅读主题",
    themeToDark: "切换为暗色终端主题",
    stalePrefix: "快照已落后 ",
    staleSuffix: " 日",
    failedPrefix: "部分标的抓取失败：",
    fallbackBadge: "缓存降级模式",
    footerMethod: "方法论：JdK 相对轮动比值、t-1 无前视情绪分组、浏览器端历史模拟与压力测试。",
  },
  en: {
    cmdAria: "Open command palette (Cmd/Ctrl+K)",
    themeToLight: "Switch to Light theme",
    themeToDark: "Switch to Dark theme",
    stalePrefix: "Snapshot lag: ",
    staleSuffix: " days",
    failedPrefix: "Failed tickers: ",
    fallbackBadge: "Cached fallback mode",
    footerMethod: "Methodology: JdK relative rotation, lagged t-1 sentiment regimes, client-side risk simulation.",
  },
};

function parseHoldingsFromSearch(search: string): PortfolioHolding[] | null {
  const params = new URLSearchParams(search);
  const raw = params.get("assets");
  if (!raw) return null;
  const parsed: PortfolioHolding[] = [];
  for (const part of raw.split(",")) {
    const [ticker, weightStr] = part.split(":");
    const w = Number(weightStr);
    if (ticker && Number.isFinite(w) && w > 0) {
      parsed.push({ ticker: ticker.trim().toUpperCase(), weight: w });
    }
  }
  return parsed.length > 0 ? parsed : null;
}

function isValidLocale(val: string | null): val is Locale {
  return val === "zh-TW" || val === "zh-CN" || val === "en";
}

function isValidTheme(val: string | null): val is ThemeMode {
  return val === "dark" || val === "light";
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
  const [activeTab, setActiveTab] = useState<ActiveTab>("sentiment");
  const [core, setCore] = useState<CoreDashboardData | null>(null);
  const [coreError, setCoreError] = useState<string | null>(null);
  const [pricesData, setPricesData] = useState<UniversePricesPayload | null>(null);
  const [pricesError, setPricesError] = useState<string | null>(null);
  const [holdings, setHoldings] = useState<PortfolioHolding[]>(DEFAULT_HOLDINGS);
  const [pendingTicker, setPendingTicker] = useState<string | null>(null);
  const [presetSignal, setPresetSignal] = useState<PresetSignal | null>(null);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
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

    const urlHoldings = parseHoldingsFromSearch(window.location.search);
    if (urlHoldings) {
      setHoldings(urlHoldings);
      setActiveTab("portfolio");
    }

    setHydrated(true);

    loadCoreData()
      .then(setCore)
      .catch((err: unknown) =>
        setCoreError(err instanceof Error ? err.message : "Failed to load market snapshots")
      );
  }, []);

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
    try {
      window.localStorage.setItem(LOCALE_STORAGE_KEY, locale);
    } catch {
      // Ignore storage failures in restricted contexts
    }
  }, [locale, hydrated]);

  useEffect(() => {
    if (activeTab !== "portfolio" || pricesData || pricesError) return;
    loadUniversePrices()
      .then(setPricesData)
      .catch((err: unknown) =>
        setPricesError(err instanceof Error ? err.message : "Failed to load price matrix")
      );
  }, [activeTab, pricesData, pricesError]);

  const clearAssetsQuery = useCallback(() => {
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    if (url.searchParams.has("assets")) {
      url.searchParams.delete("assets");
      window.history.replaceState(null, "", url.toString());
    }
  }, []);

  const handleHoldingsChange = useCallback((next: PortfolioHolding[]) => {
    setHoldings(next);
  }, []);

  const handleSelectTab = useCallback(
    (nextTab: ActiveTab) => {
      if (nextTab !== "portfolio") {
        clearAssetsQuery();
      }
      setActiveTab(nextTab);
      scrollTopRespectMotion();
    },
    [clearAssetsQuery]
  );

  const handleAddToPortfolio = useCallback((ticker: string) => {
    setPendingTicker(ticker.trim().toUpperCase());
    setActiveTab("portfolio");
    scrollTopRespectMotion();
  }, []);

  const handleConsumeAddTicker = useCallback(() => {
    setPendingTicker(null);
  }, []);

  const handleSelectPreset = useCallback((presetId: string) => {
    setPresetSignal({ id: presetId, nonce: Date.now() });
    setActiveTab("portfolio");
    scrollTopRespectMotion();
  }, []);

  const handleConsumePresetSignal = useCallback(() => {
    setPresetSignal(null);
  }, []);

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
  const shell = SHELL_COPY[locale];
  const fgScore = core?.sentiment.current.score;
  const fgRating = core?.sentiment.current.rating;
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
                <span className="tabular-nums shrink-0 whitespace-nowrap text-[13px] text-[var(--text-secondary)] lg:hidden">
                  {core.meta.latest_trading_day}
                </span>
              )}
            </div>

            {/* Mobile compact actions */}
            <div className="flex shrink-0 items-center gap-1 lg:hidden">
              <button
                type="button"
                onClick={() => setPaletteOpen(true)}
                aria-label={shell.cmdAria}
                className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] transition-colors duration-150 hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
              >
                <Search className="h-3.5 w-3.5" strokeWidth={1.7} />
              </button>

              <div
                role="group"
                aria-label="Language switcher"
                className="inline-flex items-center rounded-md border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-0.5 text-[13px]"
              >
                {LOCALE_OPTIONS.map((opt) => (
                  <button
                    key={opt.code}
                    type="button"
                    onClick={() => setLocale(opt.code)}
                    aria-label={opt.label}
                    className={`rounded px-1 py-0.5 leading-tight transition-colors duration-150 sm:px-1.5 ${
                      locale === opt.code
                        ? "bg-[var(--bg-elevated)] font-medium text-[var(--text-primary)]"
                        : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    {SHORT_LOCALE_LABEL[opt.code]}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
                aria-label={theme === "dark" ? shell.themeToLight : shell.themeToDark}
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
            aria-label="Primary dashboard sections"
            className="mt-2 grid grid-cols-3 gap-0.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-0.5 text-[13px] lg:mt-0 lg:flex lg:shrink-0 lg:items-center lg:gap-1"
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
                  className={`inline-flex min-w-0 items-center justify-center gap-1.5 rounded px-1.5 py-1.5 font-medium transition-colors duration-150 lg:shrink-0 lg:px-3 ${
                    active
                      ? "bg-[var(--bg-elevated)] text-[var(--text-primary)]"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <Icon className="hidden h-3.5 w-3.5 shrink-0 lg:inline" strokeWidth={1.6} />
                  <span className="truncate lg:whitespace-nowrap">{tab.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Desktop right status & controls */}
          <div className="hidden shrink-0 items-center gap-3 text-[13px] text-[var(--text-secondary)] lg:flex">
            {core && (
              <>
                <span className="whitespace-nowrap">
                  {t.asOf}{" "}
                  <span className="tabular-nums font-medium text-[var(--text-primary)]">
                    {core.meta.latest_trading_day}
                  </span>
                </span>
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
              onClick={() => setPaletteOpen(true)}
              aria-label={shell.cmdAria}
              className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-md border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2.5 text-[13px] text-[var(--text-secondary)] transition-colors duration-150 hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
            >
              <Search className="h-3.5 w-3.5" strokeWidth={1.7} />
              <span className="tabular-nums">⌘K</span>
            </button>

            <div
              role="group"
              aria-label="Language switcher"
              className="inline-flex items-center gap-0.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-0.5 text-[13px]"
            >
              {LOCALE_OPTIONS.map((opt) => (
                <button
                  key={opt.code}
                  type="button"
                  onClick={() => setLocale(opt.code)}
                  className={`whitespace-nowrap rounded px-2 py-1 transition-colors duration-150 ${
                    locale === opt.code
                      ? "bg-[var(--bg-elevated)] font-medium text-[var(--text-primary)]"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
              aria-label={theme === "dark" ? shell.themeToLight : shell.themeToDark}
              title={theme === "dark" ? shell.themeToLight : shell.themeToDark}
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
            {isFallback && <span className="font-medium">{shell.fallbackBadge}</span>}
            {core.meta.staleness_days > 3 && (
              <span className="tabular-nums">
                {shell.stalePrefix}
                {core.meta.staleness_days}
                {shell.staleSuffix}
              </span>
            )}
            {core.meta.failed_tickers.length > 0 && (
              <span className="tabular-nums">
                {shell.failedPrefix}
                {core.meta.failed_tickers.join(", ")}
              </span>
            )}
          </div>
        )}

        {coreError && (
          <div className="mb-6 flex items-center gap-2 rounded-lg border border-[var(--negative)]/40 bg-[var(--bg-surface)] p-4 text-[14px] text-[var(--negative)]">
            <AlertTriangle className="h-4 w-4 shrink-0" strokeWidth={1.6} />
            <span>
              {t.loadFail}
              {coreError}
            </span>
          </div>
        )}

        {!core && !coreError && (
          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-12 text-center text-[14px] text-[var(--text-secondary)]">
            {t.loading}
          </div>
        )}

        {core && activeTab === "sentiment" && (
          <div key="tab-sentiment" className="atlas-view-enter">
            <SentimentTab
              sentiment={core.sentiment}
              scannerData={core.scannerAndCorr}
              locale={locale}
              theme={theme}
              onAddToPortfolio={handleAddToPortfolio}
            />
          </div>
        )}

        {core && activeTab === "sectors" && (
          <div key="tab-sectors" className="atlas-view-enter">
            <SectorRotationTab
              sectorsData={core.sectors}
              scannerAndCorr={core.scannerAndCorr}
              locale={locale}
              theme={theme}
              onAddToPortfolio={handleAddToPortfolio}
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
            />
          </div>
        )}
      </main>

      <footer className="mx-auto mt-10 max-w-7xl border-t border-[var(--border-subtle)] px-4 py-6 text-[13px] text-[var(--text-secondary)] sm:px-6">
        <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1">
            <p className="text-[var(--text-primary)]">{t.footerLeft}</p>
            <p className="text-[var(--text-muted)]">{shell.footerMethod}</p>
          </div>
          <p className="shrink-0 text-[var(--text-muted)]">{t.footerRight}</p>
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
        onToggleTheme={setTheme}
        onSelectLocale={setLocale}
        onSelectPreset={handleSelectPreset}
        onAddToPortfolio={handleAddToPortfolio}
      />
    </div>
  );
}
