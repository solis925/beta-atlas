"use client";

import { useMemo, useState } from "react";
import type {
  CustomSeriesRenderItemAPI,
  CustomSeriesRenderItemParams,
  EChartsOption,
} from "echarts";
import { ArrowDown, ArrowUp, FlaskConical } from "lucide-react";
import EChartBox from "../EChartBox";
import type { Locale } from "@/lib/i18n";
import { PORTFOLIO_EXTRA_TEXT } from "@/lib/i18nPortfolio";
import { safeZero, type AssetContributionItem, type PortfolioAnalysisResult } from "@/lib/riskEngine";
import {
  CHART_FONT_FAMILY,
  createBaseChartConfig,
  formatTooltipCard,
  getChartPalette,
  type ThemeMode,
} from "@/lib/theme";

interface PortfolioAttributionSectionProps {
  analysis: PortfolioAnalysisResult;
  locale: Locale;
  theme: ThemeMode;
  canWhatIfExclude: boolean;
  onWhatIfExclude: (ticker: string) => void;
}

type WaterfallMode = "cum" | "ann" | "dollar" | "maxDd";
type SortCol =
  | "ticker"
  | "targetWeightPct"
  | "avgWeightPct"
  | "standaloneCagrPct"
  | "cumReturnContribPct"
  | "annReturnContribPct"
  | "dollarPnlContrib"
  | "riskContribPct"
  | "returnToRiskRatio"
  | "maxDdContribPct";

