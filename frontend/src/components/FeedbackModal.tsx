"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Check, Copy, ExternalLink, MessageSquarePlus, Sparkles, X } from "lucide-react";
import type { Locale } from "@/lib/i18n";
import type { ThemeMode } from "@/lib/theme";

export type FeedbackCategory = "feature" | "ticker" | "data" | "bug" | "ux";

export interface FeedbackContext {
  activeTab: string;
  theme: ThemeMode;
  latestTradingDay?: string;
  dataSpan?: string;
}

export interface FeedbackModalProps {
  open: boolean;
  onClose: () => void;
  locale: Locale;
  context: FeedbackContext;
  initialCategory?: FeedbackCategory;
  initialTitle?: string;
}

interface FeedbackCopy {
  dialogTitle: string;
  dialogSub: string;
  closeAria: string;
  categoryLabel: string;
  categories: Record<FeedbackCategory, { label: string; hint: string; titlePlaceholder: string; bodyPlaceholder: string }>;
  titleLabel: string;
  bodyLabel: string;
  charsUnit: string;
  includeContextLabel: string;
  contextPreviewPrefix: string;
  requiredError: string;
  submitGithubBtn: string;
  submittedNotice: string;
  copyBtn: string;
  copiedBtn: string;
  copyFailNotice: string;
  noPersonalNote: string;
}

const GITHUB_NEW_ISSUE_BASE = "https://github.com/solis925/beta-atlas/issues/new";

const CATEGORY_LABELS_MAP: Record<FeedbackCategory, string> = {
  feature: "enhancement",
  ticker: "ticker-request",
  data: "data-quality",
  bug: "bug",
  ux: "ux",
};

const CATEGORY_PREFIX: Record<FeedbackCategory, string> = {
  feature: "[Feature]",
  ticker: "[Ticker Request]",
  data: "[Data]",
  bug: "[Bug]",
  ux: "[UX]",
};

