"use client";

import { useEffect, useId, useRef } from "react";
import { CalendarRange, Database, Info, MessageSquarePlus, X } from "lucide-react";
import type { Locale } from "@/lib/i18n";
import type { MetaPayload } from "@/lib/types";

export interface DataCoverageRange {
  start: string;
  end: string;
  count: number;
}

export interface DataCoverageRrgRange {
  start: string;
  end: string;
  weeks: number;
}

export interface DataCoveragePopoverProps {
  open: boolean;
  onClose: () => void;
  locale: Locale;
  meta: MetaPayload;
  sentimentDates?: DataCoverageRange;
  rrgDates?: DataCoverageRrgRange;
  assetsCount: number;
  onOpenFeedbackWithTicker?: () => void;
}

interface CoverageCopy {
  title: string;
  subtitle: string;
  closeAria: string;
  asOfLabel: string;
  updatedAtLabel: string;
  assetsUnit: string;
  colModule: string;
  colSpan: string;
  colSample: string;
  colSource: string;
  modPrices: string;
  modPricesSource: string;
  modSentiment: string;
  modSentimentSource: string;
  modRrg: string;
  modRrgSource: string;
  modCorr: string;
  modCorrSpan: string;
  modCorrSample: string;
  modCorrSource: string;
  yearsUnit: string;
  daysUnit: string;
  weeksUnit: string;
  lateListedTitle: string;
  lateListedBody: string;
  lateListedExamples: string;
  updateCadence: string;
  requestTickerCta: string;
}