function fmtUsdSigned(val: number): string {
  const clean = safeZero(val, 0);
  const sign = clean > 0 ? "+" : clean < 0 ? "-" : "";
  return `${sign}$${Math.abs(clean).toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
}

function fmtSigned(val: number, decimals: number = 2, suffix: string = "%"): string {
  const clean = safeZero(val, decimals);
  const sign = clean > 0 ? "+" : "";
  return `${sign}${clean.toFixed(decimals)}${suffix}`;
}

export default function PortfolioAttributionSection({
  analysis,
  locale,
  theme,
  canWhatIfExclude,
  onWhatIfExclude,
}: PortfolioAttributionSectionProps) {
  const [wfMode, setWfMode] = useState<WaterfallMode>("cum");
  const [sortCol, setSortCol] = useState<SortCol>("cumReturnContribPct");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");

  const tx = PORTFOLIO_EXTRA_TEXT[locale];
  const palette = useMemo(() => getChartPalette(theme), [theme]);
  const items = analysis.assetContributions;

  const grossMaxDdTotal = useMemo(
    () => safeZero(items.reduce((acc, it) => acc + it.maxDdContribPct, 0), 2),
    [items]
  );

  const toggleSort = (col: SortCol) => {
    if (sortCol === col) {
      setSortDir((d) => (d === "desc" ? "asc" : "desc"));
    } else {
      setSortCol(col);
      setSortDir(col === "ticker" ? "asc" : "desc");
    }
  };

  const sortedItems = useMemo(() => {
    const dir = sortDir === "asc" ? 1 : -1;
    return [...items].sort((a, b) => {
      if (sortCol === "ticker") return a.ticker.localeCompare(b.ticker) * dir;
      const av = a[sortCol] ?? -Infinity;
      const bv = b[sortCol] ?? -Infinity;
      return (Number(av) - Number(bv)) * dir;
    });
  }, [items, sortCol, sortDir]);

  const waterfallOption: EChartsOption = useMemo(() => {
    if (items.length === 0) return {};
    const base = createBaseChartConfig(theme, { trigger: "axis", axisPointerType: "shadow" });
    const getVal = (it: AssetContributionItem): number => {
      if (wfMode === "cum") return it.cumReturnContribPct;
      if (wfMode === "ann") return it.annReturnContribPct;
      if (wfMode === "dollar") return it.dollarPnlContrib;
      return it.maxDdContribPct;
    };
    const totalVal =
      wfMode === "cum"
        ? analysis.grossTotalReturnPct
        : wfMode === "ann"
          ? analysis.grossCagrPct
          : wfMode === "dollar"
            ? analysis.grossDollarGainUsd
            : grossMaxDdTotal;

    const ordered = [...items].sort((a, b) =>
      wfMode === "maxDd" ? getVal(a) - getVal(b) : getVal(b) - getVal(a)
    );

    const categories = [...ordered.map((it) => it.ticker), tx.attribTotalRow];
    // [catIdx, startVal, endVal, deltaVal, isTotal(0|1)]
    const dataRows: [number, number, number, number, number][] = [];
    let running = 0;
    ordered.forEach((it, idx) => {
      const v = safeZero(getVal(it), wfMode === "dollar" ? 2 : 3);
      const next = running + v;
      dataRows.push([idx, running, next, v, 0]);
      running = next;
    });
    const cleanTotal = safeZero(totalVal, wfMode === "dollar" ? 2 : 3);
    dataRows.push([ordered.length, 0, cleanTotal, cleanTotal, 1]);

    const fmtVal = (v: number) =>
      wfMode === "dollar" ? fmtUsdSigned(v) : fmtSigned(v, 2, " pp");

    return {
      ...base,
      legend: undefined,
      tooltip: {
        ...base.tooltip,
        formatter: (params: unknown) => {
          const list = params as Array<{ data?: [number, number, number, number, number] }>;
          const row = list?.[0]?.data;
          if (!row) return "";
          const [idx, , endVal, delta, isTotal] = row;
          const title = categories[idx] ?? "";
          const color = isTotal
            ? palette.accent
            : delta >= 0
              ? palette.positive
              : palette.negative;
          return formatTooltipCard(
            title,
            [
              {
                label: isTotal ? tx.attribTotalRow : wfMode === "maxDd" ? tx.attribColMaxDdContrib : tx.attribTitle,
                value: fmtVal(delta),
                color,
                bold: true,
              },
              ...(isTotal
                ? []
                : [{ label: tx.attribTotalRow, value: fmtVal(endVal), color: palette.textSecondary }]),
            ],
            theme
          );
        },
      },
      grid: { left: wfMode === "dollar" ? 68 : 58, right: 20, top: 24, bottom: 32 },
      xAxis: {
        type: "category",
        data: categories,
        axisLine: { lineStyle: { color: palette.axisLine } },
        axisLabel: { color: palette.text, fontSize: 12, fontFamily: CHART_FONT_FAMILY, interval: 0 },
      },
      yAxis: {
        type: "value",
        scale: false,
        splitLine: { lineStyle: { color: palette.gridLine } },
        axisLabel: {
          color: palette.textMuted,
          fontSize: 12,
          fontFamily: CHART_FONT_FAMILY,
          formatter: (v: number) =>
            wfMode === "dollar"
              ? `${v < 0 ? "-" : ""}$${Math.abs(v) >= 1000 ? `${(Math.abs(v) / 1000).toFixed(0)}k` : Math.abs(v).toFixed(0)}`
              : `${v}%`,
        },
      },
      series: [
        {
          type: "custom",
          name: tx.attribTitle,
          encode: { x: 0, y: [1, 2] },
          renderItem: (
            _params: CustomSeriesRenderItemParams,
            api: CustomSeriesRenderItemAPI
          ) => {
            const xIdx = Number(api.value(0));
            const startV = Number(api.value(1));
            const endV = Number(api.value(2));
            const deltaV = Number(api.value(3));
            const isTotal = Number(api.value(4)) === 1;
            const pStart = api.coord([xIdx, startV]);
            const pEnd = api.coord([xIdx, endV]);
            const catSize = api.size ? (api.size([1, 0]) as number[])[0] : 40;
            const width = Math.max(12, Math.min(40, catSize * 0.56));
            const yTop = Math.min(pStart[1], pEnd[1]);
            const height = Math.max(2, Math.abs(pEnd[1] - pStart[1]));
            const fill = isTotal
              ? palette.accent
              : deltaV >= 0
                ? palette.positive
                : palette.negative;
            return {
              type: "rect",
              shape: { x: pStart[0] - width / 2, y: yTop, width, height, r: 3 },
              style: { fill },
            };
          },
          data: dataRows,
        },
      ],
    };
  }, [items, wfMode, analysis.grossTotalReturnPct, analysis.grossCagrPct, analysis.grossDollarGainUsd, grossMaxDdTotal, palette, theme, tx]);

  const compareOption: EChartsOption = useMemo(() => {
    if (items.length === 0) return {};
    const base = createBaseChartConfig(theme, { trigger: "axis", axisPointerType: "shadow" });
    const tickers = items.map((it) => it.ticker);
    const hasRetShare = items.some((it) => it.returnSharePct !== null);
    return {
      ...base,
      color: [palette.accent, palette.positive, palette.warning],
      tooltip: {
        ...base.tooltip,
        formatter: (params: unknown) => {
          const list = params as Array<{ seriesName: string; data?: number | null; color?: string; axisValue?: string }>;
          if (!list?.length) return "";
          return formatTooltipCard(
            String(list[0].axisValue ?? ""),
            list.map((p) => ({
              label: p.seriesName,
              value:
                typeof p.data === "number" && Number.isFinite(p.data)
                  ? `${safeZero(p.data, 1).toFixed(1)}%`
                  : "—",
              color: p.color,
              bold: true,
            })),
            theme
          );
        },
      },
      grid: { left: 50, right: 16, top: 38, bottom: 32 },
      xAxis: {
        type: "category",
        data: tickers,
        axisLine: { lineStyle: { color: palette.axisLine } },
        axisLabel: { color: palette.text, fontSize: 12, fontFamily: CHART_FONT_FAMILY, interval: 0 },
      },
      yAxis: {
        type: "value",
        splitLine: { lineStyle: { color: palette.gridLine } },
        axisLabel: { color: palette.textMuted, fontSize: 12, fontFamily: CHART_FONT_FAMILY, formatter: "{value}%" },
      },
      series: [
        {
          name: tx.attribLegendWeight,
          type: "bar",
          barMaxWidth: 22,
          barGap: "16%",
          data: items.map((it) => safeZero(it.avgWeightPct, 1)),
          itemStyle: { color: palette.accent, borderRadius: [3, 3, 0, 0] },
        },
        ...(hasRetShare
          ? [
              {
                name: tx.attribLegendReturn,
                type: "bar" as const,
                barMaxWidth: 22,
                data: items.map((it) => (it.returnSharePct !== null ? safeZero(it.returnSharePct, 1) : null)),
                itemStyle: { color: palette.positive, borderRadius: [3, 3, 0, 0] },
              },
            ]
          : []),
        {
          name: tx.attribLegendRisk,
          type: "bar",
          barMaxWidth: 22,
          data: items.map((it) => safeZero(it.riskContribPct, 1)),
          itemStyle: { color: palette.warning, borderRadius: [3, 3, 0, 0] },
        },
      ],
    };
  }, [items, palette, theme, tx]);

  const modeButtons: { id: WaterfallMode; label: string }[] = [
    { id: "cum", label: tx.attribModeCum },
    { id: "ann", label: tx.attribModeAnn },
    { id: "dollar", label: tx.attribModeDollar },
    { id: "maxDd", label: tx.attribModeMaxDd },
  ];

  const whatIfLabel =
    locale === "zh-TW" ? "剔除試算" : locale === "zh-CN" ? "剔除试算" : "What-if";
  const whatIfTitle = (tk: string) =>
    locale === "zh-TW"
      ? `鎖定目前快照並模擬剔除 ${tk}`
      : locale === "zh-CN"
        ? `锁定当前快照并模拟剔除 ${tk}`
        : `Pin snapshot & simulate excluding ${tk}`;

  const renderSortHeader = (col: SortCol, label: string, alignLeft = false) => {
    const active = sortCol === col;
    return (
      <th
        aria-sort={active ? (sortDir === "asc" ? "ascending" : "descending") : "none"}
        className={`py-2 px-2 font-medium whitespace-nowrap ${alignLeft ? "text-left pl-0" : "atlas-num-col"}`}
      >
        <button
          type="button"
          onClick={() => toggleSort(col)}
          className={`inline-flex items-center gap-1 transition-colors duration-150 hover:text-[var(--text-primary)] ${
            active ? "text-[var(--text-primary)]" : ""
          }`}
        >
          <span>{label}</span>
          {active &&
            (sortDir === "asc" ? (
              <ArrowUp className="h-3 w-3 shrink-0" />
            ) : (
              <ArrowDown className="h-3 w-3 shrink-0" />
            ))}
        </button>
      </th>
    );
  };

  return (
    <section id="portfolio-attribution" className="scroll-mt-24 space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Carino 4-Mode Waterfall */}
        <div className="atlas-card p-5 lg:col-span-7">
          <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="text-base font-semibold text-[var(--text-primary)]">{tx.attribTitle}</h3>
              <p className="text-[13px] text-[var(--text-secondary)]">{tx.attribSub}</p>
            </div>
            <div
              role="group"
              aria-label={tx.attribTitle}
              className="atlas-no-print inline-flex flex-wrap rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-0.5"
            >
              {modeButtons.map((b) => {
                const active = wfMode === b.id;
                return (
                  <button
                    key={b.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setWfMode(b.id)}
                    className={`rounded-md px-2.5 py-1 text-[12px] font-medium transition-colors duration-150 ${
                      active
                        ? "atlas-tab-active"
                        : "border border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    {b.label}
                  </button>
                );
              })}
            </div>
          </div>
          <EChartBox
            option={waterfallOption}
            height={295}
            theme={theme}
            exportName={`beta-atlas-attribution-waterfall-${wfMode}`}
            exportLabel={tx.exportPngLabel}
          />
          <p className="mt-2 text-[12px] text-[var(--text-muted)]">
            {wfMode === "maxDd" ? tx.attribMaxDdNote : tx.attribCarinoNote}
          </p>
        </div>

        {/* Right: Weight vs Return vs Risk 3-Bar Comparison */}
        <div className="atlas-card p-5 lg:col-span-5">
          <div className="mb-3">
            <h3 className="text-base font-semibold text-[var(--text-primary)]">
              {tx.attribCompareTitle}
            </h3>
            <p className="text-[13px] text-[var(--text-secondary)]">{tx.attribCompareSub}</p>
          </div>
          <EChartBox
            option={compareOption}
            height={295}
            theme={theme}
            exportName="beta-atlas-weight-return-risk"
            exportLabel={tx.exportPngLabel}
          />
        </div>
      </div>

      {/* Sortable Detailed Attribution Table */}
      <div className="atlas-card p-5">
        <div className="atlas-scroll-fade">
          <table className="w-full border-collapse text-left text-[13px]">
            <thead>
              <tr className="border-b border-[var(--border-subtle)] text-[var(--text-secondary)]">
                {renderSortHeader("ticker", tx.attribColTicker, true)}
                {renderSortHeader("targetWeightPct", tx.attribColTargetW)}
                {renderSortHeader("avgWeightPct", tx.attribColAvgW)}
                {renderSortHeader("standaloneCagrPct", tx.attribColStandaloneCagr)}
                {renderSortHeader("cumReturnContribPct", tx.attribColCumContrib)}
                {renderSortHeader("annReturnContribPct", tx.attribColAnnContrib)}
                {renderSortHeader("dollarPnlContrib", tx.attribColDollarPnl)}
                {renderSortHeader("riskContribPct", tx.attribColRiskContrib)}
                {renderSortHeader("returnToRiskRatio", tx.attribColEfficiency)}
                {renderSortHeader("maxDdContribPct", tx.attribColMaxDdContrib)}
                <th className="atlas-no-print py-2 pl-2 text-right font-medium">{whatIfLabel}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {sortedItems.map((it) => (
                <tr key={it.ticker} className="hover:bg-[var(--bg-subtle)]/50">
                  <td className="py-2 pr-2 font-semibold text-[var(--text-primary)]">{it.ticker}</td>
                  <td className="atlas-num-col px-2 py-2 text-[var(--text-secondary)]">
                    {safeZero(it.targetWeightPct, 1).toFixed(1)}%
                  </td>
                  <td className="atlas-num-col px-2 py-2 text-[var(--text-secondary)]">
                    {safeZero(it.avgWeightPct, 1).toFixed(1)}%
                  </td>
                  <td
                    className={`atlas-num-col px-2 py-2 ${
                      it.standaloneCagrPct >= 0 ? "text-[var(--positive)]" : "text-[var(--negative)]"
                    }`}
                  >
                    {fmtSigned(it.standaloneCagrPct, 2)}
                  </td>
                  <td
                    className={`atlas-num-col px-2 py-2 font-semibold ${
                      it.cumReturnContribPct >= 0 ? "text-[var(--positive)]" : "text-[var(--negative)]"
                    }`}
                  >
                    {fmtSigned(it.cumReturnContribPct, 2, " pp")}
                  </td>
                  <td
                    className={`atlas-num-col px-2 py-2 font-medium ${
                      it.annReturnContribPct >= 0 ? "text-[var(--positive)]" : "text-[var(--negative)]"
                    }`}
                  >
                    {fmtSigned(it.annReturnContribPct, 2, " pp")}
                  </td>
                  <td
                    className={`atlas-num-col px-2 py-2 font-medium ${
                      it.dollarPnlContrib >= 0 ? "text-[var(--positive)]" : "text-[var(--negative)]"
                    }`}
                  >
                    {fmtUsdSigned(it.dollarPnlContrib)}
                  </td>
                  <td className="atlas-num-col px-2 py-2 text-[var(--warning)]">
                    {safeZero(it.riskContribPct, 1).toFixed(1)}%
                  </td>
                  <td className="atlas-num-col px-2 py-2 text-[var(--text-primary)]">
                    {it.returnToRiskRatio !== null ? `${safeZero(it.returnToRiskRatio, 2).toFixed(2)}×` : "—"}
                  </td>
                  <td
                    className={`atlas-num-col px-2 py-2 font-medium ${
                      it.maxDdContribPct > 0
                        ? "text-[var(--positive)]"
                        : it.maxDdContribPct < 0
                          ? "text-[var(--negative)]"
                          : "text-[var(--text-muted)]"
                    }`}
                  >
                    {fmtSigned(it.maxDdContribPct, 2, " pp")}
                  </td>
                  <td className="atlas-no-print py-2 pl-2 text-right">
                    <button
                      type="button"
                      disabled={!canWhatIfExclude}
                      title={whatIfTitle(it.ticker)}
                      onClick={() => onWhatIfExclude(it.ticker)}
                      className="inline-flex items-center gap-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-secondary)] transition-colors duration-150 hover:border-[var(--accent)] hover:text-[var(--accent)] disabled:opacity-35"
                    >
                      <FlaskConical className="h-3 w-3" />
                      {whatIfLabel}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-[var(--border-strong)] bg-[var(--bg-subtle)]/40 font-semibold">
                <td className="py-2.5 pr-2 text-[var(--text-primary)]">{tx.attribTotalRow}</td>
                <td className="atlas-num-col px-2 py-2.5 text-[var(--text-primary)]">100.0%</td>
                <td className="atlas-num-col px-2 py-2.5 text-[var(--text-primary)]">100.0%</td>
                <td className="atlas-num-col px-2 py-2.5 text-[var(--text-muted)]">—</td>
                <td className="atlas-num-col px-2 py-2.5 text-[var(--accent)]">
                  {fmtSigned(analysis.grossTotalReturnPct, 2, " pp")}
                </td>
                <td className="atlas-num-col px-2 py-2.5 text-[var(--accent)]">
                  {fmtSigned(analysis.grossCagrPct, 2, " pp")}
                </td>
                <td className="atlas-num-col px-2 py-2.5 text-[var(--accent)]">
                  {fmtUsdSigned(analysis.grossDollarGainUsd)}
                </td>
                <td className="atlas-num-col px-2 py-2.5 text-[var(--warning)]">100.0%</td>
                <td className="atlas-num-col px-2 py-2.5 text-[var(--text-muted)]">—</td>
                <td className="atlas-num-col px-2 py-2.5 text-[var(--negative)]">
                  {fmtSigned(grossMaxDdTotal, 2, " pp")}
                </td>
                <td className="atlas-no-print py-2.5 pl-2" />
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </section>
  );
}
