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
  // 初始投入資金、DCA 與淨值/座標切換
  initialCapitalLabel: string;
  monthlyDcaLabel: string;
  scaleModeIndex: string;
  scaleModeDollar: string;
  axisScaleLinear: string;
  axisScaleLog: string;
  kpiEndingValue: string;
  kpiTotalContrib: string;
  kpiNetProfit: string;
  kpiMaxDdDollar: string;
  kpiVarDollar: string;
  dcaSummaryNote: string;
  // 一鍵機構配置與精確效率前緣
  optBarLabel: string;
  applyEqualWeight: string;
  applyRiskParity: string;
  applyMaxDiv: string;
  applyMaxSharpeShort: string;
  applyMinVolShort: string;
  frontierExactSeries: string;
  frontierSampledSeries: string;
  frontierMethodNote: string;
  // A/B 快照對比
  pinSnapshotBtn: string;
  snapshotPinnedBadge: string;
  clearSnapshotBtn: string;
  vsSnapshotPrefix: string;
  snapshotEquityLegend: string;
  snapshotDdLegend: string;
  // 頁內快捷錨點、匯出選單與容錯提示
  anchorKpi: string;
  anchorCurves: string;
  anchorRisk: string;
  anchorFactors: string;
  anchorStress: string;
  anchorForecast: string;
  anchorCalendar: string;
  exportMenuLabel: string;
  printReportBtn: string;
  clipboardFallbackHint: string;
  invalidTickersWarning: string;
  resetDefaultPortfolioBtn: string;
  zeroWeightWarning: string;
  allAssetsAddedHint: string;
  stressTxCostNote: string;
  retryPricesBtn: string;
  // 進階尾部指標與 Top-5 回撤表
  advancedStatsTitle: string;
  advancedStatsSub: string;
  statDailyWinRate: string;
  statMonthlyWinRate: string;
  statProfitFactor: string;
  statPayoffRatio: string;
  statOmega: string;
  statTailRatio: string;
  statUlcer: string;
  statMartin: string;
  statCfVar95: string;
  topDdTitle: string;
  topDdSub: string;
  colDdRank: string;
  colDdPeak: string;
  colDdTrough: string;
  colDdRecovery: string;
  colDdDepth: string;
  colDdDuration: string;
  ddUnrecovered: string;
  ddNoEpisodes: string;
  // 6 因子 Proxy OLS 歸因
  factorTitle: string;
  factorSub: string;
  factorR2Label: string;
  factorAlphaLabel: string;
  colFactor: string;
  colFactorProxy: string;
  colFactorBeta: string;
  colFactorTstat: string;
  factorMarket: string;
  factorDuration: string;
  factorCredit: string;
  factorSize: string;
  factorStyle: string;
  factorGold: string;
  factorInsufficient: string;
  // 假設宏觀衝擊模擬器
  shockTitle: string;
  shockSub: string;
  shockEquityLabel: string;
  shockBondLabel: string;
  shockOilLabel: string;
  shockEstImpact: string;
  shockResetBtn: string;
  shockPresetStagflation: string;
  shockPresetCrash: string;
  shockPresetRatesUp: string;
  shockMethodNote: string;
  // Block Bootstrap 前向扇形圖
  forecastTitle: string;
  forecastSub: string;
  forecastHorizonLabel: string;
  forecastH1y: string;
  forecastH3y: string;
  forecastH5y: string;
  forecastP5: string;
  forecastP25: string;
  forecastP50: string;
  forecastP75: string;
  forecastP95: string;
  forecastLossProb: string;
  forecastMedianEnd: string;
  forecastPathsNote: string;
  forecastInsufficient: string;
  // 逐資產績效與風險歸因貢獻 + 資料受限標示
  anchorAttribution: string;
  attribTitle: string;
  attribSub: string;
  attribModeCum: string;
  attribModeAnn: string;
  attribModeDollar: string;
  attribModeMaxDd: string;
  attribCompareTitle: string;
  attribCompareSub: string;
  attribLegendWeight: string;
  attribLegendReturn: string;
  attribLegendRisk: string;
  attribColTicker: string;
  attribColTargetW: string;
  attribColAvgW: string;
  attribColStandaloneCagr: string;
  attribColCumContrib: string;
  attribColAnnContrib: string;
  attribColDollarPnl: string;
  attribColRiskContrib: string;
  attribColEfficiency: string;
  attribColMaxDdContrib: string;
  attribTotalRow: string;
  attribCarinoNote: string;
  attribMaxDdNote: string;
  limitingTickerPrefix: string;
  limitingTickerSuffix: string;
  assetStartDateLabel: string;
  effectiveWindowLabel: string;
  // 組合健康與分散度診斷卡
  healthTitle: string;
  healthEffWeight: string;
  healthEffRisk: string;
  healthDivRatio: string;
  healthMaxRisk: string;
  healthDdDrag: string;
  healthDdHedge: string;
  healthNoHedge: string;
  // 5 種再平衡頻率橫向比較表
  rebalCmpTitle: string;
  rebalCmpSub: string;
  rebalCmpActiveBadge: string;
  rebalCmpColTurnover: string;
  rebalCmpColCostDrag: string;
  // 本地收藏自訂組合
  savedTitle: string;
  savedSaveBtn: string;
  savedPlaceholder: string;
  savedEmpty: string;
  savedLimitHint: string;
  savedLoadAria: string;
  savedDeleteAria: string;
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
    rollingRiskSub: "無前視偏差之 1 年滾動視窗指標",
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
    initialCapitalLabel: "初始投入資金 ($)",
    monthlyDcaLabel: "每月定投 ($)",
    scaleModeIndex: "指數化 (100)",
    scaleModeDollar: "美元金額 ($)",
    axisScaleLinear: "線性",
    axisScaleLog: "對數 Log",
    kpiEndingValue: "期末資產總值",
    kpiTotalContrib: "累計投入成本",
    kpiNetProfit: "淨損益",
    kpiMaxDdDollar: "最大帳面回撤 ($)",
    kpiVarDollar: "單日 95%/99% VaR ($)",
    dcaSummaryNote: "含每月定期定額投入模擬",
    optBarLabel: "一鍵機構配置",
    applyEqualWeight: "等權 (1/N)",
    applyRiskParity: "風險平價 (ERC)",
    applyMaxDiv: "最大分散度",
    applyMaxSharpeShort: "最大夏普",
    applyMinVolShort: "最小波動",
    frontierExactSeries: "精確效率前緣",
    frontierSampledSeries: "隨機抽樣點雲",
    frontierMethodNote: "平滑曲線為凸優化精確前緣，散點為 Dirichlet 隨機配置對照",
    pinSnapshotBtn: "鎖定對照快照",
    snapshotPinnedBadge: "已鎖定基準快照",
    clearSnapshotBtn: "清除快照",
    vsSnapshotPrefix: "較快照",
    snapshotEquityLegend: "基準快照",
    snapshotDdLegend: "基準快照回撤 %",
    anchorKpi: "核心指標",
    anchorCurves: "淨值與回撤",
    anchorRisk: "風險與分佈",
    anchorFactors: "因子與尾部",
    anchorStress: "壓力與前緣",
    anchorForecast: "前向模擬",
    anchorCalendar: "月度年曆",
    exportMenuLabel: "匯出報告",
    printReportBtn: "列印 / 儲存 PDF",
    clipboardFallbackHint: "瀏覽器限制自動複製，請手動複製網址或下載檔案",
    invalidTickersWarning: "已略過無效或不可投資標的：",
    resetDefaultPortfolioBtn: "還原預設 60/40",
    zeroWeightWarning: "所有標的權重皆為 0%，請至少設定一檔大於 0% 的配置。",
    allAssetsAddedHint: "所有可投資標的均已加入組合",
    stressTxCostNote: "壓力測試已同步套用目前設定之交易成本與再平衡模式",
    retryPricesBtn: "重新載入價格矩陣",
    advancedStatsTitle: "進階尾部風控與勝率剖析",
    advancedStatsSub: "涵蓋非對稱尾端風險、連續回撤痛感與勝率盈虧結構",
    statDailyWinRate: "日勝率",
    statMonthlyWinRate: "月勝率",
    statProfitFactor: "盈虧比 (PF)",
    statPayoffRatio: "賺賠比 (Payoff)",
    statOmega: "Omega 比率",
    statTailRatio: "尾部比 (P95/P5)",
    statUlcer: "潰瘍指數 (Ulcer)",
    statMartin: "Martin 比率",
    statCfVar95: "CF 修正 95% VaR",
    topDdTitle: "歷史前五大回撤生命週期",
    topDdSub: "由高點起跌至谷底及完全修復之完整區間統計",
    colDdRank: "#",
    colDdPeak: "起跌高點",
    colDdTrough: "波段谷底",
    colDdRecovery: "收復日期",
    colDdDepth: "最大跌幅",
    colDdDuration: "下跌 / 修復天數",
    ddUnrecovered: "尚未收復",
    ddNoEpisodes: "回測區間內無顯著回撤事件。",
    factorTitle: "6 因子 Proxy 多元回歸歸因 (OLS)",
    factorSub: "以公開 ETF 價差拆解組合之市場、久期、信用、規模、風格與抗通膨曝險",
    factorR2Label: "解釋力 R²",
    factorAlphaLabel: "殘差年化 Alpha",
    colFactor: "風險因子",
    colFactorProxy: "公開代理變數",
    colFactorBeta: "因子 Beta",
    colFactorTstat: "t 統計量",
    factorMarket: "市場風險",
    factorDuration: "利率久期",
    factorCredit: "信用利差",
    factorSize: "小型股規模",
    factorStyle: "成長 vs 價值",
    factorGold: "黃金抗通膨",
    factorInsufficient: "共同歷史樣本不足，無法進行穩定多元因子回歸。",
    shockTitle: "假設宏觀情境衝擊模擬器",
    shockSub: "依歷史條件協方差推估極端宏觀波動下之組合預估損益",
    shockEquityLabel: "美股衝擊 (SPY)",
    shockBondLabel: "長債衝擊 (TLT)",
    shockOilLabel: "原油衝擊 (USO)",
    shockEstImpact: "預估組合衝擊",
    shockResetBtn: "歸零重設",
    shockPresetStagflation: "停滯性通膨",
    shockPresetCrash: "股市崩盤",
    shockPresetRatesUp: "利率急升",
    shockMethodNote: "條件期望估算 E[r | 衝擊]，反映歷史線性共變關係，非保證結果。",
    forecastTitle: "Block Bootstrap 蒙地卡羅前向模擬",
    forecastSub: "保留波動聚集與肥尾特性之區段抽樣前向淨值扇形區間（1,000 條路徑）",
    forecastHorizonLabel: "模擬年限",
    forecastH1y: "1 年",
    forecastH3y: "3 年",
    forecastH5y: "5 年",
    forecastP5: "P5 (極端保守)",
    forecastP25: "P25",
    forecastP50: "P50 (中位數)",
    forecastP75: "P75",
    forecastP95: "P95 (樂觀情境)",
    forecastLossProb: "期末虧損機率",
    forecastMedianEnd: "中位期末市值",
    forecastPathsNote: "固定種子 L=10 日區塊抽樣，結果可完全重現",
    forecastInsufficient: "歷史交易日不足，無法執行前向 Bootstrap 模擬。",
    anchorAttribution: "逐資產歸因",
    attribTitle: "逐資產績效與風險歸因貢獻",
    attribSub: "以 Carino 幾何連結拆解每檔持倉對組合累積報酬、年化報酬、美元損益與最大回撤的真實貢獻",
    attribModeCum: "累積貢獻 %",
    attribModeAnn: "年化貢獻 %",
    attribModeDollar: "美元損益 ($)",
    attribModeMaxDd: "最大回撤貢獻 %",
    attribCompareTitle: "權重 vs 報酬貢獻 vs 風險貢獻",
    attribCompareSub: "一眼辨識各資產「佔多少資金、賺多少報酬、扛多少風險」的效率結構",
    attribLegendWeight: "平均資金權重 %",
    attribLegendReturn: "報酬貢獻佔比 %",
    attribLegendRisk: "風險貢獻佔比 %",
    attribColTicker: "標的",
    attribColTargetW: "目標權重",
    attribColAvgW: "平均權重",
    attribColStandaloneCagr: "獨立年化",
    attribColCumContrib: "累積貢獻",
    attribColAnnContrib: "年化貢獻",
    attribColDollarPnl: "美元損益",
    attribColRiskContrib: "風險貢獻",
    attribColEfficiency: "報酬/風險比",
    attribColMaxDdContrib: "MaxDD 貢獻",
    attribTotalRow: "組合合計",
    attribCarinoNote: "採用 Carino 對數平滑連結，各標的累積貢獻精確加總等於組合總報酬。",
    attribMaxDdNote: "MaxDD 貢獻反映組合最深回撤（高點至谷底）期間各標的之幾何拖累佔比。",
    limitingTickerPrefix: "共同起始日受限於",
    limitingTickerSuffix: "（上市起始日）",
    assetStartDateLabel: "上市起始日",
    effectiveWindowLabel: "有效回測視窗",
    healthTitle: "組合健康與分散度診斷",
    healthEffWeight: "有效權重標的數",
    healthEffRisk: "有效風險標的數",
    healthDivRatio: "分散化比率 (DR)",
    healthMaxRisk: "最大風險來源",
    healthDdDrag: "最大回撤拖累",
    healthDdHedge: "最佳回撤對沖",
    healthNoHedge: "無正貢獻對沖",
    rebalCmpTitle: "5 種再平衡頻率橫向對比",
    rebalCmpSub: "同配置與同交易成本下，比較不同再平衡節奏之報酬、回撤、換手與成本拖累",
    rebalCmpActiveBadge: "目前採用",
    rebalCmpColTurnover: "年化換手率",
    rebalCmpColCostDrag: "成本拖累",
    savedTitle: "我的收藏組合",
    savedSaveBtn: "收藏目前組合",
    savedPlaceholder: "輸入組合名稱（如：全球防禦版）",
    savedEmpty: "尚未收藏任何自訂組合，資料僅存於本機瀏覽器。",
    savedLimitHint: "最多可於本機保存 12 組自訂配置",
    savedLoadAria: "載入收藏組合",
    savedDeleteAria: "刪除收藏組合",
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
    rollingRiskSub: "无前视偏差的 1 年滚动窗口指标",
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
    initialCapitalLabel: "初始投入资金 ($)",
    monthlyDcaLabel: "每月定投 ($)",
    scaleModeIndex: "指数化 (100)",
    scaleModeDollar: "美元金额 ($)",
    axisScaleLinear: "线性",
    axisScaleLog: "对数 Log",
    kpiEndingValue: "期末资产总值",
    kpiTotalContrib: "累计投入成本",
    kpiNetProfit: "净损益",
    kpiMaxDdDollar: "最大账面回撤 ($)",
    kpiVarDollar: "单日 95%/99% VaR ($)",
    dcaSummaryNote: "含每月定期定额投入模拟",
    optBarLabel: "一键机构配置",
    applyEqualWeight: "等权 (1/N)",
    applyRiskParity: "风险平价 (ERC)",
    applyMaxDiv: "最大分散度",
    applyMaxSharpeShort: "最大夏普",
    applyMinVolShort: "最小波动",
    frontierExactSeries: "精确有效前沿",
    frontierSampledSeries: "随机抽样点云",
    frontierMethodNote: "平滑曲线为凸优化精确前沿，散点为 Dirichlet 随机配置对照",
    pinSnapshotBtn: "锁定对照快照",
    snapshotPinnedBadge: "已锁定基准快照",
    clearSnapshotBtn: "清除快照",
    vsSnapshotPrefix: "较快照",
    snapshotEquityLegend: "基准快照",
    snapshotDdLegend: "基准快照回撤 %",
    anchorKpi: "核心指标",
    anchorCurves: "净值与回撤",
    anchorRisk: "风险与分布",
    anchorFactors: "因子与尾部",
    anchorStress: "压力与前沿",
    anchorForecast: "前向模拟",
    anchorCalendar: "月度年历",
    exportMenuLabel: "导出报告",
    printReportBtn: "打印 / 保存 PDF",
    clipboardFallbackHint: "浏览器限制自动复制，请手动复制网址或下载文件",
    invalidTickersWarning: "已略过无效或不可投资标的：",
    resetDefaultPortfolioBtn: "还原默认 60/40",
    zeroWeightWarning: "所有标的权重均为 0%，请至少设置一只大于 0% 的配置。",
    allAssetsAddedHint: "所有可投资标的均已加入组合",
    stressTxCostNote: "压力测试已同步应用当前设置的交易成本与再平衡模式",
    retryPricesBtn: "重新加载价格矩阵",
    advancedStatsTitle: "进阶尾部风控与胜率剖析",
    advancedStatsSub: "涵盖非对称尾部风险、连续回撤痛感与胜率盈亏结构",
    statDailyWinRate: "日胜率",
    statMonthlyWinRate: "月胜率",
    statProfitFactor: "盈亏比 (PF)",
    statPayoffRatio: "赚赔比 (Payoff)",
    statOmega: "Omega 比率",
    statTailRatio: "尾部比 (P95/P5)",
    statUlcer: "溃疡指数 (Ulcer)",
    statMartin: "Martin 比率",
    statCfVar95: "CF 修正 95% VaR",
    topDdTitle: "历史前五大回撤生命周期",
    topDdSub: "由高点起跌至谷底及完全修复的完整区间统计",
    colDdRank: "#",
    colDdPeak: "起跌高点",
    colDdTrough: "波段谷底",
    colDdRecovery: "收复日期",
    colDdDepth: "最大跌幅",
    colDdDuration: "下跌 / 修复天数",
    ddUnrecovered: "尚未收复",
    ddNoEpisodes: "回测区间内无显著回撤事件。",
    factorTitle: "6 因子 Proxy 多元回归归因 (OLS)",
    factorSub: "以公开 ETF 价差拆解组合的市场、久期、信用、规模、风格与抗通胀敞口",
    factorR2Label: "解释力 R²",
    factorAlphaLabel: "残差年化 Alpha",
    colFactor: "风险因子",
    colFactorProxy: "公开代理变量",
    colFactorBeta: "因子 Beta",
    colFactorTstat: "t 统计量",
    factorMarket: "市场风险",
    factorDuration: "利率久期",
    factorCredit: "信用利差",
    factorSize: "小盘股规模",
    factorStyle: "成长 vs 价值",
    factorGold: "黄金抗通胀",
    factorInsufficient: "共同历史样本不足，无法进行稳定多元因子回归。",
    shockTitle: "假设宏观情景冲击模拟器",
    shockSub: "依历史条件协方差推估极端宏观波动下的组合预估损益",
    shockEquityLabel: "美股冲击 (SPY)",
    shockBondLabel: "长债冲击 (TLT)",
    shockOilLabel: "原油冲击 (USO)",
    shockEstImpact: "预估组合冲击",
    shockResetBtn: "归零重置",
    shockPresetStagflation: "滞胀冲击",
    shockPresetCrash: "股市崩盘",
    shockPresetRatesUp: "利率急升",
    shockMethodNote: "条件期望估算 E[r | 冲击]，反映历史线性协变关系，非保证结果。",
    forecastTitle: "Block Bootstrap 蒙特卡洛前向模拟",
    forecastSub: "保留波动聚集与肥尾特性的分段抽样前向净值扇形区间（1,000 条路径）",
    forecastHorizonLabel: "模拟年限",
    forecastH1y: "1 年",
    forecastH3y: "3 年",
    forecastH5y: "5 年",
    forecastP5: "P5 (极端保守)",
    forecastP25: "P25",
    forecastP50: "P50 (中位数)",
    forecastP75: "P75",
    forecastP95: "P95 (乐观情景)",
    forecastLossProb: "期末亏损概率",
    forecastMedianEnd: "中位期末市值",
    forecastPathsNote: "固定种子 L=10 日区块抽样，结果可完全重现",
    forecastInsufficient: "历史交易日不足，无法执行前向 Bootstrap 模拟。",
    anchorAttribution: "逐资产归因",
    attribTitle: "逐资产绩效与风险归因贡献",
    attribSub: "以 Carino 几何链接拆解每只持仓对组合累计回报、年化回报、美元损益与最大回撤的真实贡献",
    attribModeCum: "累计贡献 %",
    attribModeAnn: "年化贡献 %",
    attribModeDollar: "美元损益 ($)",
    attribModeMaxDd: "最大回撤贡献 %",
    attribCompareTitle: "权重 vs 回报贡献 vs 风险贡献",
    attribCompareSub: "一眼辨识各资产“占多少资金、赚多少回报、扛多少风险”的效率结构",
    attribLegendWeight: "平均资金权重 %",
    attribLegendReturn: "回报贡献占比 %",
    attribLegendRisk: "风险贡献占比 %",
    attribColTicker: "标的",
    attribColTargetW: "目标权重",
    attribColAvgW: "平均权重",
    attribColStandaloneCagr: "独立年化",
    attribColCumContrib: "累计贡献",
    attribColAnnContrib: "年化贡献",
    attribColDollarPnl: "美元损益",
    attribColRiskContrib: "风险贡献",
    attribColEfficiency: "回报/风险比",
    attribColMaxDdContrib: "MaxDD 贡献",
    attribTotalRow: "组合合计",
    attribCarinoNote: "采用 Carino 对数平滑链接，各标的累计贡献精确加总等于组合总回报。",
    attribMaxDdNote: "MaxDD 贡献反映组合最深回撤（高点至谷底）期间各标的的几何拖累占比。",
    limitingTickerPrefix: "共同起始日受限于",
    limitingTickerSuffix: "（上市起始日）",
    assetStartDateLabel: "上市起始日",
    effectiveWindowLabel: "有效回测窗口",
    healthTitle: "组合健康与分散度诊断",
    healthEffWeight: "有效权重标的数",
    healthEffRisk: "有效风险标的数",
    healthDivRatio: "分散化比率 (DR)",
    healthMaxRisk: "最大风险来源",
    healthDdDrag: "最大回撤拖累",
    healthDdHedge: "最佳回撤对冲",
    healthNoHedge: "无正贡献对冲",
    rebalCmpTitle: "5 种再平衡频率横向对比",
    rebalCmpSub: "同配置与同交易成本下，比较不同再平衡节奏的回报、回撤、换手与成本拖累",
    rebalCmpActiveBadge: "当前采用",
    rebalCmpColTurnover: "年化换手率",
    rebalCmpColCostDrag: "成本拖累",
    savedTitle: "我的收藏组合",
    savedSaveBtn: "收藏当前组合",
    savedPlaceholder: "输入组合名称（如：全球防御版）",
    savedEmpty: "尚未收藏任何自定义组合，数据仅存于本地浏览器。",
    savedLimitHint: "最多可在本地保存 12 组自定义配置",
    savedLoadAria: "加载收藏组合",
    savedDeleteAria: "删除收藏组合",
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
    initialCapitalLabel: "Initial Capital ($)",
    monthlyDcaLabel: "Monthly DCA ($)",
    scaleModeIndex: "Indexed (100)",
    scaleModeDollar: "Dollar Value ($)",
    axisScaleLinear: "Linear",
    axisScaleLog: "Log Scale",
    kpiEndingValue: "Ending Value",
    kpiTotalContrib: "Total Invested",
    kpiNetProfit: "Net Gain / Loss",
    kpiMaxDdDollar: "Max Drawdown ($)",
    kpiVarDollar: "1D 95%/99% VaR ($)",
    dcaSummaryNote: "Includes monthly recurring DCA contributions",
    optBarLabel: "Institutional Presets",
    applyEqualWeight: "Equal Weight (1/N)",
    applyRiskParity: "Risk Parity (ERC)",
    applyMaxDiv: "Max Diversification",
    applyMaxSharpeShort: "Max Sharpe",
    applyMinVolShort: "Min Vol",
    frontierExactSeries: "Exact Efficient Frontier",
    frontierSampledSeries: "Random Allocations",
    frontierMethodNote: "Smooth curve shows convex-optimized frontier; dots show Dirichlet random allocations",
    pinSnapshotBtn: "Pin Snapshot",
    snapshotPinnedBadge: "Baseline Pinned",
    clearSnapshotBtn: "Clear Snapshot",
    vsSnapshotPrefix: "vs Pin",
    snapshotEquityLegend: "Pinned Baseline",
    snapshotDdLegend: "Pinned DD %",
    anchorKpi: "Overview",
    anchorCurves: "Curves",
    anchorRisk: "Risk & Dist",
    anchorFactors: "Factors & Tail",
    anchorStress: "Stress & Frontier",
    anchorForecast: "Forecast",
    anchorCalendar: "Calendar",
    exportMenuLabel: "Export",
    printReportBtn: "Print / Save PDF",
    clipboardFallbackHint: "Clipboard blocked by browser; please copy the URL or download the file",
    invalidTickersWarning: "Skipped invalid or non-investable tickers:",
    resetDefaultPortfolioBtn: "Reset to 60/40",
    zeroWeightWarning: "All holding weights are 0%. Set at least one positive weight to analyze.",
    allAssetsAddedHint: "All investable assets are already in the portfolio",
    stressTxCostNote: "Stress scenarios reflect the active rebalance schedule and transaction cost",
    retryPricesBtn: "Retry Price Matrix",
    advancedStatsTitle: "Tail Risk & Win-Rate Analytics",
    advancedStatsSub: "Asymmetric tail ratios, drawdown pain index, and return payoff structure",
    statDailyWinRate: "Daily Win Rate",
    statMonthlyWinRate: "Monthly Win Rate",
    statProfitFactor: "Profit Factor",
    statPayoffRatio: "Payoff Ratio",
    statOmega: "Omega Ratio",
    statTailRatio: "Tail Ratio (P95/P5)",
    statUlcer: "Ulcer Index",
    statMartin: "Martin Ratio",
    statCfVar95: "CF Mod. 95% VaR",
    topDdTitle: "Top-5 Historical Drawdown Episodes",
    topDdSub: "Peak-to-trough depth and recovery duration across major drawdowns",
    colDdRank: "#",
    colDdPeak: "Peak",
    colDdTrough: "Trough",
    colDdRecovery: "Recovery",
    colDdDepth: "Max Depth",
    colDdDuration: "Down / Recov (d)",
    ddUnrecovered: "Unrecovered",
    ddNoEpisodes: "No significant drawdown episodes in this window.",
    factorTitle: "6-Factor Proxy OLS Attribution",
    factorSub: "Public ETF spread regression decomposing market, duration, credit, size, style & gold exposure",
    factorR2Label: "R² Explained",
    factorAlphaLabel: "Residual Ann. Alpha",
    colFactor: "Factor",
    colFactorProxy: "Public Proxy",
    colFactorBeta: "Beta",
    colFactorTstat: "t-Stat",
    factorMarket: "Market",
    factorDuration: "Duration",
    factorCredit: "Credit",
    factorSize: "Size",
    factorStyle: "Style (Growth/Value)",
    factorGold: "Inflation / Gold",
    factorInsufficient: "Insufficient overlapping history for stable multi-factor regression.",
    shockTitle: "Hypothetical Macro Shock Simulator",
    shockSub: "Conditional covariance impact estimate under user-defined macro market shocks",
    shockEquityLabel: "US Equity Shock (SPY)",
    shockBondLabel: "Long Bond Shock (TLT)",
    shockOilLabel: "Crude Oil Shock (USO)",
    shockEstImpact: "Estimated Portfolio Impact",
    shockResetBtn: "Reset Shocks",
    shockPresetStagflation: "Stagflation",
    shockPresetCrash: "Equity Crash",
    shockPresetRatesUp: "Rate Spike",
    shockMethodNote: "Conditional expectation E[r | shock] from historical linear covariance; not a guarantee.",
    forecastTitle: "Block Bootstrap Forward Projection",
    forecastSub: "Volatility-clustering & fat-tail preserving forward wealth fan chart (1,000 paths)",
    forecastHorizonLabel: "Horizon",
    forecastH1y: "1Y",
    forecastH3y: "3Y",
    forecastH5y: "5Y",
    forecastP5: "P5 (Bear)",
    forecastP25: "P25",
    forecastP50: "P50 (Median)",
    forecastP75: "P75",
    forecastP95: "P95 (Bull)",
    forecastLossProb: "Loss Probability",
    forecastMedianEnd: "Median Ending Value",
    forecastPathsNote: "Seeded L=10D moving block bootstrap for deterministic reproducibility",
    forecastInsufficient: "Insufficient history to run forward bootstrap projection.",
    anchorAttribution: "Asset Attribution",
    attribTitle: "Per-Asset Performance & Risk Attribution",
    attribSub: "Carino geometric linking decomposing each holding's exact contribution to cumulative return, CAGR, USD P&L, and max drawdown",
    attribModeCum: "Cum. Contrib %",
    attribModeAnn: "Ann. Contrib %",
    attribModeDollar: "USD P&L ($)",
    attribModeMaxDd: "MaxDD Contrib %",
    attribCompareTitle: "Weight vs. Return Contrib vs. Risk Contrib",
    attribCompareSub: "Compare capital allocation, return share, and marginal risk share side by side",
    attribLegendWeight: "Avg Weight %",
    attribLegendReturn: "Return Share %",
    attribLegendRisk: "Risk Share %",
    attribColTicker: "Asset",
    attribColTargetW: "Target Wt",
    attribColAvgW: "Avg Wt",
    attribColStandaloneCagr: "Asset CAGR",
    attribColCumContrib: "Cum. Contrib",
    attribColAnnContrib: "Ann. Contrib",
    attribColDollarPnl: "USD P&L",
    attribColRiskContrib: "Risk Share",
    attribColEfficiency: "Ret / Risk",
    attribColMaxDdContrib: "MaxDD Contrib",
    attribTotalRow: "Portfolio Total",
    attribCarinoNote: "Carino logarithmic smoothing ensures per-asset cumulative contributions sum exactly to total portfolio return.",
    attribMaxDdNote: "MaxDD contribution reflects each holding's geometric drag during the portfolio's deepest peak-to-trough drawdown.",
    limitingTickerPrefix: "Common start date limited by",
    limitingTickerSuffix: "(inception)",
    assetStartDateLabel: "First Date",
    effectiveWindowLabel: "Effective Window",
    healthTitle: "Portfolio Health & Diversification",
    healthEffWeight: "Effective N (Weight)",
    healthEffRisk: "Effective N (Risk)",
    healthDivRatio: "Diversification Ratio",
    healthMaxRisk: "Top Risk Driver",
    healthDdDrag: "Top MaxDD Drag",
    healthDdHedge: "Best MaxDD Hedge",
    healthNoHedge: "No positive hedge",
    rebalCmpTitle: "5-Schedule Rebalance Comparison",
    rebalCmpSub: "Side-by-side return, drawdown, turnover, and fee drag under identical holdings & tx cost",
    rebalCmpActiveBadge: "Active",
    rebalCmpColTurnover: "Ann. Turnover",
    rebalCmpColCostDrag: "Cost Drag",
    savedTitle: "Saved Portfolios",
    savedSaveBtn: "Save Current",
    savedPlaceholder: "Name this allocation (e.g., Global Core)",
    savedEmpty: "No saved allocations yet. Stored locally in your browser.",
    savedLimitHint: "Up to 12 custom allocations stored locally",
    savedLoadAria: "Load saved portfolio",
    savedDeleteAria: "Delete saved portfolio",
  },
};
