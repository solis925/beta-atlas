"use client";

import { ArrowDown, ArrowUp, ArrowUpDown, Download, Plus } from "lucide-react";
import { A11Y_LABELS, QUADRANT_LABELS, SECTOR_SHORT_NAMES, TEXT, type Locale } from "@/lib/i18n";
import { SECTORS_EXTRA } from "@/lib/i18nSectors";
import type { ChartPalette } from "@/lib/theme";
import type { SectorRrgItem } from "@/lib/types";
import {
  formatSignedPct,
  getQuadrantColor,
  type QuadrantKey,
  type SectorStepSnapshot,
  type SortKey,
} from "./sectorUtils";

interface SectorSummaryTableProps {
  sectors: SectorRrgItem[];
  snapshots: Record<string, SectorStepSnapshot>;
  selectedSector: string;
  onSelectSector: (ticker: string) => void;
  activeQuadrant: QuadrantKey | null;
  isLatestStep: boolean;
  currentAsOfWeek: string;
  sortKey: SortKey;
  sortDir: "asc" | "desc";
  onSort: (key: SortKey) => void;
  onExportCsv: () => void;
  onAddToPortfolio?: (ticker: string) => void;
  locale: Locale;
  palette: ChartPalette;
}

function pctTone(v: number | null): string {
  if (v === null || !Number.isFinite(v)) return "text-[var(--text-muted)]";
  const safe = Math.abs(v) < 0.005 ? 0 : v;
  return safe >= 0 ? "text-[var(--positive)]" : "text-[var(--negative)]";
}