const COPY: Record<Locale, FeedbackCopy> = {
  "zh-TW": {
    dialogTitle: "意見回饋與標的許願",
    dialogSub: "協助 BetaAtlas 變得更準確、更順手；可直接透過 GitHub Issue 送出或複製內容。",
    closeAria: "關閉意見回饋視窗",
    categoryLabel: "回饋類型",
    categories: {
      ticker: {
        label: "新增 ETF / 個股許願",
        hint: "例如美股成長 SCHG、納指低費率 QQQM 或銅礦主題 COPX 等公開標的",
        titlePlaceholder: "例：希望加入 SCHG / QQQM / COPX 等 ETF",
        bodyPlaceholder: "請填寫期望加入的代號（Ticker）、市場類別與分析用途…",
      },
      feature: {
        label: "功能建議",
        hint: "新分析圖表、量化指標或匯出格式",
        titlePlaceholder: "例：希望在組合實驗室加入目標配置再平衡試算",
        bodyPlaceholder: "請描述您的使用情境、痛點與理想呈現方式…",
      },
      data: {
        label: "數據或指標回報",
        hint: "報價異常、起始日或指標口徑疑問",
        titlePlaceholder: "例：某標的歷史區間或 RSI 數值異常",
        bodyPlaceholder: "請註明標的代號、對應分頁、基準日與觀察到的數值…",
      },
      bug: {
        label: "Bug 錯誤",
        hint: "操作無反應、畫面異常或匯出失敗",
        titlePlaceholder: "例：特定操作順序下圖表未更新",
        bodyPlaceholder: "請簡述操作步驟、預期行為與實際狀況…",
      },
      ux: {
        label: "體驗與設計",
        hint: "版面排版、行動端操作或圖表可讀性",
        titlePlaceholder: "例：手機版表格欄位切換建議",
        bodyPlaceholder: "請分享哪一處視覺或操作流程可進一步優化…",
      },
    },
    titleLabel: "主題摘要",
    bodyLabel: "詳細說明",
    charsUnit: "字",
    includeContextLabel: "附帶當前頁面技術上下文（分頁、語系、主題、資料基準日，不含個人資料）",
    contextPreviewPrefix: "附帶上下文：",
    requiredError: "請至少填寫主題摘要或詳細說明後再送出。",
    submitGithubBtn: "開啟 GitHub Issue 送出",
    submittedNotice: "已於新分頁開啟預填完成的 GitHub Issue 表單。",
    copyBtn: "一鍵複製格式化回饋",
    copiedBtn: "已複製回饋內容",
    copyFailNotice: "無法存取剪貼簿，請手動選取複製或直接點選 GitHub 送出。",
    noPersonalNote: "零追蹤、零個資：所有表單內容僅於您的瀏覽器端即時組裝。",
  },
  "zh-CN": {
    dialogTitle: "意见反馈与标的许愿",
    dialogSub: "帮助 BetaAtlas 变得更准确、更顺手；可直接通过 GitHub Issue 提交或复制内容。",
    closeAria: "关闭意见反馈窗口",
    categoryLabel: "反馈类型",
    categories: {
      ticker: {
        label: "新增 ETF / 个股许愿",
        hint: "例如美股成长 SCHG、纳指低费率 QQQM 或铜矿主题 COPX 等公开标的",
        titlePlaceholder: "例：希望加入 SCHG / QQQM / COPX 等 ETF",
        bodyPlaceholder: "请填写期望加入的代码（Ticker）、资产类别与分析用途…",
      },
      feature: {
        label: "功能建议",
        hint: "新分析图表、量化指标或导出格式",
        titlePlaceholder: "例：希望在组合实验室加入目标配置再平衡测算",
        bodyPlaceholder: "请描述您的使用场景、痛点与理想呈现方式…",
      },
      data: {
        label: "数据或指标回报",
        hint: "行情异常、起始日或指标口径疑问",
        titlePlaceholder: "例：某标的历史区间或 RSI 数值异常",
        bodyPlaceholder: "请注明标的代码、对应标签页、基准日与观察到的数值…",
      },
      bug: {
        label: "Bug 错误",
        hint: "操作无响应、界面异常或导出失败",
        titlePlaceholder: "例：特定操作顺序下图表未更新",
        bodyPlaceholder: "请简述复现步骤、预期行为与实际表现…",
      },
      ux: {
        label: "体验与设计",
        hint: "版面排版、移动端操作或图表可读性",
        titlePlaceholder: "例：移动端表格字段切换建议",
        bodyPlaceholder: "请分享哪一处视觉或交互流程可进一步优化…",
      },
    },
    titleLabel: "主题摘要",
    bodyLabel: "详细说明",
    charsUnit: "字",
    includeContextLabel: "附带当前页面技术上下文（标签页、语言、主题、数据基准日，不含个人隐私）",
    contextPreviewPrefix: "附带上下文：",
    requiredError: "请至少填写主题摘要或详细说明后再提交。",
    submitGithubBtn: "打开 GitHub Issue 提交",
    submittedNotice: "已在新标签页打开预填完成的 GitHub Issue 表单。",
    copyBtn: "一键复制格式化反馈",
    copiedBtn: "已复制反馈内容",
    copyFailNotice: "无法访问剪贴板，请手动复制或直接点击 GitHub 提交。",
    noPersonalNote: "零追踪、零隐私收集：所有表单内容仅在浏览器端实时组装。",
  },
  en: {
    dialogTitle: "Feedback & Ticker Request",
    dialogSub: "Help shape BetaAtlas — submit a prefilled GitHub Issue or copy formatted feedback.",
    closeAria: "Close feedback modal",
    categoryLabel: "Category",
    categories: {
      ticker: {
        label: "Request ETF / Stock",
        hint: "e.g. SCHG US growth, QQQM Nasdaq-100, or COPX copper miners ETF",
        titlePlaceholder: "e.g. Add SCHG / QQQM / COPX to universe",
        bodyPlaceholder: "Share the ticker symbol, asset category, and how you plan to analyze it...",
      },
      feature: {
        label: "Feature Request",
        hint: "New analytics, charts, or export workflows",
        titlePlaceholder: "e.g. Add custom benchmark blend in Portfolio Lab",
        bodyPlaceholder: "Describe your workflow, goal, and ideal output...",
      },
      data: {
        label: "Data / Metric Report",
        hint: "Price history gap, start date, or formula discrepancy",
        titlePlaceholder: "e.g. Unexpected RSI or history range for a ticker",
        bodyPlaceholder: "Include the ticker, tab, as-of date, and observed vs. expected values...",
      },
      bug: {
        label: "Bug Report",
        hint: "Broken control, layout issue, or failed export",
        titlePlaceholder: "e.g. Chart fails to refresh after changing setting",
        bodyPlaceholder: "Steps to reproduce, expected behavior, and actual result...",
      },
      ux: {
        label: "UX & Design",
        hint: "Layout clarity, mobile ergonomics, or chart legibility",
        titlePlaceholder: "e.g. Improve table column spacing on narrow screens",
        bodyPlaceholder: "Tell us which screen or interaction could feel cleaner...",
      },
    },
    titleLabel: "Summary",
    bodyLabel: "Details",
    charsUnit: "chars",
    includeContextLabel: "Attach page technical context (tab, locale, theme, data date — no personal data)",
    contextPreviewPrefix: "Context:",
    requiredError: "Please enter a summary or details before submitting.",
    submitGithubBtn: "Open GitHub Issue",
    submittedNotice: "Opened a prefilled GitHub Issue in a new tab.",
    copyBtn: "Copy formatted feedback",
    copiedBtn: "Copied to clipboard",
    copyFailNotice: "Clipboard access was blocked. Please use Open GitHub Issue directly.",
    noPersonalNote: "Privacy-first: formatted strictly client-side with zero personal data.",
  },
};

