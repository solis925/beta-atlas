"use client";

import { Layers, X } from "lucide-react";
import { QUADRANT_LABELS, type Locale } from "@/lib/i18n";
import { SECTORS_EXTRA } from "@/lib/i18nSectors";
import type { ChartPalette } from "@/lib/theme";
import {
  CYCLICAL_SECTORS,
  DEFENSIVE_SECTORS,
  QUADRANT_ORDER,
  getQuadrantColor,
  type QuadrantKey,
} from "./sectorUtils";

interface QuadrantBreadthBarProps {
  quadrantTickers: Record<QuadrantKey, string[]>;
  activeQuadrant: QuadrantKey | null;
  onSelectQuadrant: (q: QuadrantKey | null) => void;
  onAddTickersBatch?: (tickers: string[]) => void;
  locale: Locale;
  palette: ChartPalette;
}

export default function QuadrantBreadthBar({
  quadrantTickers,
  activeQuadrant,
  onSelectQuadrant,
  onAddTickersBatch,
  locale,
  palette,
}: QuadrantBreadthBarProps) {
  const tx = SECTORS_EXTRA[locale];
  const leading = quadrantTickers.Leading;
  const improving = quadrantTickers.Improving;
  const totalCount = QUADRANT_ORDER.reduce((sum, q) => sum + quadrantTickers[q].length, 0);

  const cyclicStrong = [...leading, ...improving].filter((tk) => CYCLICAL_SECTORS.has(tk)).length;
  const defStrong = [...leading, ...improving].filter((tk) => DEFENSIVE_SECTORS.has(tk)).length;
  const styleVerdict =
    cyclicStrong >= defStrong + 2
      ? { text: tx.breadthCyclicLead, tone: "text-[var(--positive)]" }
      : defStrong >= cyclicStrong + 1
        ? { text: tx.breadthDefensiveLead, tone: "text-[var(--warning)]" }
        : { text: tx.breadthBalanced, tone: "text-[var(--text-secondary)]" };

  return (
    <div className="atlas-subpanel mb-3 space-y-2.5 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 text-[13px]">
          <span className="font-medium text-[var(--text-primary)]">{tx.breadthTitle}</span>
          <span className="text-[var(--border-strong)]">·</span>
          <span className={`font-medium ${styleVerdict.tone}`}>{styleVerdict.text}</span>
        </div>

        {onAddTickersBatch && (
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              disabled={leading.length === 0}
              title={leading.length === 0 ? tx.addQuadrantEmptyHint : leading.join(", ")}
              onClick={() => onAddTickersBatch(leading)}
              className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 text-[13px] font-medium text-[var(--text-primary)] transition-colors duration-150 hover:border-[var(--positive)] hover:text-[var(--positive)] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Layers className="h-3.5 w-3.5 text-[var(--positive)]" strokeWidth={1.7} />
              <span>{tx.addLeadingToPort}</span>
              <span className="tabular-nums text-[var(--text-muted)]">({leading.length})</span>
            </button>
            <button
              type="button"
              disabled={improving.length === 0}
              title={improving.length === 0 ? tx.addQuadrantEmptyHint : improving.join(", ")}
              onClick={() => onAddTickersBatch(improving)}
              className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 text-[13px] font-medium text-[var(--text-primary)] transition-colors duration-150 hover:border-[var(--accent)] hover:text-[var(--accent)] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Layers className="h-3.5 w-3.5 text-[var(--accent)]" strokeWidth={1.7} />
              <span>{tx.addImprovingToPort}</span>
              <span className="tabular-nums text-[var(--text-muted)]">({improving.length})</span>
            </button>
          </div>
        )}
      </div>

      {/* 4 象限橫向佔比條 */}
      <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-elevated)]">
        {QUADRANT_ORDER.map((q) => {
          const count = quadrantTickers[q].length;
          if (count === 0 || totalCount === 0) return null;
          const pct = (count / totalCount) * 100;
          const dimmed = activeQuadrant !== null && activeQuadrant !== q;
          return (
            <div
              key={q}
              style={{
                width: `${pct}%`,
                backgroundColor: getQuadrantColor(q, palette),
                opacity: dimmed ? 0.25 : 0.9,
              }}
              className="transition-opacity duration-150"
            />
          );
        })}
      </div>

      {/* 互動象限篩選膠囊 */}
      <div
        role="group"
        aria-label={tx.breadthTitle}
        className="flex flex-wrap items-center gap-1.5 text-[13px]"
      >
        <button
          type="button"
          aria-pressed={activeQuadrant === null}
          onClick={() => onSelectQuadrant(null)}
          className={`rounded-md px-2.5 py-1 font-medium transition-colors duration-150 ${
            activeQuadrant === null
              ? "atlas-tab-active text-[var(--text-primary)]"
              : "text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
          }`}
        >
          {tx.breadthFilterAll}
        </button>

        {QUADRANT_ORDER.map((q) => {
          const count = quadrantTickers[q].length;
          const active = activeQuadrant === q;
          const color = getQuadrantColor(q, palette);
          return (
            <button
              key={q}
              type="button"
              aria-pressed={active}
              onClick={() => onSelectQuadrant(active ? null : q)}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-medium transition-colors duration-150 ${
                active
                  ? "atlas-tab-active text-[var(--text-primary)]"
                  : "text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
              }`}
            >
              <span
                className="inline-block h-2 w-2 shrink-0 rounded-full"
                style={{ backgroundColor: color }}
              />
              <span>{QUADRANT_LABELS[locale][q] ?? q}</span>
              <span className="tabular-nums font-semibold text-[var(--text-primary)]">
                {count}
              </span>
            </button>
          );
        })}

        {activeQuadrant !== null && (
          <button
            type="button"
            onClick={() => onSelectQuadrant(null)}
            className="ml-auto inline-flex items-center gap-1 rounded-md px-2 py-1 text-[13px] text-[var(--accent)] transition-colors duration-150 hover:bg-[var(--bg-elevated)]"
          >
            <X className="h-3.5 w-3.5" />
            <span>{tx.breadthClearFilter}</span>
          </button>
        )}
      </div>
    </div>
  );
}
