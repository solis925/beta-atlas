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
    greedShort: "貪婪 75",
    fearShort: "恐慌 25",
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
  },
  "zh-CN": {
    range3m: "3M",
    range6m: "6M",
    rangeYtd: "YTD",
    rangeAll: "全部",
    sma20Toggle: "20日均线",
    sma20Legend: "SMA(20)",
    scoreLegend: "恐惧贪婪指数",
    greedShort: "贪婪 75",
    fearShort: "恐慌 25",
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
  },
  en: {
    range3m: "3M",
    range6m: "6M",
    rangeYtd: "YTD",
    rangeAll: "ALL",
    sma20Toggle: "20D SMA",
    sma20Legend: "SMA(20)",
    scoreLegend: "Fear & Greed",
    greedShort: "Greed 75",
    fearShort: "Fear 25",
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
  },
};
