"use client";

import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import {
  Activity,
  Compass,
  Database,
  Globe,
  Layers,
  MessageSquarePlus,
  Moon,
  Plus,
  Search,
  Sparkles,
  Sun,
} from "lucide-react";
import {
  LOCALE_OPTIONS,
  PRESET_LABELS,
  TEXT,
  translateAssetName,
  type Locale,
} from "@/lib/i18n";
import type { FeedbackCategory } from "@/components/FeedbackModal";
import type { ThemeMode } from "@/lib/theme";

export type CommandTabId = "sentiment" | "sectors" | "portfolio";

export interface PaletteUniverseItem {
  ticker: string;
  name: string;
  category?: string;
}

export interface CommandPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  locale: Locale;
  theme: ThemeMode;
  activeTab: CommandTabId;
  universe: PaletteUniverseItem[];
  onSelectTab: (tab: CommandTabId) => void;
  onToggleTheme: (next: ThemeMode) => void;
  onSelectLocale: (locale: Locale) => void;
  onSelectPreset: (presetId: string) => void;
  onAddToPortfolio: (ticker: string) => void;
  onOpenFeedback?: (category?: FeedbackCategory, prefill?: string) => void;
  onOpenCoverage?: () => void;
}

interface PaletteCopy {
  dialogLabel: string;
  placeholder: string;
  empty: string;
  hintMove: string;
  hintRun: string;
  hintClose: string;
  groupNav: string;
  groupPresets: string;
  groupPrefs: string;
  groupAssets: string;
  switchDark: string;
  switchLight: string;
  langPrefix: string;
  addSuffix: string;
  openCoverage: string;
  openFeedback: string;
  requestMissingPrefix: string;
  requestMissingSuffix: string;
}

const PALETTE_COPY: Record<Locale, PaletteCopy> = {
  "zh-TW": {
    dialogLabel: "BetaAtlas 快速命令面板",
    placeholder: "搜尋分頁、組合預設、主題、語言或股票代號…",
    empty: "找不到符合的命令或標的",
    hintMove: "選取",
    hintRun: "執行",
    hintClose: "關閉",
    groupNav: "切換分頁",
    groupPresets: "經典組合預設",
    groupPrefs: "外觀與工具",
    groupAssets: "加入組合標的",
    switchDark: "切換為暗色終端主題 (Dark)",
    switchLight: "切換為淺色閱讀主題 (Light)",
    langPrefix: "語言：",
    addSuffix: "加入組合風險實驗室",
    openCoverage: "檢視資料覆蓋年份與來源 (D)",
    openFeedback: "意見回饋與新增 ETF 許願 (F)",
    requestMissingPrefix: "找不到「",
    requestMissingSuffix: "」？立即許願新增",
  },
  "zh-CN": {
    dialogLabel: "BetaAtlas 快速命令面板",
    placeholder: "搜索标签页、组合预设、主题、语言或股票代码…",
    empty: "找不到匹配的命令或标的",
    hintMove: "选取",
    hintRun: "执行",
    hintClose: "关闭",
    groupNav: "切换标签页",
    groupPresets: "经典组合预设",
    groupPrefs: "外观与工具",
    groupAssets: "加入组合标的",
    switchDark: "切换为暗色终端主题 (Dark)",
    switchLight: "切换为浅色阅读主题 (Light)",
    langPrefix: "语言：",
    addSuffix: "加入组合风险实验室",
    openCoverage: "查看数据覆盖年份与来源 (D)",
    openFeedback: "意见反馈与新增 ETF 许愿 (F)",
    requestMissingPrefix: "找不到“",
    requestMissingSuffix: "”？立即许愿新增",
  },
  en: {
    dialogLabel: "BetaAtlas command palette",
    placeholder: "Search tabs, presets, theme, language, or ticker...",
    empty: "No matching commands or assets",
    hintMove: "Navigate",
    hintRun: "Run",
    hintClose: "Close",
    groupNav: "Navigation",
    groupPresets: "Portfolio presets",
    groupPrefs: "Appearance & tools",
    groupAssets: "Add asset to portfolio",
    switchDark: "Switch to Dark theme",
    switchLight: "Switch to Light theme",
    langPrefix: "Language: ",
    addSuffix: "Add to Portfolio Lab",
    openCoverage: "Inspect data coverage & spans (D)",
    openFeedback: "Send feedback or request ETF (F)",
    requestMissingPrefix: 'Can’t find "',
    requestMissingSuffix: '"? Request this ticker',
  },
};

const PRESET_IDS = Object.keys(PRESET_LABELS["zh-TW"]);

