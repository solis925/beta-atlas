import type { Locale } from "./i18n";

export interface PortfolioExtraText {
  customAllocation: string;
  addedNotice: string;
  alreadyInNotice: string;
  exportCsv: string;
  windowLabel: string;
  actualWindowLabel: string;
  tradingDaysUnit: string;
  kpiCagrTitle: string;
  kpiExcessShort: string;
  kpiVolTitle: string;
  kpiTeShort: string;
  kpiSharpeTitle: string;
  kpiSortinoShort: string;
  kpiMaxDdTitle: string;
  kpiCalmarShort: string;
  kpiUnderwaterShort: string;
  kpiVarTitle: string;
  kpiCvarShort: string;
  kpiParamShort: string;
  kpiIrTitle: string;
  kpiBenchDdShort: string;
  applyMinVol: string;
  rollingRiskTitle: string;
  rollingRiskSub: string;
  rollingTabVol: string;
  rollingTabBeta: string;
  rollingTabSharpe: string;
  rollingInsufficient: string;
  distTitle: string;
  distSub: string;
  distHistSeries: string;
  distNormSeries: string;
  distXAxis: string;
  distYAxis: string;
  distSkew: string;
  distKurt: string;
  distMeanStd: string;
  corrTitle: string;
  corrSub: string;
  corrSingleAsset: string;
  exportPngLabel: string;
}

