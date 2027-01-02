"use client";

import { useEffect, useState } from "react";
import { Bookmark, BookmarkPlus, Trash2, X } from "lucide-react";
import type { Locale } from "@/lib/i18n";
import { PORTFOLIO_EXTRA_TEXT } from "@/lib/i18nPortfolio";
import type { PortfolioHolding } from "@/lib/riskEngine";

export interface SavedPortfolioEntry {
  id: string;
  name: string;
  holdings: PortfolioHolding[];
  savedAt: string;
}

const STORAGE_KEY = "beta-atlas-saved-portfolios";
const MAX_SAVED = 12;

interface SavedPortfoliosStripProps {
  holdings: PortfolioHolding[];
  locale: Locale;
  onLoadHoldings: (next: PortfolioHolding[], name: string) => void;
}

function readSaved(): SavedPortfolioEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (x): x is SavedPortfolioEntry =>
          Boolean(x && typeof x.id === "string" && typeof x.name === "string" && Array.isArray(x.holdings))
      )
      .slice(0, MAX_SAVED);
  } catch {
    return [];
  }
}

export default function SavedPortfoliosStrip({
  holdings,
  locale,
  onLoadHoldings,
}: SavedPortfoliosStripProps) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<SavedPortfolioEntry[]>([]);
  const [nameInput, setNameInput] = useState("");
  const tx = PORTFOLIO_EXTRA_TEXT[locale];

  useEffect(() => {
    setItems(readSaved());
  }, []);

  const persist = (next: SavedPortfolioEntry[]) => {
    setItems(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
  };

  const handleSave = () => {
    const trimmed = nameInput.trim();
    const valid = holdings.filter((h) => Number.isFinite(h.weight) && h.weight > 0);
    if (!trimmed || valid.length === 0 || items.length >= MAX_SAVED) return;
    const entry: SavedPortfolioEntry = {
      id: `${Date.now()}`,
      name: trimmed.slice(0, 32),
      holdings: valid.map((h) => ({ ticker: h.ticker, weight: h.weight })),
      savedAt: new Date().toISOString().slice(0, 10),
    };
    persist([entry, ...items].slice(0, MAX_SAVED));
    setNameInput("");
  };

  const handleDelete = (id: string) => {
    persist(items.filter((x) => x.id !== id));
  };

  return (
    <div className="atlas-no-print mt-3">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2.5 py-1 text-[12px] font-medium text-[var(--text-secondary)] transition-colors duration-150 hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
        >
          <Bookmark className="h-3.5 w-3.5" />
          <span>{tx.savedTitle}</span>
          <span className="tabular-nums rounded bg-[var(--bg-surface)] px-1.5 text-[11px] text-[var(--text-muted)]">
            {items.length}/{MAX_SAVED}
          </span>
        </button>

        {items.slice(0, 4).map((entry) => (
          <button
            key={entry.id}
            type="button"
            aria-label={`${tx.savedLoadAria} ${entry.name}`}
            onClick={() => onLoadHoldings(entry.holdings, entry.name)}
            className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 text-[12px] text-[var(--text-primary)] transition-colors duration-150 hover:border-[var(--accent)] hover:text-[var(--accent)]"
          >
            {entry.name}
          </button>
        ))}
      </div>

      {open && (
        <div className="atlas-subpanel mt-2.5 p-3">
          <div className="flex items-center justify-between gap-2 pb-2">
            <span className="text-[12px] font-medium text-[var(--text-secondary)]">
              {tx.savedTitle} ({items.length}/{MAX_SAVED})
            </span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="p-0.5 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="flex items-center gap-2">
            <input
              type="text"
              maxLength={32}
              value={nameInput}
              placeholder={tx.savedPlaceholder}
              onChange={(e) => setNameInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleSave();
                }
              }}
              className="min-w-0 flex-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
            />
            <button
              type="button"
              disabled={!nameInput.trim() || items.length >= MAX_SAVED}
              onClick={handleSave}
              className="inline-flex shrink-0 items-center gap-1 rounded-md border border-[var(--accent)]/45 bg-[var(--accent-soft)] px-3 py-1.5 text-[12px] font-medium text-[var(--accent)] transition-colors duration-150 hover:border-[var(--accent)] disabled:opacity-40"
            >
              <BookmarkPlus className="h-3.5 w-3.5" />
              {tx.savedSaveBtn}
            </button>
          </div>

          {items.length >= MAX_SAVED && (
            <p className="mt-1.5 text-[12px] text-[var(--warning)]">{tx.savedLimitHint}</p>
          )}

          {items.length === 0 ? (
            <p className="mt-2.5 text-[12px] text-[var(--text-muted)]">{tx.savedEmpty}</p>
          ) : (
            <div className="mt-2.5 flex flex-wrap gap-2">
              {items.map((entry) => (
                <div
                  key={entry.id}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 text-[12px]"
                >
                  <button
                    type="button"
                    aria-label={`${tx.savedLoadAria} ${entry.name}`}
                    onClick={() => onLoadHoldings(entry.holdings, entry.name)}
                    className="font-medium text-[var(--text-primary)] hover:text-[var(--accent)]"
                  >
                    {entry.name}
                  </button>
                  <span className="tabular-nums text-[11px] text-[var(--text-muted)]">
                    ({entry.holdings.length})
                  </span>
                  <button
                    type="button"
                    aria-label={`${tx.savedDeleteAria} ${entry.name}`}
                    onClick={() => handleDelete(entry.id)}
                    className="text-[var(--text-muted)] hover:text-[var(--negative)]"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
