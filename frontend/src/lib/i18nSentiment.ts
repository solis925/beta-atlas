import type { Locale } from "./i18n";

export interface SentimentExtraText {
  // 歷史走勢期間與均線
  range3m: string;
  range6m: string;
  rangeYtd: string;
  rangeAll: string;
  sma20Toggle: string;
  sma20Legend: string;
  scoreLegend: string;
  greedShort: string;
  fearShort: string;
  // 情緒體制分析指標與空樣本
  metricAnnRet: string;
  metricAnnVol: string;
  metricWinRate: string;
  annVolAxis: string;
  winRateAxis: string;
  noSampleTag: string;
  noSampleTooltip: string;
  regimeDistTitle: string;
  currentRegimeTag: string;
  baseline50: string;
  // 掃描表升級欄位與操作
  col52wLow: string;
  colAction: string;
  addToPortfolio: string;
  addedFeedback: string;
  nonInvestable: string;
  exportCsv: string;
  showingCountPrefix: string;
  showingCountSuffix: string;
  catVol: string;
  // 圖表匯出無障礙標籤
  exportGauge: string;
  exportHistory: string;
  exportRegime: string;
  // 情緒 Δ 差值、歷史百分位與小樣本保護
  deltaVsNow: string;
  percentileLabel: string;
  percentilePrefix: string;
  percentileSuffix: string;
  smallSampleWarn: string;
  meanDailyLabel: string;
  // 52 週區間條、異常快篩膠囊與空狀態
  col52wRange: string;
  rangeLowLabel: string;
  rangeHighLabel: string;
  quickFilterAll: string;
  quickFilterOversold: string;
  quickFilterOverbought: string;
  quickFilterVolSpike: string;
  quickFilterNearHigh: string;
  emptyTitle: string;
  emptyHint: string;
  resetFiltersBtn: string;
  // 個股快速檢視抽屜 (Quick-View Drawer)
  drawerTitleSuffix: string;
  drawerCloseAria: string;
  drawerLoading: string;
  drawerLoadFail: string;
  drawerRetry: string;
  drawerRange60d: string;
  drawerRange1y: string;
  drawerSma20: string;
  drawerSma50: string;
  drawerPriceSeries: string;
  drawerRsiOverbought: string;
  drawerRsiOversold: string;
  drawerRsiNeutral: string;
  drawerVolSpike: string;
  drawerVolNormal: string;
  drawerRelSpyLabel: string;
  drawerSentimentContext: string;
  drawerInspectHint: string;
  // 數據覆蓋區間說明
  sentimentSpanLabel: string;
  scannerSpanNote: string;
  firstDateCol: string;
  // 市場廣度總覽條
  breadthAdvancers: string;
  breadthDecliners: string;
  breadthOverbought: string;
  breadthOversold: string;
  breadthNearHigh: string;
  breadthTopGainer: string;
  breadthTopLoser: string;
}