const COVERAGE_COPY: Record<Locale, CoverageCopy> = {
  "zh-TW": {
    title: "數據覆蓋區間與來源說明",
    subtitle: "各分析模組所採用的公開行情範圍、樣本量與無前視對齊規範。",
    closeAria: "關閉數據覆蓋說明視窗",
    asOfLabel: "最新交易日",
    updatedAtLabel: "快照產出時間",
    assetsUnit: "檔公開標的",
    colModule: "分析模組",
    colSpan: "覆蓋時間區間",
    colSample: "樣本規模",
    colSource: "來源與頻率",
    modPrices: "全市場價格與回測矩陣",
    modPricesSource: "Yahoo Finance · 美股收盤日更",
    modSentiment: "CNN 恐慌與貪婪指數",
    modSentimentSource: "CNN Dataviz · 每日增量歸檔",
    modRrg: "11 大板塊 RRG 週線輪動",
    modRrgSource: "週線 JdK 標準化 · 對 SPY 基準",
    modCorr: "跨資產相關性體制矩陣",
    modCorrSpan: "60D 短期 / 20Y 全期 / VIX > 25",
    modCorrSample: "3 組體制對照",
    modCorrSource: "日報酬 Pearson 相關係數",
    yearsUnit: "年",
    daysUnit: "交易日",
    weeksUnit: "週",
    lateListedTitle: "晚上市標的與共同回測起始日說明",
    lateListedBody:
      "組合風險實驗室嚴格以所選持倉的「共同有效起始日」進行回測與危機壓力測試，絕不對尚未上市的資產做虛構回填或前視填充。",
    lateListedExamples:
      "代表例：DXJ (2006-06)、SCHD (2011)、XLRE (2015)、XLC (2018)、SGOV (2020)、IBIT (2024)；納入較晚上市標的時，系統會自動標示受限標的與實際有效視窗。",
    updateCadence: "排程：每個美股交易日收盤後（UTC 22:30）透過 GitHub Actions 自動抓取校驗並發布靜態快照。",
    requestTickerCta: "找不到想看的 ETF？立即許願",
  },
  "zh-CN": {
    title: "数据覆盖区间与来源说明",
    subtitle: "各分析模块所采用的公开行情范围、样本量与无前视对齐规范。",
    closeAria: "关闭数据覆盖说明窗口",
    asOfLabel: "最新交易日",
    updatedAtLabel: "快照产出时间",
    assetsUnit: "只公开标的",
    colModule: "分析模块",
    colSpan: "覆盖时间区间",
    colSample: "样本规模",
    colSource: "来源与频率",
    modPrices: "全市场价格与回测矩阵",
    modPricesSource: "Yahoo Finance · 美股收盘日更",
    modSentiment: "CNN 恐惧与贪婪指数",
    modSentimentSource: "CNN Dataviz · 每日增量归档",
    modRrg: "11 大板块 RRG 周线轮动",
    modRrgSource: "周线 JdK 标准化 · 对 SPY 基准",
    modCorr: "跨资产相关性体制矩阵",
    modCorrSpan: "60D 短期 / 20Y 全期 / VIX > 25",
    modCorrSample: "3 组体制对照",
    modCorrSource: "日回报 Pearson 相关系数",
    yearsUnit: "年",
    daysUnit: "交易日",
    weeksUnit: "周",
    lateListedTitle: "晚上市标的与共同回测起始日说明",
    lateListedBody:
      "组合风险实验室严格以所选持仓的“共同有效起始日”进行回测与危机压力测试，绝不对尚未上市的资产做虚构回填或前视填充。",
    lateListedExamples:
      "代表例：DXJ (2006-06)、SCHD (2011)、XLRE (2015)、XLC (2018)、SGOV (2020)、IBIT (2024)；纳入较晚上市标的时，系统会自动标示受限标的与实际有效窗口。",
    updateCadence: "调度：每个美股交易日收盘后（UTC 22:30）通过 GitHub Actions 自动抓取校验并发布静态快照。",
    requestTickerCta: "找不到想看的 ETF？立即许愿",
  },
  en: {
    title: "Data Coverage & Sources",
    subtitle: "Exact historical spans, sample counts, and zero-lookahead alignment across all modules.",
    closeAria: "Close data coverage dialog",
    asOfLabel: "Latest Trading Day",
    updatedAtLabel: "Snapshot Built",
    assetsUnit: "public assets",
    colModule: "Module",
    colSpan: "Historical Span",
    colSample: "Sample Size",
    colSource: "Source & Cadence",
    modPrices: "Market Price & Backtest Matrix",
    modPricesSource: "Yahoo Finance · Daily US close",
    modSentiment: "CNN Fear & Greed Index",
    modSentimentSource: "CNN Dataviz · Daily incremental archive",
    modRrg: "11-Sector Weekly RRG",
    modRrgSource: "Weekly JdK RS vs. SPY",
    modCorr: "Cross-Asset Correlation Regimes",
    modCorrSpan: "60D / Full 20Y / VIX > 25",
    modCorrSample: "3 regime views",
    modCorrSource: "Daily return Pearson r",
    yearsUnit: "yrs",
    daysUnit: "trading days",
    weeksUnit: "weeks",
    lateListedTitle: "Late-Listed Assets & Common Start Date",
    lateListedBody:
      "Portfolio Risk Lab strictly aligns every simulation and crisis stress test to the holdings' common valid start date — never backfilling pre-inception prices.",
    lateListedExamples:
      "Examples: DXJ (2006-06), SCHD (2011), XLRE (2015), XLC (2018), SGOV (2020), IBIT (2024). When a newer ETF limits the window, the lab flags the limiting ticker transparently.",
    updateCadence: "Schedule: automated via GitHub Actions on US trading days (22:30 UTC) with schema validation.",
    requestTickerCta: "Missing an ETF? Request it now",
  },
};

function computeYearSpan(start?: string, end?: string): string | null {
  if (!start || !end) return null;
  const s = Date.parse(`${start}T00:00:00Z`);
  const e = Date.parse(`${end}T00:00:00Z`);
  if (!Number.isFinite(s) || !Number.isFinite(e) || e <= s) return null;
  return ((e - s) / (365.25 * 86400 * 1000)).toFixed(1);
}

