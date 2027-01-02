"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Plus, Search, Sparkles } from "lucide-react";
import {
  A11Y_LABELS,
  TEXT,
  translateAssetName,
  translateCategory,
  type Locale,
} from "@/lib/i18n";
import { PORTFOLIO_EXTRA_TEXT } from "@/lib/i18nPortfolio";
import type { AssetInfo } from "@/lib/types";

interface AssetComboboxProps {
  availableAssets: AssetInfo[];
  locale: Locale;
  onAddTicker: (ticker: string) => void;
  onRequestTickerFeedback?: (query: string) => void;
}

const CATEGORY_ORDER = [
  "benchmark",
  "sector",
  "international",
  "thematic",
  "cross_asset",
  "equity",
];

function extractYear(firstDate: string | null): string {
  if (!firstDate || firstDate.length < 4) return "";
  return firstDate.slice(0, 4);
}

export default function AssetCombobox({
  availableAssets,
  locale,
  onAddTicker,
  onRequestTickerFeedback,
}: AssetComboboxProps) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const t = TEXT[locale].portfolio;
  const tx = PORTFOLIO_EXTRA_TEXT[locale];
  const a11y = A11Y_LABELS[locale];

  const placeholderText =
    locale === "zh-TW"
      ? "搜尋代號或名稱加入（如 DXJ、SMH、IBIT）..."
      : locale === "zh-CN"
        ? "搜索代码或名称加入（如 DXJ、SMH、IBIT）..."
        : "Search ticker or name to add (e.g. DXJ, SMH, IBIT)...";

  const wishLabel = (q: string) =>
    locale === "zh-TW"
      ? `找不到「${q}」？立即許願新增`
      : locale === "zh-CN"
        ? `找不到“${q}”？立即许愿新增`
        : `Can't find "${q}"? Request this ticker`;

  const noMatchLabel =
    locale === "zh-TW"
      ? "查無符合之可加入標的"
      : locale === "zh-CN"
        ? "无符合条件的可加入标的"
        : "No matching assets available";

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q
      ? availableAssets.filter((a) => {
          const locName = translateAssetName(a.ticker, a.name, locale).toLowerCase();
          const catName = translateCategory(a.category, locale).toLowerCase();
          return (
            a.ticker.toLowerCase().includes(q) ||
            a.name.toLowerCase().includes(q) ||
            locName.includes(q) ||
            catName.includes(q)
          );
        })
      : availableAssets;

    const groups = new Map<string, AssetInfo[]>();
    for (const item of list) {
      const cat = item.category || "other";
      const arr = groups.get(cat) ?? [];
      arr.push(item);
      groups.set(cat, arr);
    }

    const orderedCategories = Array.from(groups.keys()).sort((a, b) => {
      const ia = CATEGORY_ORDER.indexOf(a);
      const ib = CATEGORY_ORDER.indexOf(b);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    });

    const flat: AssetInfo[] = [];
    const grouped = orderedCategories.map((cat) => {
      const items = groups.get(cat) ?? [];
      flat.push(...items);
      return { category: cat, label: translateCategory(cat, locale), items };
    });

    return { grouped, flat };
  }, [availableAssets, query, locale]);

  const safeActiveIdx =
    filtered.flat.length > 0 ? Math.min(activeIndex, filtered.flat.length - 1) : -1;

  useEffect(() => {
    if (!open) return;
    const onDocDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocDown);
    return () => document.removeEventListener("mousedown", onDocDown);
  }, [open]);

  const handleSelect = (ticker: string) => {
    onAddTicker(ticker);
    setQuery("");
    setActiveIndex(0);
    setOpen(false);
  };

  if (availableAssets.length === 0) {
    return (
      <div className="text-[13px] text-[var(--text-muted)]">
        {tx.allAssetsAddedHint}
      </div>
    );
  }

  const activeItem = safeActiveIdx >= 0 ? filtered.flat[safeActiveIdx] : null;
  let flatCursor = 0;

  return (
    <div ref={containerRef} className="relative flex w-full min-w-0 items-center gap-2">
      <div className="relative min-w-0 flex-1">
        <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
        <input
          ref={inputRef}
          type="text"
          role="combobox"
          aria-label={a11y.addAssetSelect}
          aria-expanded={open}
          aria-controls="portfolio-asset-listbox"
          aria-autocomplete="list"
          aria-activedescendant={activeItem ? `asset-opt-${activeItem.ticker}` : undefined}
          value={query}
          placeholder={placeholderText}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setActiveIndex(0);
            setOpen(true);
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setOpen(true);
              if (filtered.flat.length > 0) {
                setActiveIndex((prev) => (prev + 1) % filtered.flat.length);
              }
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setOpen(true);
              if (filtered.flat.length > 0) {
                setActiveIndex((prev) => (prev - 1 + filtered.flat.length) % filtered.flat.length);
              }
            } else if (e.key === "Enter") {
              if (open && activeItem) {
                e.preventDefault();
                handleSelect(activeItem.ticker);
              }
            } else if (e.key === "Escape") {
              setOpen(false);
            }
          }}
          className="w-full min-w-0 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-subtle)] py-1.5 pl-8 pr-2.5 text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)]"
        />

        {open && (
          <div
            id="portfolio-asset-listbox"
            role="listbox"
            className="absolute left-0 right-0 z-30 mt-1 max-h-72 overflow-y-auto rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] p-1 shadow-xl"
          >
            {filtered.grouped.length > 0 ? (
              filtered.grouped.map((grp) => (
                <div key={grp.category} className="mb-1 last:mb-0">
                  <div className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                    {grp.label}
                  </div>
                  {grp.items.map((asset) => {
                    const idx = flatCursor++;
                    const isActive = idx === safeActiveIdx;
                    const yr = extractYear(asset.first_date);
                    const locName = translateAssetName(asset.ticker, asset.name, locale);
                    return (
                      <button
                        key={asset.ticker}
                        id={`asset-opt-${asset.ticker}`}
                        type="button"
                        role="option"
                        aria-selected={isActive}
                        onMouseEnter={() => setActiveIndex(idx)}
                        onMouseDown={(e) => {
                          e.preventDefault();
                          handleSelect(asset.ticker);
                        }}
                        className={`flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-left text-[13px] transition-colors duration-100 ${
                          isActive
                            ? "bg-[var(--accent-soft)] text-[var(--text-primary)]"
                            : "text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                        }`}
                      >
                        <span className="flex min-w-0 items-center gap-2">
                          <span className="w-12 shrink-0 font-semibold text-[var(--text-primary)]">
                            {asset.ticker}
                          </span>
                          <span className="truncate text-[var(--text-secondary)]">{locName}</span>
                        </span>
                        {yr && (
                          <span
                            title={`${tx.assetStartDateLabel}: ${asset.first_date}`}
                            className="tabular-nums shrink-0 rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[11px] text-[var(--text-muted)]"
                          >
                            {yr}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              ))
            ) : (
              <div className="px-3 py-4 text-center text-[13px] text-[var(--text-secondary)]">
                <div>{noMatchLabel}</div>
                {onRequestTickerFeedback && query.trim().length > 0 && (
                  <button
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      const q = query.trim().toUpperCase();
                      setOpen(false);
                      onRequestTickerFeedback(q);
                    }}
                    className="mt-2 inline-flex items-center gap-1.5 rounded-md border border-[var(--accent)]/45 bg-[var(--accent-soft)] px-3 py-1 text-[12px] font-medium text-[var(--accent)] transition-colors duration-150 hover:border-[var(--accent)]"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    {wishLabel(query.trim())}
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      <button
        type="button"
        disabled={!activeItem}
        onClick={() => activeItem && handleSelect(activeItem.ticker)}
        className="inline-flex shrink-0 items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-1.5 text-[13px] text-[var(--text-primary)] transition-colors duration-150 hover:border-[var(--border-strong)] disabled:opacity-40"
      >
        <Plus className="h-3.5 w-3.5" />
        {t.addBtn}
      </button>
    </div>
  );
}