export const SENTIMENT_EXTRA: Record<Locale, SentimentExtraText> = {
  "zh-TW": {
    range3m: "3M",
    range6m: "6M",
    rangeYtd: "YTD",
    rangeAll: "全部",
    sma20Toggle: "20日均線",
    sma20Legend: "SMA(20)",
    scoreLegend: "恐慌貪婪指數",
    greedShort: "極度貪婪 75",
    fearShort: "極度恐慌 25",
    metricAnnRet: "年化報酬",
    metricAnnVol: "年化波動",
    metricWinRate: "勝率",
    annVolAxis: "年化波動率 %",
    winRateAxis: "勝率 %",
    noSampleTag: "無樣本",
    noSampleTooltip: "此統計期間內無交易日落於該情緒區間",
    regimeDistTitle: "樣本體制分佈與區間明細",
    currentRegimeTag: "當前",
    baseline50: "50% 基準",
    col52wLow: "距 52 週低點",
    colAction: "操作",
    addToPortfolio: "加入組合",
    addedFeedback: "已帶入",
    nonInvestable: "僅供指標",
    exportCsv: "匯出 CSV",
    showingCountPrefix: "顯示 ",
    showingCountSuffix: " 檔標的",
    catVol: "波動率指標",
    exportGauge: "下載恐慌與貪婪儀表板 PNG",
    exportHistory: "下載情緒歷史走勢圖 PNG",
    exportRegime: "下載情緒體制表現圖 PNG",
    deltaVsNow: "較目前",
    percentileLabel: "歷史百分位",
    percentilePrefix: "高於 ",
    percentileSuffix: "% 歷史交易日",
    smallSampleWarn: "樣本少於 5 日，改列平均日報酬以免年化誇大",
    meanDailyLabel: "平均日報酬",
    col52wRange: "52 週區間",
    rangeLowLabel: "52W 低",
    rangeHighLabel: "52W 高",
    quickFilterAll: "全部",
    quickFilterOversold: "超賣 RSI≤30",
    quickFilterOverbought: "超買 RSI≥70",
    quickFilterVolSpike: "爆量 |Z|≥2σ",
    quickFilterNearHigh: "近 52W 新高",
    emptyTitle: "找不到符合篩選條件的標的",
    emptyHint: "請放寬類別、異常條件或清空搜尋關鍵字。",
    resetFiltersBtn: "重設篩選",
    drawerTitleSuffix: "快速檢視",
    drawerCloseAria: "關閉標的快速檢視抽屜",
    drawerLoading: "正在載入歷史價格走勢...",
    drawerLoadFail: "無法載入標的走勢數據",
    drawerRetry: "重新載入",
    drawerRange60d: "近 60 日",
    drawerRange1y: "近 1 年",
    drawerSma20: "20 日均線",
    drawerSma50: "50 日均線",
    drawerPriceSeries: "收盤價",
    drawerRsiOverbought: "短線超買區間 (≥70)",
    drawerRsiOversold: "短線超賣區間 (≤30)",
    drawerRsiNeutral: "中性動能區間",
    drawerVolSpike: "顯著放量異動 (|Z|≥2σ)",
    drawerVolNormal: "量能屬常態區間",
    drawerRelSpyLabel: "20 日相對 SPY 超額",
    drawerSentimentContext: "當前市場情緒背景",
    drawerInspectHint: "點擊任一列即可開啟走勢與技術面快速檢視",
    sentimentSpanLabel: "情緒歸檔區間",
    scannerSpanNote: "各標的價格自實際上市日起算，點選列可檢視歷史走勢",
    firstDateCol: "起始日",
    breadthAdvancers: "上漲家數",
    breadthDecliners: "下跌家數",
    breadthOverbought: "超買 RSI≥70",
    breadthOversold: "超賣 RSI≤30",
    breadthNearHigh: "近 52W 新高",
    breadthTopGainer: "當日最強",
    breadthTopLoser: "當日最弱",
  },
  "zh-CN": {
    range3m: "3M",
    range6m: "6M",
    rangeYtd: "YTD",
    rangeAll: "全部",
    sma20Toggle: "20日均线",
    sma20Legend: "SMA(20)",
    scoreLegend: "恐惧贪婪指数",
    greedShort: "极度贪婪 75",
    fearShort: "极度恐惧 25",
    metricAnnRet: "年化回报",
    metricAnnVol: "年化波动",
    metricWinRate: "胜率",
    annVolAxis: "年化波动率 %",
    winRateAxis: "胜率 %",
    noSampleTag: "无样本",
    noSampleTooltip: "此统计期间内无交易日落于该情绪区间",
    regimeDistTitle: "样本体制分布与区间明细",
    currentRegimeTag: "当前",
    baseline50: "50% 基准",
    col52wLow: "距 52 周低点",
    colAction: "操作",
    addToPortfolio: "加入组合",
    addedFeedback: "已带入",
    nonInvestable: "仅供指标",
    exportCsv: "导出 CSV",
    showingCountPrefix: "显示 ",
    showingCountSuffix: " 只标的",
    catVol: "波动率指标",
    exportGauge: "下载恐惧与贪婪仪表板 PNG",
    exportHistory: "下载情绪历史走势图 PNG",
    exportRegime: "下载情绪体制表现图 PNG",
    deltaVsNow: "较当前",
    percentileLabel: "历史百分位",
    percentilePrefix: "高于 ",
    percentileSuffix: "% 历史交易日",
    smallSampleWarn: "样本少于 5 日，改列平均日回报以免年化夸大",
    meanDailyLabel: "平均日回报",
    col52wRange: "52 周区间",
    rangeLowLabel: "52W 低",
    rangeHighLabel: "52W 高",
    quickFilterAll: "全部",
    quickFilterOversold: "超卖 RSI≤30",
    quickFilterOverbought: "超买 RSI≥70",
    quickFilterVolSpike: "放量 |Z|≥2σ",
    quickFilterNearHigh: "近 52W 新高",
    emptyTitle: "找不到符合筛选条件的标的",
    emptyHint: "请放宽类别、异动条件或清空搜索关键字。",
    resetFiltersBtn: "重置筛选",
    drawerTitleSuffix: "快速检视",
    drawerCloseAria: "关闭标的快速检视抽屉",
    drawerLoading: "正在加载历史价格走势...",
    drawerLoadFail: "无法加载标的走势数据",
    drawerRetry: "重新加载",
    drawerRange60d: "近 60 日",
    drawerRange1y: "近 1 年",
    drawerSma20: "20 日均线",
    drawerSma50: "50 日均线",
    drawerPriceSeries: "收盘价",
    drawerRsiOverbought: "短线超买区间 (≥70)",
    drawerRsiOversold: "短线超卖区间 (≤30)",
    drawerRsiNeutral: "中性动能区间",
    drawerVolSpike: "显著放量异动 (|Z|≥2σ)",
    drawerVolNormal: "量能属常态区间",
    drawerRelSpyLabel: "20 日相对 SPY 超额",
    drawerSentimentContext: "当前市场情绪背景",
    drawerInspectHint: "点击任意行即可打开走势与技术面快速检视",
    sentimentSpanLabel: "情绪归档区间",
    scannerSpanNote: "各标的价格自实际上市日起算，点击行可查看历史走势",
    firstDateCol: "起始日",
    breadthAdvancers: "上涨家数",
    breadthDecliners: "下跌家数",
    breadthOverbought: "超买 RSI≥70",
    breadthOversold: "超卖 RSI≤30",
    breadthNearHigh: "近 52W 新高",
    breadthTopGainer: "当日最强",
    breadthTopLoser: "当日最弱",
  },
  en: {
    range3m: "3M",
    range6m: "6M",
    rangeYtd: "YTD",
    rangeAll: "ALL",
    sma20Toggle: "20D SMA",
    sma20Legend: "SMA(20)",
    scoreLegend: "Fear & Greed",
    greedShort: "Ext. Greed 75",
    fearShort: "Ext. Fear 25",
    metricAnnRet: "Ann. Return",
    metricAnnVol: "Ann. Vol",
    metricWinRate: "Win Rate",
    annVolAxis: "Ann. Volatility %",
    winRateAxis: "Win Rate %",
    noSampleTag: "No data",
    noSampleTooltip: "No trading days fell in this regime during the sample window",
    regimeDistTitle: "Regime Sample Breakdown",
    currentRegimeTag: "Now",
    baseline50: "50% line",
    col52wLow: "52W Low",
    colAction: "Action",
    addToPortfolio: "Add",
    addedFeedback: "Added",
    nonInvestable: "Index only",
    exportCsv: "Export CSV",
    showingCountPrefix: "Showing ",
    showingCountSuffix: " assets",
    catVol: "Volatility Index",
    exportGauge: "Download Fear & Greed gauge PNG",
    exportHistory: "Download sentiment history chart PNG",
    exportRegime: "Download regime performance chart PNG",
    deltaVsNow: "vs Now",
    percentileLabel: "Hist. Percentile",
    percentilePrefix: "Above ",
    percentileSuffix: "% of history",
    smallSampleWarn: "Fewer than 5 days; showing mean daily return to avoid annualized distortion",
    meanDailyLabel: "Mean Daily",
    col52wRange: "52W Range",
    rangeLowLabel: "52W Low",
    rangeHighLabel: "52W High",
    quickFilterAll: "All",
    quickFilterOversold: "Oversold RSI≤30",
    quickFilterOverbought: "Overbought RSI≥70",
    quickFilterVolSpike: "Vol Spike |Z|≥2σ",
    quickFilterNearHigh: "Near 52W High",
    emptyTitle: "No assets match the current filters",
    emptyHint: "Try broadening the category, anomaly preset, or clearing the search query.",
    resetFiltersBtn: "Reset Filters",
    drawerTitleSuffix: "Quick View",
    drawerCloseAria: "Close asset quick-view drawer",
    drawerLoading: "Loading price history...",
    drawerLoadFail: "Unable to load price history",
    drawerRetry: "Retry",
    drawerRange60d: "60D",
    drawerRange1y: "1Y",
    drawerSma20: "20D SMA",
    drawerSma50: "50D SMA",
    drawerPriceSeries: "Close",
    drawerRsiOverbought: "Overbought zone (≥70)",
    drawerRsiOversold: "Oversold zone (≤30)",
    drawerRsiNeutral: "Neutral momentum",
    drawerVolSpike: "Unusual volume spike (|Z|≥2σ)",
    drawerVolNormal: "Normal volume regime",
    drawerRelSpyLabel: "20D Relative vs SPY",
    drawerSentimentContext: "Current Market Sentiment",
    drawerInspectHint: "Click any row to inspect price trend & technical context",
    sentimentSpanLabel: "Archived Sentiment Span",
    scannerSpanNote: "Prices start from each asset's listing date; click a row for trend details",
    firstDateCol: "First Date",
    breadthAdvancers: "Advancers",
    breadthDecliners: "Decliners",
    breadthOverbought: "Overbought RSI≥70",
    breadthOversold: "Oversold RSI≤30",
    breadthNearHigh: "Near 52W High",
    breadthTopGainer: "Top Gainer",
    breadthTopLoser: "Top Loser",
  },
};