const CATEGORY_ORDER: FeedbackCategory[] = ["ticker", "feature", "data", "bug", "ux"];

export default function FeedbackModal(props: FeedbackModalProps) {
  if (!props.open) return null;
  return <FeedbackModalBody {...props} />;
}

async function copyTextWithFallback(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback to textarea copy below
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

function FeedbackModalBody({
  onClose,
  locale,
  context,
  initialCategory = "ticker",
  initialTitle = "",
}: Omit<FeedbackModalProps, "open">) {
  const [category, setCategory] = useState<FeedbackCategory>(initialCategory);
  const [title, setTitle] = useState(initialTitle);
  const [body, setBody] = useState("");
  const [includeContext, setIncludeContext] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const dialogRef = useRef<HTMLDivElement | null>(null);
  const titleInputRef = useRef<HTMLInputElement | null>(null);
  const prevFocusRef = useRef<HTMLElement | null>(null);
  const headingId = useId();
  const titleFieldId = useId();
  const bodyFieldId = useId();

  const copy = COPY[locale];
  const catCopy = copy.categories[category];

  useEffect(() => {
    setCategory(initialCategory);
  }, [initialCategory]);

  useEffect(() => {
    setTitle(initialTitle);
  }, [initialTitle]);

  useEffect(() => {
    prevFocusRef.current = document.activeElement as HTMLElement | null;
    const raf = window.requestAnimationFrame(() => titleInputRef.current?.focus());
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
        'button:not([disabled]), [href], input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'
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

  const contextLine = useMemo(() => {
    const parts = [
      `Tab: ${context.activeTab}`,
      `Locale: ${locale}`,
      `Theme: ${context.theme}`,
      context.latestTradingDay ? `As-Of: ${context.latestTradingDay}` : null,
      context.dataSpan ? `Span: ${context.dataSpan}` : null,
    ].filter(Boolean);
    return parts.join(" | ");
  }, [context.activeTab, context.dataSpan, context.latestTradingDay, context.theme, locale]);

  const buildFormattedIssue = () => {
    const cleanTitle = title.trim();
    const cleanBody = body.trim();
    const fullTitle = `${CATEGORY_PREFIX[category]} ${cleanTitle || catCopy.label}`;
    const sections = [
      `### Category\n${catCopy.label} (\`${category}\`)`,
      `### Details\n${cleanBody || cleanTitle}`,
    ];
    if (includeContext) {
      sections.push(`### Technical Context\n- ${contextLine}`);
    }
    return {
      fullTitle,
      markdown: sections.join("\n\n"),
    };
  };

  const validate = () => {
    if (!title.trim() && !body.trim()) {
      setErrorMsg(copy.requiredError);
      setStatusMsg(null);
      titleInputRef.current?.focus();
      return false;
    }
    setErrorMsg(null);
    return true;
  };

  const handleOpenGithub = () => {
    if (!validate()) return;
    const { fullTitle, markdown } = buildFormattedIssue();
    const params = new URLSearchParams({
      title: fullTitle,
      labels: CATEGORY_LABELS_MAP[category],
      body: markdown,
    });
    const url = `${GITHUB_NEW_ISSUE_BASE}?${params.toString()}`;
    window.open(url, "_blank", "noopener,noreferrer");
    setStatusMsg(copy.submittedNotice);
  };

  const handleCopyFormatted = async () => {
    if (!validate()) return;
    const { fullTitle, markdown } = buildFormattedIssue();
    const ok = await copyTextWithFallback(`# ${fullTitle}\n\n${markdown}`);
    if (ok) {
      setCopied(true);
      setStatusMsg(copy.copiedBtn);
      window.setTimeout(() => setCopied(false), 1800);
    } else {
      setErrorMsg(copy.copyFailNotice);
    }
  };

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
        className="atlas-card atlas-view-enter w-full max-w-xl overflow-hidden border-[var(--border-strong)] shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[var(--border-subtle)] px-5 py-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <MessageSquarePlus className="h-4 w-4 shrink-0 text-[var(--accent)]" strokeWidth={1.8} />
              <h2 id={headingId} className="text-base font-semibold text-[var(--text-primary)]">
                {copy.dialogTitle}
              </h2>
            </div>
            <p className="mt-1 text-[13px] text-[var(--text-secondary)]">{copy.dialogSub}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={copy.closeAria}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] transition-colors duration-150 hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" strokeWidth={1.7} />
          </button>
        </div>

        {/* Form Body */}
        <div className="space-y-4 px-5 py-4">
          <div>
            <div className="mb-2 text-[13px] font-medium text-[var(--text-secondary)]">
              {copy.categoryLabel}
            </div>
            <div role="radiogroup" aria-label={copy.categoryLabel} className="flex flex-wrap gap-1.5">
              {CATEGORY_ORDER.map((id) => {
                const active = category === id;
                const isTicker = id === "ticker";
                return (
                  <button
                    key={id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => {
                      setCategory(id);
                      setErrorMsg(null);
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[13px] transition-colors duration-150 ${
                      active
                        ? "border-[var(--accent)] bg-[var(--accent-soft)] font-medium text-[var(--accent)]"
                        : "border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    {isTicker && <Sparkles className="h-3.5 w-3.5 shrink-0" strokeWidth={1.8} />}
                    <span>{copy.categories[id].label}</span>
                  </button>
                );
              })}
            </div>
            <p className="mt-1.5 text-[13px] text-[var(--text-muted)]">{catCopy.hint}</p>
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between text-[13px]">
              <label htmlFor={titleFieldId} className="font-medium text-[var(--text-secondary)]">
                {copy.titleLabel}
              </label>
              <span className="tabular-nums text-[var(--text-muted)]">
                {title.length}/120 {copy.charsUnit}
              </span>
            </div>
            <input
              id={titleFieldId}
              ref={titleInputRef}
              type="text"
              maxLength={120}
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (errorMsg) setErrorMsg(null);
              }}
              placeholder={catCopy.titlePlaceholder}
              className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-3 py-2 text-[14px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] transition-colors duration-150 focus:border-[var(--accent)]"
            />
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between text-[13px]">
              <label htmlFor={bodyFieldId} className="font-medium text-[var(--text-secondary)]">
                {copy.bodyLabel}
              </label>
              <span className="tabular-nums text-[var(--text-muted)]">
                {body.length}/1500 {copy.charsUnit}
              </span>
            </div>
            <textarea
              id={bodyFieldId}
              rows={4}
              maxLength={1500}
              value={body}
              onChange={(e) => {
                setBody(e.target.value);
                if (errorMsg) setErrorMsg(null);
              }}
              placeholder={catCopy.bodyPlaceholder}
              className="w-full resize-y rounded-lg border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-3 py-2 text-[14px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] transition-colors duration-150 focus:border-[var(--accent)]"
            />
          </div>

          <div className="atlas-subpanel px-3 py-2.5 text-[13px]">
            <label className="flex cursor-pointer items-start gap-2.5 text-[var(--text-primary)]">
              <input
                type="checkbox"
                checked={includeContext}
                onChange={(e) => setIncludeContext(e.target.checked)}
                className="atlas-checkbox mt-0.5"
              />
              <span>{copy.includeContextLabel}</span>
            </label>
            {includeContext && (
              <p className="tabular-nums mt-1.5 pl-6 text-[13px] text-[var(--text-muted)]">
                {copy.contextPreviewPrefix} {contextLine}
              </p>
            )}
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="rounded-lg border border-[var(--negative)]/40 bg-[var(--negative)]/10 px-3 py-2 text-[13px] text-[var(--negative)]"
            >
              {errorMsg}
            </div>
          )}

          {statusMsg && !errorMsg && (
            <div
              role="status"
              aria-live="polite"
              className="rounded-lg border border-[var(--positive)]/40 bg-[var(--positive)]/10 px-3 py-2 text-[13px] text-[var(--positive)]"
            >
              {statusMsg}
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="space-y-2.5 border-t border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-5 py-3.5">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-end">
            <button
              type="button"
              onClick={handleCopyFormatted}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 py-2 text-[13px] font-medium text-[var(--text-primary)] transition-colors duration-150 hover:border-[var(--accent)] hover:text-[var(--accent)]"
            >
              {copied ? (
                <Check className="h-3.5 w-3.5 text-[var(--positive)]" />
              ) : (
                <Copy className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
              )}
              <span>{copied ? copy.copiedBtn : copy.copyBtn}</span>
            </button>
            <button
              type="button"
              onClick={handleOpenGithub}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[var(--accent)] bg-[var(--accent-soft)] px-4 py-2 text-[13px] font-semibold text-[var(--accent)] transition-colors duration-150 hover:bg-[var(--accent)] hover:text-[var(--bg-canvas)]"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>{copy.submitGithubBtn}</span>
            </button>
          </div>
          <p className="text-[13px] text-[var(--text-muted)]">{copy.noPersonalNote}</p>
        </div>
      </div>
    </div>
  );
}
