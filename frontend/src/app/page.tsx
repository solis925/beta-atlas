"use client";

import { useEffect, useState } from "react";
import { Activity, AlertTriangle, Compass, Layers } from "lucide-react";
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
import type { UniversePricesPayload } from "@/lib/types";

type ActiveTab = "sentiment" | "sectors" | "portfolio";

const DEFAULT_HOLDINGS: PortfolioHolding[] = [
  { ticker: "SPY", weight: 60 },
  { ticker: "IEF", weight: 40 },
];

const LOCALE_STORAGE_KEY = "beta_atlas_locale";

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

export default function HomePage() {
  const [locale, setLocale] = useState<Locale>(DEFAULT_LOCALE);
  const [activeTab, setActiveTab] = useState<ActiveTab>("sentiment");
  const [core, setCore] = useState<CoreDashboardData | null>(null);
  const [coreError, setCoreError] = useState<string | null>(null);
  const [pricesData, setPricesData] = useState<UniversePricesPayload | null>(null);
  const [pricesError, setPricesError] = useState<string | null>(null);
  const [holdings, setHoldings] = useState<PortfolioHolding[]>(DEFAULT_HOLDINGS);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const queryLang = params.get("lang");
    const saved = window.localStorage.getItem(LOCALE_STORAGE_KEY);
    if (isValidLocale(queryLang)) {
      setLocale(queryLang);
    } else if (isValidLocale(saved)) {
      setLocale(saved);
    }

    const urlHoldings = parseHoldingsFromSearch(window.location.search);
    if (urlHoldings) {
      setHoldings(urlHoldings);
      setActiveTab("portfolio");
    }

    loadCoreData()
      .then(setCore)
      .catch((err: unknown) =>
        setCoreError(err instanceof Error ? err.message : "Failed to load market snapshots")
      );
  }, []);

  useEffect(() => {
    const htmlLang = locale === "zh-TW" ? "zh-Hant" : locale === "zh-CN" ? "zh-Hans" : "en";
    document.documentElement.lang = htmlLang;
    try {
      window.localStorage.setItem(LOCALE_STORAGE_KEY, locale);
    } catch {
      // Ignore storage failures in restricted contexts
    }
  }, [locale]);

  useEffect(() => {
    if (activeTab !== "portfolio" || pricesData || pricesError) return;
    loadUniversePrices()
      .then(setPricesData)
      .catch((err: unknown) =>
        setPricesError(err instanceof Error ? err.message : "Failed to load price matrix")
      );
  }, [activeTab, pricesData, pricesError]);

  const handleHoldingsChange = (next: PortfolioHolding[]) => {
    setHoldings(next);
    if (typeof window !== "undefined" && next.length > 0) {
      const encoded = next
        .filter((h) => h.weight > 0)
        .map((h) => `${h.ticker}:${Number(h.weight.toFixed(1))}`)
        .join(",");
      const url = new URL(window.location.href);
      if (encoded) {
        url.searchParams.set("assets", encoded);
      } else {
        url.searchParams.delete("assets");
      }
      window.history.replaceState(null, "", url.toString());
    }
  };

  const t = TEXT[locale].nav;
  const fgScore = core?.sentiment.current.score;
  const fgRating = core?.sentiment.current.rating;
  const isFallback =
    core?.meta.cnn_status !== "ok" || core?.meta.yf_status !== "ok";

  return (
    <div className="min-h-screen bg-[#0B0F17] text-[#F3F4F6]">
      {/* Sticky Single-Line Top Bar */}
      <header className="sticky top-0 z-30 border-b border-[#1F2937] bg-[#0B0F17]/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#38BDF8]/15 text-[#38BDF8]">
              <Compass className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight text-[#F3F4F6]">BetaAtlas</h1>
            </div>
          </div>

          <nav
            aria-label="Primary dashboard sections"
            className="flex items-center rounded-lg border border-[#1F2937] bg-[#111827] p-1 text-[13px]"
          >
            {[
              { id: "sentiment", label: t.sentiment, icon: Activity },
              { id: "sectors", label: t.sectors, icon: Compass },
              { id: "portfolio", label: t.portfolio, icon: Layers },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id as ActiveTab)}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 font-medium transition-colors duration-150 ${
                    active
                      ? "bg-[#172031] text-[#38BDF8]"
                      : "text-[#9CA3AF] hover:text-[#F3F4F6]"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="flex flex-wrap items-center gap-3 text-[13px] text-[#9CA3AF]">
            {core && (
              <>
                <div className="hidden xl:block">
                  {t.asOf}{" "}
                  <span className="tabular-nums font-medium text-[#F3F4F6]">
                    {core.meta.latest_trading_day}
                  </span>
                </div>
                {fgScore !== undefined && fgRating && (
                  <div>
                    {t.fgShort}:{" "}
                    <span className="tabular-nums font-semibold text-[#F3F4F6]">
                      {fgScore.toFixed(1)}
                    </span>{" "}
                    <span>({translateRating(fgRating, locale)})</span>
                  </div>
                )}
                <div className={isFallback ? "text-[#F59E0B]" : "text-[#10B981]"}>
                  {isFallback ? t.fallback : t.synced}
                </div>
              </>
            )}

            <div
              role="group"
              aria-label="Language switcher"
              className="inline-flex rounded-lg border border-[#334155] bg-[#111827] p-0.5 text-[13px]"
            >
              {LOCALE_OPTIONS.map((opt) => (
                <button
                  key={opt.code}
                  type="button"
                  onClick={() => setLocale(opt.code)}
                  className={`rounded-md px-2.5 py-1 transition-colors duration-150 ${
                    locale === opt.code
                      ? "bg-[#172031] font-semibold text-[#38BDF8]"
                      : "text-[#9CA3AF] hover:text-[#F3F4F6]"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {coreError && (
          <div className="mb-6 flex items-center gap-2 rounded-xl border border-[#EF4444]/40 bg-[#111827] p-4 text-sm text-[#FCA5A5]">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>
              {t.loadFail}
              {coreError}
            </span>
          </div>
        )}

        {!core && !coreError && (
          <div className="rounded-xl border border-[#1F2937] bg-[#111827] p-12 text-center text-sm text-[#9CA3AF]">
            {t.loading}
          </div>
        )}

        {core && activeTab === "sentiment" && (
          <SentimentTab
            sentiment={core.sentiment}
            scannerData={core.scannerAndCorr}
            locale={locale}
          />
        )}

        {core && activeTab === "sectors" && (
          <SectorRotationTab
            sectorsData={core.sectors}
            scannerAndCorr={core.scannerAndCorr}
            locale={locale}
          />
        )}

        {core && activeTab === "portfolio" && (
          <PortfolioLabTab
            pricesData={pricesData}
            pricesError={pricesError}
            sentimentHistory={core.sentiment.history}
            holdings={holdings}
            onChangeHoldings={handleHoldingsChange}
            locale={locale}
          />
        )}
      </main>

      <footer className="mx-auto mt-8 max-w-7xl border-t border-[#1F2937] px-4 py-6 text-[13px] text-[#9CA3AF] sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span>{t.footerLeft}</span>
          <span>{t.footerRight}</span>
        </div>
      </footer>
    </div>
  );
}
