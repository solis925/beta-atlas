---
version: "alpha"
name: "BetaAtlas Design System"
colors:
  dark:
    canvas: "#09090B"
    surface: "#101014"
    elevated: "#18181D"
    subtle: "#131317"
    border-subtle: "rgba(255, 255, 255, 0.08)"
    border-strong: "rgba(255, 255, 255, 0.16)"
    text-primary: "#EDEDEF"
    text-secondary: "#A1A4B0"
    text-muted: "#858996"
    accent: "#75A4F5"
    accent-soft: "rgba(117, 164, 245, 0.14)"
    positive: "#34D399"
    negative: "#F87171"
    warning: "#EBB152"
    neutral-warn: "#EBB152"
    neutral: "#9BA1AE"
    benchmark: "#CBD5E1"
  light:
    canvas: "#F6F7F9"
    surface: "#FFFFFF"
    elevated: "#EEF0F4"
    subtle: "#F1F3F6"
    border-subtle: "rgba(17, 19, 24, 0.10)"
    border-strong: "rgba(17, 19, 24, 0.20)"
    text-primary: "#111318"
    text-secondary: "#464C59"
    text-muted: "#5B6270"
    accent: "#1D4ED8"
    accent-soft: "rgba(29, 78, 216, 0.08)"
    positive: "#047857"
    negative: "#B91C1C"
    warning: "#9A3412"
    neutral-warn: "#B45309"
    neutral: "#4B5563"
    benchmark: "#334155"
typography:
  brand:
    fontFamily: "Inter, PingFang TC, Noto Sans TC, Microsoft JhengHei, sans-serif"
    fontSize: 15px
    fontWeight: "600"
    lineHeight: 20px
    letterSpacing: -0.02em
  heading-md:
    fontFamily: "Inter, PingFang TC, Noto Sans TC, Microsoft JhengHei, sans-serif"
    fontSize: 16px
    fontWeight: "600"
    lineHeight: 24px
    letterSpacing: -0.015em
  body-md:
    fontFamily: "Inter, PingFang TC, Noto Sans TC, Microsoft JhengHei, sans-serif"
    fontSize: 14px
    fontWeight: "400"
    lineHeight: 21px
  body-sm:
    fontFamily: "Inter, PingFang TC, Noto Sans TC, Microsoft JhengHei, sans-serif"
    fontSize: 13px
    fontWeight: "400"
    lineHeight: 19px
  kpi-lg:
    fontFamily: "Inter, PingFang TC, Noto Sans TC, Microsoft JhengHei, sans-serif"
    fontSize: 28px
    fontWeight: "600"
    lineHeight: 32px
    letterSpacing: -0.03em
rounded:
  sm: 0.375rem
  md: 0.5rem
  lg: 0.75rem
  full: 9999px
spacing:
  unit: 4px
  panel: 20px
  gutter: 16px
  section: 24px
motion:
  ui-fast:
    duration: 150ms
    timingFunction: "cubic-bezier(0.22, 1, 0.36, 1)"
  panel-enter:
    duration: 220ms
    timingFunction: "cubic-bezier(0.22, 1, 0.36, 1)"
---

# BetaAtlas 設計系統（Design System）

## Overview
BetaAtlas 採用雙主題金融分析介面設計，兼顧高密度數值閱讀與低疲勞長時間檢視：
- **Dark Graphite（終端風，預設）**：以低飽和石墨黑 `#09090B` 為基底，搭配柔和表層階梯 `#101014` 與 `#18181D`，避免純黑高反差眩光。
- **Institutional Light（淺色閱讀風）**：以極淡冷灰 `#F6F7F9` 襯托純白內容面板 `#FFFFFF`，適合日間簡報、印刷與高亮度環境閱讀。

## Colors & Contrast
- 兩套主題的所有文字、輔助標籤、強調色與漲跌語意色皆經 WCAG AA（`>= 4.5:1`）驗算：
  - 暗色模式下，`text-primary`（15.1–17.0:1）、`text-secondary`（7.1–8.0:1）、`text-muted`（5.0–5.7:1）。
  - 淺色模式下，`text-primary`（16.3–18.6:1）、`text-secondary`（7.6–8.6:1）、`text-muted`（5.4–6.1:1）。
- 語意色彩採克制運用：`positive` 代表正報酬或領先，`negative` 代表回撤或落後，`warning` 代表轉弱或資料降級提示，`accent` 僅用於目前焦點、選取態與核心參考線。
- 圖表調色盤統一由 `frontend/src/lib/theme.ts` 的 `getChartPalette(theme)` 提供，確保 Canvas / ECharts 與 DOM 元件維持同一視覺語言。