export default function DataCoveragePopover(props: DataCoveragePopoverProps) {
  if (!props.open) return null;
  return <DataCoverageBody {...props} />;
}

function DataCoverageBody({
  onClose,
  locale,
  meta,
  sentimentDates,
  rrgDates,
  assetsCount,
  onOpenFeedbackWithTicker,
}: Omit<DataCoveragePopoverProps, "open">) {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const prevFocusRef = useRef<HTMLElement | null>(null);
  const headingId = useId();
  const copy = COVERAGE_COPY[locale];

  useEffect(() => {
    prevFocusRef.current = document.activeElement as HTMLElement | null;
    const raf = window.requestAnimationFrame(() => closeBtnRef.current?.focus());
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener("keydown", onKey);
      const prev = prevFocusRef.current;
      if (prev && prev.isConnected && typeof prev.focus === "function") {
        prev.focus();
      }
    };
  }, [onClose]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "Tab" || !dialogRef.current) return;
    const focusable = Array.from(
      dialogRef.current.querySelectorAll<HTMLElement>(
        'button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])'
      )
    );
    if (focusable.length === 0) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    const active = document.activeElement as HTMLElement | null;
    if (e.shiftKey && (!active || active === first || !dialogRef.current.contains(active))) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && (!active || active === last || !dialogRef.current.contains(active))) {
      e.preventDefault();
      first.focus();
    }
  };

  const cov = meta.data_coverage;
  const priceStart = cov?.price_start_date ?? meta.history_start ?? "2006-01-03";
  const priceEnd = cov?.price_end_date ?? meta.latest_trading_day;
  const priceYears = computeYearSpan(priceStart, priceEnd);
  const priceDays = cov?.price_trading_days;

  const sentStart = cov?.sentiment_start_date ?? sentimentDates?.start ?? "—";
  const sentEnd = cov?.sentiment_end_date ?? sentimentDates?.end ?? meta.latest_trading_day;
  const sentCount = cov?.sentiment_days ?? sentimentDates?.count ?? meta.cnn_history_days;

  const rrgStart = cov?.rrg_start_date ?? rrgDates?.start ?? "—";
  const rrgEnd = cov?.rrg_end_date ?? rrgDates?.end ?? meta.latest_trading_day;
  const rrgWeeks = cov?.rrg_weeks ?? rrgDates?.weeks;

  const rows = [
    {
      module: copy.modPrices,
      span: `${priceStart} – ${priceEnd}`,
      sample: [
        priceYears ? `~${priceYears} ${copy.yearsUnit}` : null,
        priceDays ? `${priceDays.toLocaleString()} ${copy.daysUnit}` : null,
      ]
        .filter(Boolean)
        .join(" · ") || "—",
      source: copy.modPricesSource,
    },
    {
      module: copy.modSentiment,
      span: sentStart !== "—" ? `${sentStart} – ${sentEnd}` : sentEnd,
      sample: sentCount ? `${sentCount.toLocaleString()} ${copy.daysUnit}` : "—",
      source: copy.modSentimentSource,
    },
    {
      module: copy.modRrg,
      span: rrgStart !== "—" ? `${rrgStart} – ${rrgEnd}` : rrgEnd,
      sample: rrgWeeks ? `${rrgWeeks} ${copy.weeksUnit}` : "—",
      source: copy.modRrgSource,
    },
    {
      module: copy.modCorr,
      span: copy.modCorrSpan,
      sample: copy.modCorrSample,
      source: copy.modCorrSource,
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/55 px-4 py-[6vh] backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={headingId}
        onKeyDown={handleKeyDown}
        className="atlas-card atlas-view-enter w-full max-w-2xl overflow-hidden border-[var(--border-strong)] shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[var(--border-subtle)] px-5 py-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Database className="h-4 w-4 shrink-0 text-[var(--accent)]" strokeWidth={1.8} />
              <h2 id={headingId} className="text-base font-semibold text-[var(--text-primary)]">
                {copy.title}
              </h2>
            </div>
            <p className="mt-1 text-[13px] text-[var(--text-secondary)]">{copy.subtitle}</p>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label={copy.closeAria}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] transition-colors duration-150 hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" strokeWidth={1.7} />
          </button>
        </div>

        {/* Summary KPI Strip */}
        <div className="grid grid-cols-1 divide-y divide-[var(--border-subtle)] border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[13px] sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          <div className="px-4 py-3">
            <div className="text-[var(--text-muted)]">{copy.asOfLabel}</div>
            <div className="tabular-nums mt-0.5 font-semibold text-[var(--text-primary)]">
              {meta.latest_trading_day}
            </div>
          </div>
          <div className="px-4 py-3">
            <div className="text-[var(--text-muted)]">{copy.updatedAtLabel}</div>
            <div className="tabular-nums mt-0.5 font-semibold text-[var(--text-primary)]">
              {meta.generated_at_est || meta.generated_at_utc}
            </div>
          </div>
          <div className="px-4 py-3">
            <div className="text-[var(--text-muted)]">{copy.colSample}</div>
            <div className="tabular-nums mt-0.5 font-semibold text-[var(--accent)]">
              {assetsCount} {copy.assetsUnit}
            </div>
          </div>
        </div>

        {/* Module Coverage Table */}
        <div className="space-y-4 px-5 py-4">
          <div className="atlas-scroll-fade rounded-lg border border-[var(--border-subtle)]">
            <table className="w-full border-collapse text-left text-[13px]">
              <thead className="bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
                <tr className="border-b border-[var(--border-subtle)]">
                  <th className="whitespace-nowrap px-3 py-2 font-medium">{copy.colModule}</th>
                  <th className="whitespace-nowrap px-3 py-2 font-medium">{copy.colSpan}</th>
                  <th className="whitespace-nowrap px-3 py-2 text-right font-medium">{copy.colSample}</th>
                  <th className="whitespace-nowrap px-3 py-2 font-medium">{copy.colSource}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {rows.map((r) => (
                  <tr key={r.module}>
                    <td className="px-3 py-2.5 font-medium text-[var(--text-primary)]">
                      {r.module}
                    </td>
                    <td className="tabular-nums whitespace-nowrap px-3 py-2.5 text-[var(--text-primary)]">
                      {r.span}
                    </td>
                    <td className="atlas-num-col px-3 py-2.5 text-[var(--text-secondary)]">
                      {r.sample}
                    </td>
                    <td className="px-3 py-2.5 text-[var(--text-muted)]">{r.source}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Late-listed Assets Explanation */}
          <div className="atlas-subpanel space-y-1.5 p-3.5 text-[13px]">
            <div className="flex items-center gap-1.5 font-semibold text-[var(--text-primary)]">
              <Info className="h-4 w-4 shrink-0 text-[var(--accent)]" strokeWidth={1.8} />
              <span>{copy.lateListedTitle}</span>
            </div>
            <p className="text-[var(--text-secondary)]">{copy.lateListedBody}</p>
            <p className="tabular-nums text-[var(--text-muted)]">{copy.lateListedExamples}</p>
          </div>

          <div className="flex items-start gap-2 text-[13px] text-[var(--text-muted)]">
            <CalendarRange className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.6} />
            <span>{copy.updateCadence}</span>
          </div>
        </div>

        {/* Footer CTA */}
        {onOpenFeedbackWithTicker && (
          <div className="flex items-center justify-end border-t border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-5 py-3">
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenFeedbackWithTicker();
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--accent)]/60 bg-[var(--accent-soft)] px-3.5 py-1.5 text-[13px] font-medium text-[var(--accent)] transition-colors duration-150 hover:border-[var(--accent)]"
            >
              <MessageSquarePlus className="h-3.5 w-3.5" strokeWidth={1.8} />
              <span>{copy.requestTickerCta}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