export default function SectorSummaryTable({
  sectors,
  snapshots,
  selectedSector,
  onSelectSector,
  activeQuadrant,
  isLatestStep,
  currentAsOfWeek,
  sortKey,
  sortDir,
  onSort,
  onExportCsv,
  onAddToPortfolio,
  locale,
  palette,
}: SectorSummaryTableProps) {
  const t = TEXT[locale].sectors;
  const tx = SECTORS_EXTRA[locale];
  const a11y = A11Y_LABELS[locale];

  const visibleSectors = activeQuadrant
    ? sectors.filter((sec) => snapshots[sec.ticker]?.quadrant === activeQuadrant)
    : sectors;

  const sortCols: { key: SortKey; label: string }[] = [
    { key: "rs_ratio", label: "RS-R" },
    { key: "rs_momentum", label: "RS-M" },
    { key: "rel_1m_pct", label: tx.colAlpha1m },
    { key: "rel_3m_pct", label: t.colAlpha3m },
    { key: "rel_ytd_pct", label: tx.colAlphaYtd },
  ];

  return (
    <div className="atlas-card flex flex-col p-5 lg:col-span-7">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-semibold text-[var(--text-primary)]">{t.summaryTitle}</h2>
            {!isLatestStep && (
              <span className="tabular-nums rounded-md bg-[var(--accent-soft)] px-2 py-0.5 text-[13px] font-medium text-[var(--accent)]">
                {tx.stepDateLabel}: {currentAsOfWeek}
              </span>
            )}
          </div>
          <p className="text-[13px] text-[var(--text-secondary)]">
            {isLatestStep ? tx.sortHint : tx.replayTableNote}
          </p>
        </div>
        <button
          type="button"
          aria-label={a11y.exportCsv}
          onClick={onExportCsv}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-2.5 py-1.5 text-[13px] font-medium text-[var(--text-primary)] transition-colors duration-150 hover:bg-[var(--bg-elevated)]"
        >
          <Download className="h-3.5 w-3.5" />
          <span>{tx.exportCsv}</span>
        </button>
      </div>

      <div className="atlas-scroll-fade">
        <table className="w-full border-collapse text-left text-[13px]">
          <thead>
            <tr className="border-b border-[var(--border-subtle)] text-[var(--text-secondary)]">
              <th className="whitespace-nowrap py-2 pr-2 font-medium">{t.colSector}</th>
              <th className="whitespace-nowrap px-1.5 py-2 font-medium">{t.colQuad}</th>
              <th className="whitespace-nowrap px-1.5 py-2 font-medium">{tx.colShift}</th>
              {sortCols.map((col) => (
                <th
                  key={col.key}
                  aria-sort={
                    sortKey === col.key ? (sortDir === "asc" ? "ascending" : "descending") : "none"
                  }
                  className="atlas-num-col px-1.5 py-2 font-medium"
                >
                  <button
                    type="button"
                    onClick={() => onSort(col.key)}
                    className="ml-auto inline-flex items-center justify-end gap-0.5 whitespace-nowrap text-[var(--text-secondary)] transition-colors duration-150 hover:text-[var(--text-primary)]"
                  >
                    <span>{col.label}</span>
                    {sortKey === col.key ? (
                      sortDir === "desc" ? (
                        <ArrowDown className="h-3 w-3 text-[var(--accent)]" />
                      ) : (
                        <ArrowUp className="h-3 w-3 text-[var(--accent)]" />
                      )
                    ) : (
                      <ArrowUpDown className="h-3 w-3 opacity-45" />
                    )}
                  </button>
                </th>
              ))}
              {onAddToPortfolio && (
                <th className="whitespace-nowrap py-2 pl-1.5 text-right font-medium">{tx.colAction}</th>
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-subtle)]">
            {visibleSectors.map((sec) => {
              const snap = snapshots[sec.ticker];
              const quad = snap?.quadrant ?? sec.quadrant;
              const quadColor = getQuadrantColor(quad, palette);
              const isSelected = sec.ticker === selectedSector;
              const shortName =
                SECTOR_SHORT_NAMES[locale][sec.ticker] ??
                sec.name.replace(/ Select( Sector)? SPDR$/, "");

              return (
                <tr
                  key={sec.ticker}
                  tabIndex={0}
                  aria-selected={isSelected}
                  onClick={() => onSelectSector(sec.ticker)}
                  onKeyDown={(e) => {
                    if (e.target !== e.currentTarget) return;
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      onSelectSector(sec.ticker);
                    }
                  }}
                  className={`cursor-pointer transition-colors duration-150 hover:bg-[var(--bg-subtle)] focus-visible:bg-[var(--bg-subtle)] ${
                    isSelected ? "bg-[var(--accent-soft)]" : ""
                  }`}
                >
                  <td className="whitespace-nowrap py-2.5 pr-2">
                    <span className="font-semibold text-[var(--text-primary)]">{sec.ticker}</span>{" "}
                    <span className="inline-block max-w-[78px] truncate align-bottom text-[var(--text-secondary)]">
                      {shortName}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-1.5 py-2.5 font-medium" style={{ color: quadColor }}>
                    <span className="inline-flex items-center gap-1">
                      <span
                        className="inline-block h-2 w-2 shrink-0 rounded-full"
                        style={{ backgroundColor: quadColor }}
                      />
                      <span>{QUADRANT_LABELS[locale][quad] ?? quad}</span>
                      {snap && (
                        <span className="tabular-nums text-[var(--text-muted)]">
                          ·{snap.weeksInQuadrant}
                          {tx.weeksUnit}
                        </span>
                      )}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-1.5 py-2.5 text-[var(--text-secondary)]">
                    {snap?.shifted ? (
                      <span className="font-medium text-[var(--text-primary)]">
                        <span style={{ color: getQuadrantColor(snap.prevQuad, palette) }}>
                          {QUADRANT_LABELS[locale][snap.prevQuad] ?? snap.prevQuad}
                        </span>
                        {" → "}
                        <span style={{ color: quadColor }}>
                          {QUADRANT_LABELS[locale][snap.quadrant] ?? snap.quadrant}
                        </span>
                      </span>
                    ) : (
                      <span className="text-[var(--text-muted)]">{tx.steadyLabel}</span>
                    )}
                  </td>
                  <td className="atlas-num-col px-1.5 py-2.5 text-[var(--text-primary)]">
                    {(snap?.rsRatio ?? sec.rs_ratio).toFixed(2)}
                  </td>
                  <td className="atlas-num-col px-1.5 py-2.5 text-[var(--text-primary)]">
                    {(snap?.rsMomentum ?? sec.rs_momentum).toFixed(2)}
                  </td>
                  <td className={`atlas-num-col px-1.5 py-2.5 font-medium ${pctTone(sec.rel_1m_pct)}`}>
                    {formatSignedPct(sec.rel_1m_pct, 1)}
                  </td>
                  <td className={`atlas-num-col px-1.5 py-2.5 font-medium ${pctTone(sec.rel_3m_pct)}`}>
                    {formatSignedPct(sec.rel_3m_pct, 1)}
                  </td>
                  <td className={`atlas-num-col px-1.5 py-2.5 font-medium ${pctTone(sec.rel_ytd_pct)}`}>
                    {formatSignedPct(sec.rel_ytd_pct, 1)}
                  </td>
                  {onAddToPortfolio && (
                    <td className="whitespace-nowrap py-2 pl-1.5 text-right">
                      <button
                        type="button"
                        aria-label={`${tx.addToPortfolio} ${sec.ticker}`}
                        title={tx.addToPortfolio}
                        onClick={(e) => {
                          e.stopPropagation();
                          onAddToPortfolio(sec.ticker);
                        }}
                        className="inline-flex items-center gap-0.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2 py-0.5 text-[13px] font-medium text-[var(--accent)] transition-colors duration-150 hover:border-[var(--accent)] hover:bg-[var(--bg-elevated)]"
                      >
                        <Plus className="h-3 w-3" strokeWidth={2} />
                        <span>{tx.colAction}</span>
                      </button>
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