## Typography
- 單一字體家族：`Inter` 搭配繁簡中文系統退回字體棧（`PingFang TC`, `Noto Sans TC`, `Microsoft JhengHei`, `PingFang SC`, `Microsoft YaHei`, `sans-serif`），不另引入第三套 Monospace。
- 所有數據、日期、百分比、表格欄位與 KPI 一律啟用 `font-variant-numeric: tabular-nums`，確保動態排序與數值切換不抖動。
- 內文字號下限嚴守 `13px`（`0.8125rem`），以字重（`400` / `500` / `600`）、字色與適度字距建立層次，展示數字收緊字距（`-0.02em` 至 `-0.03em`）。

## Layout & Spacing
- 以 `4px` 為基礎網格單位，主容器最大寬度 `max-w-7xl`（`1280px`），桌機與手機直入數據工作區，不置放行銷型全高 Banner。
- 頂部導航（Sticky Top Bar）在桌面保持單行緊湊；手機視口（`390x844`）收斂為最多兩列且總高度壓低於 `112px`，並保留最新交易日（`latest_trading_day`）資訊。
- 資料新鮮度異常橫幅採按需呈現：僅當 `staleness_days > 3`、存在 `failed_tickers` 或處於快取降級模式時顯示。

## Elevation & Depth
- 以 `1px` hairline 邊框（`--border-subtle` / `--border-strong`）與表面色階（`canvas` -> `subtle` -> `surface` -> `elevated`）區分層級，取代傳統厚重陰影與「卡片套卡片」。
- 浮層（Command Palette、Tooltip）使用較高對比的 `surface` 底色、`--border-strong` 描邊及微弱半透明遮罩隔離焦點。

## Motion & Accessibility
- 禁止使用 `transition: all` / `transition-all`，一律明確指定 GPU 合成屬性（`transform`, `opacity`）或色彩屬性（`color`, `background-color`, `border-color`）。
- Tab 切換進場採用克制的 `180ms–220ms` 淡入微移（`cubic-bezier(0.22, 1, 0.36, 1)`），且動畫完成後不可停留在 `opacity: 0`。
- 全域尊重 `@media (prefers-reduced-motion: reduce)`，針對個別動畫類別停用位移與縮放，避免粗暴使用全域 `0.01ms` 造成閃爍或事件異常。
- 所有可互動元素（按鈕、切換列、自訂核取方塊、滑桿、命令面板項目）具備清晰的 `:focus-visible` 鍵盤焦點外框，並支援完整的 ARIA 標籤與鍵盤導航。

## Components
- **Top Bar**：品牌識別（`BrandLogo` / `icon.svg` 主色統一對齊 `#75A4F5` / `#1D4ED8`）、三頁分頁切換（`.atlas-tab-active` 雙主題高辨識選中態）、`⌘K` 命令面板觸發器、語言切換與暗／淺主題切換。
- **Command Palette**：`Cmd/Ctrl + K` 喚起的無障礙對話框，具完整 ARIA `combobox` / `listbox` / `aria-activedescendant` 語意與 `focus-within` 柔和焦點，支援分頁跳轉、主題與語言切換、經典組合預設與股票代號搜尋加入組合。
- **EChartBox**：響應式 ECharts 容器，自動注入 `CHART_FONT_FAMILY` 與 rAF 防抖 `ResizeObserver`，內建懸浮／聚焦與觸控裝置半透明常駐的 2x PNG 匯出按鈕（`.atlas-chart-export`）。
- **Form Controls**：`.atlas-slider` 與 `.atlas-checkbox` 雙主題訂製樣式，消除暗色模式下原生亮白控制項的刺眼反差。

## Charts & Financial Tables
- **統一圖表基底**：所有 ECharts 圖表一律透過 `frontend/src/lib/theme.ts` 的 `createBaseChartConfig(theme)` 與 `formatTooltipCard()` 建立，確保全站 Canvas 字體與 DOM 一致（`Inter` + 繁簡中文系統棧）、軸字號 `>= 11.5px`、統一 `roundRect` 現代圖例（禁止舊式 `-○-` 預設符號）、1px 虛線十字準星與毛玻璃 `tabular-nums` 左右對齊 Tooltip。
- **WCAG 熱力圖與儀表對比門檻**：淺色相關性熱力圖透過 `getHeatmapTextColor(val, theme)` 於 `|r| >= 0.62` 自動切換白字（確保全格 `>= 4.5:1`）；淺色 CNN 儀表盤中性黃段統一採用 `#B45309`（`5.02:1`）。
- **金融表格對齊與捲動規範**：所有數據表遵循金融終端標準——文字／代號／象限欄**左對齊**，價格／報酬率／風險指標／RS 數值欄一律**右對齊**（`.atlas-num-col`）並啟用 `tabular-nums`；窄視口溢出容器套用 `.atlas-scroll-fade` 提供捲動邊緣提示。
- **卡片材質與列印友善**：外層主面板套用 `.atlas-card`（暗色 `inset 0 1px 0 rgba(255,255,255,0.045)` 微光高光、淺色柔和微影），內部次級資訊以 hairline 分隔線或無框 `.atlas-subpanel` 區分，避免「卡片套卡片」；支援 `@media print` 乾淨白底列印報告。