export const PORTFOLIO_EXTRA_TEXT: Record<Locale, PortfolioExtraText> = {
  "zh-TW": {
    customAllocation: "自訂配置",
    addedNotice: "已加入組合（預設 10% 權重）",
    alreadyInNotice: "已於目前組合中",
    exportCsv: "匯出 .csv",
    windowLabel: "回測時間視窗",
    actualWindowLabel: "實際視窗",
    tradingDaysUnit: "交易日",
    kpiCagrTitle: "年化報酬 (CAGR)",
    kpiExcessShort: "超額",
    kpiVolTitle: "年化波動率",
    kpiTeShort: "追蹤誤差 TE",
    kpiSharpeTitle: "夏普比率 (Sharpe)",
    kpiSortinoShort: "索提諾 Sortino",
    kpiMaxDdTitle: "最大回撤 (MaxDD)",
    kpiCalmarShort: "Calmar",
    kpiUnderwaterShort: "最長水下",
    kpiVarTitle: "95% / 99% VaR (單日)",
    kpiCvarShort: "CVaR",
    kpiParamShort: "參數法 95%",
    kpiIrTitle: "資訊比率 (IR)",
    kpiBenchDdShort: "基準 MaxDD",
    applyMinVol: "套用最小波動權重",
    rollingRiskTitle: "滾動 252 日風險追蹤",
    rollingRiskSub: "無前視偏差之 1 年滾動窗口指標",
    rollingTabVol: "滾動波動率 (%)",
    rollingTabBeta: "滾動 Beta",
    rollingTabSharpe: "滾動夏普比率",
    rollingInsufficient: "目前回測區間不足 252 個交易日，請切換至 3Y 或更長區間以檢視 252 日滾動指標。",
    distTitle: "日報酬分佈與尾端風險",
    distSub: "實際日報酬頻率直方圖疊加常態分佈理論曲線與 VaR 警戒線",
    distHistSeries: "實際頻率 (%)",
    distNormSeries: "常態理論曲線 (%)",
    distXAxis: "日報酬率 (%)",
    distYAxis: "頻率 (%)",
    distSkew: "偏態 (Skew)",
    distKurt: "超額峰態 (Kurt)",
    distMeanStd: "日均 / 日波動",
    corrTitle: "組合內部資產相關性矩陣",
    corrSub: "回測區間內目前持倉資產之兩兩 Pearson 相關係數（-1.0 至 +1.0）",
    corrSingleAsset: "目前僅持有單一資產，加入 2 檔以上資產即可檢視組合內部相關性矩陣。",
    exportPngLabel: "下載圖表 PNG",
  },
  "zh-CN": {
    customAllocation: "自定义配置",
    addedNotice: "已加入组合（默认 10% 权重）",
    alreadyInNotice: "已在当前组合中",
    exportCsv: "导出 .csv",
    windowLabel: "回测时间窗口",
    actualWindowLabel: "实际窗口",
    tradingDaysUnit: "交易日",
    kpiCagrTitle: "年化回报 (CAGR)",
    kpiExcessShort: "超额",
    kpiVolTitle: "年化波动率",
    kpiTeShort: "跟踪误差 TE",
    kpiSharpeTitle: "夏普比率 (Sharpe)",
    kpiSortinoShort: "索提诺 Sortino",
    kpiMaxDdTitle: "最大回撤 (MaxDD)",
    kpiCalmarShort: "Calmar",
    kpiUnderwaterShort: "最长水下",
    kpiVarTitle: "95% / 99% VaR (单日)",
    kpiCvarShort: "CVaR",
    kpiParamShort: "参数法 95%",
    kpiIrTitle: "信息比率 (IR)",
    kpiBenchDdShort: "基准 MaxDD",
    applyMinVol: "应用最小波动权重",
    rollingRiskTitle: "滚动 252 日风险追踪",
    rollingRiskSub: "无前视偏差之 1 年滚动窗口指标",
    rollingTabVol: "滚动波动率 (%)",
    rollingTabBeta: "滚动 Beta",
    rollingTabSharpe: "滚动夏普比率",
    rollingInsufficient: "当前回测区间不足 252 个交易日，请切换至 3Y 或更长区间以查看 252 日滚动指标。",
    distTitle: "日回报分布与尾部风险",
    distSub: "实际日回报频率直方图叠加正态分布理论曲线与 VaR 警戒线",
    distHistSeries: "实际频率 (%)",
    distNormSeries: "正态理论曲线 (%)",
    distXAxis: "日回报率 (%)",
    distYAxis: "频率 (%)",
    distSkew: "偏度 (Skew)",
    distKurt: "超额峰度 (Kurt)",
    distMeanStd: "日均 / 日波动",
    corrTitle: "组合内部资产相关性矩阵",
    corrSub: "回测区间内当前持仓资产的两两 Pearson 相关系数（-1.0 至 +1.0）",
    corrSingleAsset: "当前仅持有单一资产，添加 2 只以上资产即可查看组合内部相关性矩阵。",
    exportPngLabel: "下载图表 PNG",
  },
  en: {
    customAllocation: "Custom Allocation",
    addedNotice: "added to portfolio (10% weight)",
    alreadyInNotice: "already in portfolio",
    exportCsv: "Export .csv",
    windowLabel: "Backtest Window",
    actualWindowLabel: "Active Window",
    tradingDaysUnit: "trading days",
    kpiCagrTitle: "Ann. Return (CAGR)",
    kpiExcessShort: "Excess",
    kpiVolTitle: "Ann. Volatility",
    kpiTeShort: "Tracking Error",
    kpiSharpeTitle: "Sharpe Ratio",
    kpiSortinoShort: "Sortino",
    kpiMaxDdTitle: "Max Drawdown",
    kpiCalmarShort: "Calmar",
    kpiUnderwaterShort: "Underwater",
    kpiVarTitle: "95% / 99% VaR (1D)",
    kpiCvarShort: "CVaR",
    kpiParamShort: "Param 95%",
    kpiIrTitle: "Information Ratio",
    kpiBenchDdShort: "Bench MaxDD",
    applyMinVol: "Apply Min Vol Weights",
    rollingRiskTitle: "Rolling 252D Risk Analytics",
    rollingRiskSub: "Zero-lookahead 1-year rolling risk and performance tracking",
    rollingTabVol: "Rolling Vol (%)",
    rollingTabBeta: "Rolling Beta",
    rollingTabSharpe: "Rolling Sharpe",
    rollingInsufficient: "Fewer than 252 trading days in the selected window. Switch to 3Y or longer to inspect 252D rolling analytics.",
    distTitle: "Daily Return Distribution & Tail Risk",
    distSub: "Empirical daily return histogram overlaid with normal curve and VaR thresholds",
    distHistSeries: "Empirical Freq (%)",
    distNormSeries: "Normal Curve (%)",
    distXAxis: "Daily Return (%)",
    distYAxis: "Frequency (%)",
    distSkew: "Skewness",
    distKurt: "Excess Kurtosis",
    distMeanStd: "Mean / Daily Vol",
    corrTitle: "Holdings Correlation Matrix",
    corrSub: "Pairwise Pearson correlation across current holdings over the active window (-1.0 to +1.0)",
    corrSingleAsset: "Single holding active. Add 2 or more assets to inspect the internal correlation matrix.",
    exportPngLabel: "Download chart PNG",
  },
};
