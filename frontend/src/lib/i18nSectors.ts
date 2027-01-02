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
  // 四象限分佈摘要條與篩選聯動
  breadthTitle: string;
  breadthFilterAll: string;
  breadthClearFilter: string;
  breadthCyclicLead: string;
  breadthDefensiveLead: string;
  breadthBalanced: string;
  breadthCountUnit: string;
  // 回放歷史週期、未完成週與 RRG 進階指標
  replayTableNote: string;
  partialWeekBadge: string;
  partialWeekTooltip: string;
  weeksInQuadLabel: string;
  weeksUnit: string;
  headingDegLabel: string;
  radiusDistLabel: string;
  colWeeksInQuad: string;
  // 一鍵帶入象限至組合
  addLeadingToPort: string;
  addImprovingToPort: string;
  addQuadrantEmptyHint: string;
  // 相關性矩陣「體制差值視圖」與點擊配對詳情卡
  corrDelta60vs20y: string;
  corrDeltaVixVs20y: string;
  corrDeltaLabel60: string;
  corrDeltaLabelVix: string;
  corrPairDetailTitle: string;
  corrPairHint: string;
  corrPairDeltaLabel: string;
  corrPairClose: string;
  corrMissingVal: string;
  corrBreakdownAlert: string;
  corrDiversifyImproved: string;
  corrRegimeStable: string;
  // RRG 與相關性數據覆蓋說明
  rrgSpanLabel: string;
  corr20ySpanNote: string;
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
    pairStockVix: "股波 SPY–^VIX",
    hedgeActive: "避險對沖有效",
    coMovePos: "同向正連動",
    lowCorrNeutral: "低相關中性",
    vixStrongInverse: "強反向避險",
    vixModInverse: "溫和反向",
    breadthTitle: "輪動象限廣度",
    breadthFilterAll: "全部 (11)",
    breadthClearFilter: "清除象限篩選",
    breadthCyclicLead: "週期／成長偏強",
    breadthDefensiveLead: "防禦板塊領漲",
    breadthBalanced: "輪動分佈均衡",
    breadthCountUnit: "檔",
    replayTableNote: "回放模式僅更新 RRG 圖表與象限廣度，總表數值維持最新基準日",
    partialWeekBadge: "未完成週",
    partialWeekTooltip: "本週尚未收盤，最後一點取截至目前最新交易日",
    weeksInQuadLabel: "象限停留",
    weeksUnit: "週",
    headingDegLabel: "輪動方位角",
    radiusDistLabel: "強弱半徑",
    colWeeksInQuad: "停留週數",
    addLeadingToPort: "領先象限帶入組合",
    addImprovingToPort: "改善象限帶入組合",
    addQuadrantEmptyHint: "該象限目前無板塊",
    corrDelta60vs20y: "Δ 60D−20Y",
    corrDeltaVixVs20y: "Δ VIX−20Y",
    corrDeltaLabel60: "近 60 日相較 20 年均值差值",
    corrDeltaLabelVix: "高恐慌期 (VIX>25) 相較 20 年均值差值",
    corrPairDetailTitle: "跨資產配對三體制對比",
    corrPairHint: "點擊熱力圖任一非對角線格可展開三體制比較",
    corrPairDeltaLabel: "較 20Y 差值",
    corrPairClose: "收合配對詳情",
    corrMissingVal: "無有效資料",
    corrBreakdownAlert: "相關性明顯上升（分散效果轉弱）",
    corrDiversifyImproved: "相關性顯著下降（避險分散增強）",
    corrRegimeStable: "相關結構相對穩定",
    rrgSpanLabel: "週線軌跡覆蓋",
    corr20ySpanNote: "20 年全期基準涵蓋 2006 年至最新交易日之跨週期樣本",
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
    pairStockVix: "股波 SPY–^VIX",
    hedgeActive: "避险对冲有效",
    coMovePos: "同向正联动",
    lowCorrNeutral: "低相关中性",
    vixStrongInverse: "强反向避险",
    vixModInverse: "温和反向",
    breadthTitle: "轮动象限广度",
    breadthFilterAll: "全部 (11)",
    breadthClearFilter: "清除象限筛选",
    breadthCyclicLead: "周期／成长偏强",
    breadthDefensiveLead: "防御板块领涨",
    breadthBalanced: "轮动分布均衡",
    breadthCountUnit: "只",
    replayTableNote: "回放模式仅更新 RRG 图表与象限广度，总表数值维持最新基准日",
    partialWeekBadge: "未完成周",
    partialWeekTooltip: "本周尚未收盘，最后一点取截至当前最新交易日",
    weeksInQuadLabel: "象限停留",
    weeksUnit: "周",
    headingDegLabel: "轮动方位角",
    radiusDistLabel: "强弱半径",
    colWeeksInQuad: "停留周数",
    addLeadingToPort: "领先象限带入组合",
    addImprovingToPort: "改善象限带入组合",
    addQuadrantEmptyHint: "该象限当前无板块",
    corrDelta60vs20y: "Δ 60D−20Y",
    corrDeltaVixVs20y: "Δ VIX−20Y",
    corrDeltaLabel60: "近 60 日相较 20 年均值差值",
    corrDeltaLabelVix: "高恐惧期 (VIX>25) 相较 20 年均值差值",
    corrPairDetailTitle: "跨资产配对三体制对比",
    corrPairHint: "点击热力图任意非对角线格可展开三体制比较",
    corrPairDeltaLabel: "较 20Y 差值",
    corrPairClose: "收起配对详情",
    corrMissingVal: "无有效数据",
    corrBreakdownAlert: "相关性明显上升（分散效果转弱）",
    corrDiversifyImproved: "相关性显著下降（避险分散增强）",
    corrRegimeStable: "相关结构相对稳定",
    rrgSpanLabel: "周线轨迹覆盖",
    corr20ySpanNote: "20 年全期基准涵盖 2006 年至最新交易日的跨周期样本",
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
    breadthTitle: "Quadrant Breadth",
    breadthFilterAll: "All (11)",
    breadthClearFilter: "Clear filter",
    breadthCyclicLead: "Cyclical / Growth Leading",
    breadthDefensiveLead: "Defensive Leadership",
    breadthBalanced: "Balanced Rotation",
    breadthCountUnit: "sectors",
    replayTableNote: "Replay updates RRG chart & breadth only; summary table reflects latest as-of date",
    partialWeekBadge: "Partial Wk",
    partialWeekTooltip: "Current week is still in progress; final point reflects latest trading day",
    weeksInQuadLabel: "Weeks in Quadrant",
    weeksUnit: "wk",
    headingDegLabel: "Heading Angle",
    radiusDistLabel: "Vector Radius",
    colWeeksInQuad: "Tenure",
    addLeadingToPort: "Load Leading to Lab",
    addImprovingToPort: "Load Improving to Lab",
    addQuadrantEmptyHint: "No sectors currently in this quadrant",
    corrDelta60vs20y: "Δ 60D−20Y",
    corrDeltaVixVs20y: "Δ VIX−20Y",
    corrDeltaLabel60: "Recent 60D minus 20Y Baseline",
    corrDeltaLabelVix: "Stress Regime (VIX>25) minus 20Y Baseline",
    corrPairDetailTitle: "Cross-Asset 3-Regime Pair Comparison",
    corrPairHint: "Click any off-diagonal cell to inspect 3-regime breakdown",
    corrPairDeltaLabel: "vs 20Y",
    corrPairClose: "Close detail",
    corrMissingVal: "No data",
    corrBreakdownAlert: "Correlation spike (diversification weakened)",
    corrDiversifyImproved: "Correlation drop (stronger hedge benefit)",
    corrRegimeStable: "Correlation structure stable",
    rrgSpanLabel: "Weekly Trail Span",
    corr20ySpanNote: "20Y full-history baseline spans 2006 through the latest trading day",
  },
};