function formatAssetsGroupTitle(locale: Locale, count: number): string {
  if (locale === "zh-TW") return `加入組合標的（${count} 檔）`;
  if (locale === "zh-CN") return `加入组合标的（${count} 只）`;
  return `Add to Portfolio (${count})`;
}

interface CommandItem {
  id: string;
  group: string;
  label: string;
  subtitle?: string;
  keywords: string;
  icon: ReactNode;
  badge?: string;
  onSelect: () => void;
}

export default function CommandPalette({
  open,
  onOpenChange,
  locale,
  theme,
  activeTab,
  universe,
  onSelectTab,
  onToggleTheme,
  onSelectLocale,
  onSelectPreset,
  onAddToPortfolio,
  onOpenFeedback,
  onOpenCoverage,
}: CommandPaletteProps) {
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const lastFocusedRef = useRef<HTMLElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);
  const listboxId = useId();
  const copy = PALETTE_COPY[locale];
  const navText = TEXT[locale].nav;

  // 全域 Cmd+K / Ctrl+K 開關與開啟狀態下的 Escape 監聽
  useEffect(() => {
    const onGlobalKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        onOpenChange(!open);
      } else if (open && e.key === "Escape") {
        e.preventDefault();
        onOpenChange(false);
      }
    };
    window.addEventListener("keydown", onGlobalKey);
    return () => window.removeEventListener("keydown", onGlobalKey);
  }, [open, onOpenChange]);

  // 開啟聚焦輸入框，關閉還原原焦點
  useEffect(() => {
    if (open) {
      lastFocusedRef.current = document.activeElement as HTMLElement | null;
      setQuery("");
      setActiveIndex(0);
      const id = window.requestAnimationFrame(() => inputRef.current?.focus());
      return () => window.cancelAnimationFrame(id);
    }
    if (lastFocusedRef.current) {
      const target = lastFocusedRef.current;
      lastFocusedRef.current = null;
      if (target.isConnected && typeof target.focus === "function") {
        target.focus();
      } else {
        const fallback = document.querySelector<HTMLElement>("header button, main");
        fallback?.focus();
      }
    }
  }, [open]);

  const items = useMemo<CommandItem[]>(() => {
    const navItems: CommandItem[] = [
      {
        id: "tab-sentiment",
        group: copy.groupNav,
        label: navText.sentiment,
        keywords: "sentiment fear greed scanner 情緒 恐慌 貪婪 情绪 恐惧 贪婪 雷达 雷達",
        icon: <Activity className="h-4 w-4" strokeWidth={1.6} />,
        badge: activeTab === "sentiment" ? "●" : undefined,
        onSelect: () => onSelectTab("sentiment"),
      },
      {
        id: "tab-sectors",
        group: copy.groupNav,
        label: navText.sectors,
        keywords: "sector rotation rrg 板塊 輪動 板块 轮动 标签页 分页",
        icon: <Compass className="h-4 w-4" strokeWidth={1.6} />,
        badge: activeTab === "sectors" ? "●" : undefined,
        onSelect: () => onSelectTab("sectors"),
      },
      {
        id: "tab-portfolio",
        group: copy.groupNav,
        label: navText.portfolio,
        keywords: "portfolio risk lab var 組合 風險 實驗室 组合 风险 实验室 回测 回測",
        icon: <Layers className="h-4 w-4" strokeWidth={1.6} />,
        badge: activeTab === "portfolio" ? "●" : undefined,
        onSelect: () => onSelectTab("portfolio"),
      },
    ];

    const presetItems: CommandItem[] = PRESET_IDS.map((pid) => {
      const meta = PRESET_LABELS[locale][pid] ?? PRESET_LABELS["zh-TW"][pid];
      return {
        id: `preset-${pid}`,
        group: copy.groupPresets,
        label: meta.name,
        subtitle: meta.desc,
        keywords: `preset portfolio ${pid} ${meta.name} ${meta.desc}`,
        icon: <Sparkles className="h-4 w-4" strokeWidth={1.6} />,
        onSelect: () => onSelectPreset(pid),
      };
    });

    const nextTheme: ThemeMode = theme === "dark" ? "light" : "dark";
    const prefItems: CommandItem[] = [
      {
        id: "toggle-theme",
        group: copy.groupPrefs,
        label: nextTheme === "light" ? copy.switchLight : copy.switchDark,
        keywords: "theme dark light appearance 主題 暗色 淺色 主题 浅色 深色 外观 外觀",
        icon:
          nextTheme === "light" ? (
            <Sun className="h-4 w-4" strokeWidth={1.6} />
          ) : (
            <Moon className="h-4 w-4" strokeWidth={1.6} />
          ),
        onSelect: () => onToggleTheme(nextTheme),
      },
      ...LOCALE_OPTIONS.map((opt) => ({
        id: `lang-${opt.code}`,
        group: copy.groupPrefs,
        label: `${copy.langPrefix}${opt.label}`,
        keywords: `language locale ${opt.code} ${opt.label} 語言 语言`,
        icon: <Globe className="h-4 w-4" strokeWidth={1.6} />,
        badge: locale === opt.code ? "●" : undefined,
        onSelect: () => onSelectLocale(opt.code),
      })),
      ...(onOpenCoverage
        ? [
            {
              id: "open-coverage",
              group: copy.groupPrefs,
              label: copy.openCoverage,
              keywords: "data coverage span source years history 資料 覆蓋 年份 来源 覆盖",
              icon: <Database className="h-4 w-4" strokeWidth={1.6} />,
              onSelect: () => onOpenCoverage(),
            },
          ]
        : []),
      ...(onOpenFeedback
        ? [
            {
              id: "open-feedback",
              group: copy.groupPrefs,
              label: copy.openFeedback,
              keywords: "feedback issue request ticker etf 意見 回饋 許願 意见 反馈 许愿",
              icon: <MessageSquarePlus className="h-4 w-4" strokeWidth={1.6} />,
              onSelect: () => onOpenFeedback("ticker"),
            },
          ]
        : []),
    ];

    const assetItems: CommandItem[] = universe
      .filter((a) => a.category !== "volatility" && a.ticker !== "^VIX")
      .map((a) => {
        const locName = translateAssetName(a.ticker, a.name, locale);
        return {
          id: `asset-${a.ticker}`,
          group: copy.groupAssets,
          label: `${a.ticker} — ${locName}`,
          subtitle: copy.addSuffix,
          keywords: `${a.ticker} ${locName} ${a.name} ${a.category ?? ""}`,
          icon: <Plus className="h-4 w-4" strokeWidth={1.6} />,
          onSelect: () => onAddToPortfolio(a.ticker),
        };
      });

    return [...navItems, ...presetItems, ...prefItems, ...assetItems];
  }, [
    activeTab,
    copy,
    locale,
    navText.portfolio,
    navText.sectors,
    navText.sentiment,
    onAddToPortfolio,
    onOpenCoverage,
    onOpenFeedback,
    onSelectLocale,
    onSelectPreset,
    onSelectTab,
    onToggleTheme,
    theme,
    universe,
  ]);

  const investableCount = useMemo(
    () => universe.filter((a) => a.category !== "volatility" && a.ticker !== "^VIX").length,
    [universe]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      // 未搜尋時顯示核心導航／預設／外觀，與前 8 檔常用標的
      const nonAssets = items.filter((i) => i.group !== copy.groupAssets);
      const topAssets = items.filter((i) => i.group === copy.groupAssets).slice(0, 8);
      return [...nonAssets, ...topAssets];
    }
    return items.filter(
      (i) =>
        i.label.toLowerCase().includes(q) ||
        (i.subtitle?.toLowerCase().includes(q) ?? false) ||
        i.keywords.toLowerCase().includes(q)
    );
  }, [copy.groupAssets, items, query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!open || !listRef.current) return;
    const node = listRef.current.querySelector<HTMLButtonElement>(
      `[data-cmd-index="${activeIndex}"]`
    );
    node?.scrollIntoView({ block: "nearest" });
  }, [activeIndex, open]);

  if (!open) return null;

  const executeItem = (item: CommandItem | undefined) => {
    if (!item) return;
    onOpenChange(false);
    item.onSelect();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Tab" && dialogRef.current) {
      const focusable = Array.from(
        dialogRef.current.querySelectorAll<HTMLElement>(
          'input:not([disabled]), button:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )
      );
      if (focusable.length === 0) {
        e.preventDefault();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement as HTMLElement | null;
      if (e.shiftKey) {
        if (!active || active === first || !dialogRef.current.contains(active)) {
          e.preventDefault();
          last.focus();
        }
      } else if (!active || active === last || !dialogRef.current.contains(active)) {
        e.preventDefault();
        first.focus();
      }
      return;
    }
    if (e.key === "Escape") {
      e.preventDefault();
      onOpenChange(false);
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) => (filtered.length === 0 ? 0 : (prev + 1) % filtered.length));
      return;
    }
    if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((prev) =>
        filtered.length === 0 ? 0 : (prev - 1 + filtered.length) % filtered.length
      );
      return;
    }
    if (e.key === "Enter") {
      e.preventDefault();
      executeItem(filtered[activeIndex]);
    }
  };

  const groups: { name: string; entries: { item: CommandItem; idx: number }[] }[] = [];
  filtered.forEach((item, idx) => {
    const existing = groups.find((g) => g.name === item.group);
    if (existing) existing.entries.push({ item, idx });
    else groups.push({ name: item.group, entries: [{ item, idx }] });
  });

  const activeOptionId =
    filtered.length > 0 && filtered[activeIndex]
      ? `${listboxId}-opt-${activeIndex}`
      : undefined;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/55 px-4 pt-[12vh] backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onOpenChange(false);
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={copy.dialogLabel}
        onKeyDown={handleKeyDown}
        className="atlas-view-enter w-full max-w-xl overflow-hidden rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-2xl"
      >
        <div className="flex items-center gap-2.5 border-b border-[var(--border-subtle)] px-4 py-3 transition-colors duration-150 focus-within:border-[var(--accent)]/60 focus-within:bg-[var(--bg-elevated)]/35">
          <Search className="h-4 w-4 shrink-0 text-[var(--text-muted)]" strokeWidth={1.7} />
          <input
            ref={inputRef}
            type="text"
            role="combobox"
            aria-expanded={open}
            aria-haspopup="listbox"
            aria-controls={listboxId}
            aria-activedescendant={activeOptionId}
            aria-autocomplete="list"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={copy.placeholder}
            aria-label={copy.placeholder}
            className="w-full bg-transparent text-[14px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus-visible:outline-none"
          />
          <kbd className="hidden rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-1.5 py-0.5 text-[13px] text-[var(--text-secondary)] sm:inline">
            Esc
          </kbd>
        </div>

        <div
          id={listboxId}
          ref={listRef}
          className="max-h-[55vh] overflow-y-auto px-2 py-2"
          role="listbox"
          aria-label={copy.dialogLabel}
        >
          {filtered.length === 0 ? (
            <div className="space-y-2.5 px-3 py-8 text-center text-[13px] text-[var(--text-secondary)]">
              <div>{copy.empty}</div>
              {onOpenFeedback && query.trim().length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    const q = query.trim();
                    onOpenChange(false);
                    onOpenFeedback("ticker", q);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--accent)]/60 bg-[var(--accent-soft)] px-3 py-1.5 text-[13px] font-medium text-[var(--accent)] transition-colors duration-150 hover:border-[var(--accent)]"
                >
                  <MessageSquarePlus className="h-3.5 w-3.5" />
                  <span>
                    {copy.requestMissingPrefix}
                    {query.trim()}
                    {copy.requestMissingSuffix}
                  </span>
                </button>
              )}
            </div>
          ) : (
            groups.map((group) => {
              const groupTitle =
                !query.trim() && group.name === copy.groupAssets
                  ? formatAssetsGroupTitle(locale, investableCount)
                  : group.name;
              return (
              <div key={group.name} className="mb-2 last:mb-0">
                <div className="px-2.5 pb-1 pt-1.5 text-[13px] font-medium text-[var(--text-muted)]">
                  {groupTitle}
                </div>
                {group.entries.map(({ item, idx }) => {
                  const selected = idx === activeIndex;
                  return (
                    <button
                      key={item.id}
                      id={`${listboxId}-opt-${idx}`}
                      type="button"
                      role="option"
                      aria-selected={selected}
                      data-cmd-index={idx}
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={() => executeItem(item)}
                      className={`flex w-full items-center justify-between gap-3 rounded-lg px-2.5 py-2 text-left text-[13px] transition-colors duration-100 ${
                        selected
                          ? "bg-[var(--accent-soft)] text-[var(--text-primary)]"
                          : "text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]"
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-2.5">
                        <span className={selected ? "text-[var(--accent)]" : "text-[var(--text-muted)]"}>
                          {item.icon}
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate font-medium text-[var(--text-primary)]">
                            {item.label}
                          </span>
                          {item.subtitle && (
                            <span className="block truncate text-[13px] text-[var(--text-muted)]">
                              {item.subtitle}
                            </span>
                          )}
                        </span>
                      </span>
                      {item.badge && (
                        <span className="shrink-0 text-[13px] text-[var(--accent)]">
                          {item.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
              );
            })
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-4 py-2 text-[13px] text-[var(--text-muted)]">
          <span className="inline-flex items-center gap-1.5">
            <kbd className="rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-1.5 py-0.5 text-[13px] leading-none text-[var(--text-secondary)]">
              ↑↓
            </kbd>
            {copy.hintMove}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <kbd className="rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-1.5 py-0.5 text-[13px] leading-none text-[var(--text-secondary)]">
              ↵
            </kbd>
            {copy.hintRun}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <kbd className="rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-1.5 py-0.5 text-[13px] leading-none text-[var(--text-secondary)]">
              Esc
            </kbd>
            {copy.hintClose}
          </span>
        </div>
      </div>
    </div>
  );
}
