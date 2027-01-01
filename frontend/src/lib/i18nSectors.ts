import type { Locale } from "./i18n";

/** Tab 2 板塊輪動頁新增三語文案（獨立模組，避免修改既有 i18n.ts） */
export interface SectorExtraCopy {
  asOfLabel: string;
  stepDateLabel: string;
  reducedMotionBadge: string;
  stepForward: string;
  resetLatest: string;
  exportRrgPng: string;
  exportRelPng: string;
  exportCorrPng: string;
  windowLabel: string;
  compareLabel: string;
  compareNone: string;
  addToPortfolio: string;
  addShort: string;
  transitionLabel: string;
  maintainedPrefix: string;
  enteredPrefix: string;
  windowAlphaLabel: string;
  compareSpreadLabel: string;
  trailDeltaLabel: string;
  centerDistLabel: string;
  exportCsv: string;
  colShift: string;
  colAlpha1m: string;
  colAlphaYtd: string;
  colAction: string;
  sortHint: string;
  steadyLabel: string;
  corrInsightTitle: string;
  pairStockBond: string;
  pairStockGold: string;
  pairStockVix: string;
  hedgeActive: string;
  coMovePos: string;
  lowCorrNeutral: string;
  vixStrongInverse: string;
  vixModInverse: string;
}

export const SECTORS_EXTRA: Record<Locale, SectorExtraCopy> = {
  "zh-TW": {
    asOfLabel: "資料基準日",
    stepDateLabel: "步進週期",
    reducedMotionBadge: "減速模式",
    stepForward: "步進 +1 週",
    resetLatest: "最新",
    exportRrgPng: "下載板塊輪動圖 PNG",
    exportRelPng: "下載相對強弱曲線 PNG",
    exportCorrPng: "下載相關性熱力圖 PNG",
    windowLabel: "視窗",
    compareLabel: "對照板塊",
    compareNone: "無對照",
    addToPortfolio: "加入組合分析",
    addShort: "＋組合",
    transitionLabel: "本週象限狀態",
    maintainedPrefix: "維持",
    enteredPrefix: "本週新入",
    windowAlphaLabel: "視窗超額 vs SPY",
    compareSpreadLabel: "對照板塊差",
    trailDeltaLabel: "1 週 RS 變動",
    centerDistLabel: "距基準 (100) 距離",
    exportCsv: "匯出 CSV",
    colShift: "週轉移",
    colAlpha1m: "1月超額",
    colAlphaYtd: "今年超額",
    colAction: "組合",
    sortHint: "點擊表頭排序 · 點擊列聚焦板塊",
    steadyLabel: "維持",
    corrInsightTitle: "關鍵跨資產配對讀數",
    pairStockBond: "股債 SPY–TLT",
    pairStockGold: "股金 SPY–GLD",
    pairStockVix: "股恐慌 SPY–^VIX",
    hedgeActive: "避險對沖有效",
    coMovePos: "同向正連動",
    lowCorrNeutral: "低相關中性",
    vixStrongInverse: "強反向避險",
    vixModInverse: "溫和反向",
  },
  "zh-CN": {
    asOfLabel: "数据基准日",
    stepDateLabel: "步进周期",
    reducedMotionBadge: "减速模式",
    stepForward: "步进 +1 周",
    resetLatest: "最新",
    exportRrgPng: "下载板块轮动图 PNG",
    exportRelPng: "下载相对强弱曲线 PNG",
    exportCorrPng: "下载相关性热力图 PNG",
    windowLabel: "窗口",
    compareLabel: "对照板块",
    compareNone: "无对照",
    addToPortfolio: "加入组合分析",
    addShort: "＋组合",
    transitionLabel: "本周象限状态",
    maintainedPrefix: "维持",
    enteredPrefix: "本周新入",
    windowAlphaLabel: "窗口超额 vs SPY",
    compareSpreadLabel: "对照板块差",
    trailDeltaLabel: "1 周 RS 变动",
    centerDistLabel: "距基准 (100) 距离",
    exportCsv: "导出 CSV",
    colShift: "周转移",
    colAlpha1m: "1月超额",
    colAlphaYtd: "今年超额",
    colAction: "组合",
    sortHint: "点击表头排序 · 点击行聚焦板块",
    steadyLabel: "维持",
    corrInsightTitle: "关键跨资产配对读数",
    pairStockBond: "股债 SPY–TLT",
    pairStockGold: "股金 SPY–GLD",
    pairStockVix: "股恐慌 SPY–^VIX",
    hedgeActive: "避险对冲有效",
    coMovePos: "同向正联动",
    lowCorrNeutral: "低相关中性",
    vixStrongInverse: "强反向避险",
    vixModInverse: "温和反向",
  },
  en: {
    asOfLabel: "Data as of",
    stepDateLabel: "Step week",
    reducedMotionBadge: "Reduced motion",
    stepForward: "Step +1W",
    resetLatest: "Latest",
    exportRrgPng: "Download RRG chart PNG",
    exportRelPng: "Download relative strength PNG",
    exportCorrPng: "Download correlation heatmap PNG",
    windowLabel: "Window",
    compareLabel: "Compare",
    compareNone: "None",
    addToPortfolio: "Add to Portfolio",
    addShort: "+ Port",
    transitionLabel: "Weekly Quadrant Status",
    maintainedPrefix: "Held",
    enteredPrefix: "Entered",
    windowAlphaLabel: "Window vs SPY",
    compareSpreadLabel: "Spread vs Compare",
    trailDeltaLabel: "1W RS Delta",
    centerDistLabel: "Dist from (100,100)",
    exportCsv: "Export CSV",
    colShift: "1W Shift",
    colAlpha1m: "1M Alpha",
    colAlphaYtd: "YTD Alpha",
    colAction: "Add",
    sortHint: "Click headers to sort · Click row to focus",
    steadyLabel: "Steady",
    corrInsightTitle: "Key Cross-Asset Pair Readings",
    pairStockBond: "Equity–Bond SPY–TLT",
    pairStockGold: "Equity–Gold SPY–GLD",
    pairStockVix: "Equity–VIX SPY–^VIX",
    hedgeActive: "Hedge active",
    coMovePos: "Positive co-move",
    lowCorrNeutral: "Low corr / neutral",
    vixStrongInverse: "Strong inverse",
    vixModInverse: "Moderate inverse",
  },
};
