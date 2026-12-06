[English](README.md) | [繁體中文](README.zh-TW.md) | [简体中文](README.zh-CN.md)

# BetaAtlas

[![CI](https://github.com/solis925/beta-atlas/actions/workflows/ci.yml/badge.svg)](https://github.com/solis925/beta-atlas/actions/workflows/ci.yml)
[![Deploy GitHub Pages](https://github.com/solis925/beta-atlas/actions/workflows/deploy-pages.yml/badge.svg)](https://github.com/solis925/beta-atlas/actions/workflows/deploy-pages.yml)
[![Daily Market Data Update](https://github.com/solis925/beta-atlas/actions/workflows/daily-data-update.yml/badge.svg)](https://github.com/solis925/beta-atlas/actions/workflows/daily-data-update.yml)

**線上網站：** https://solis925.github.io/beta-atlas/

**BetaAtlas** 是一個開源、純靜態架構的公開美股數據分析平台，整合 **CNN 恐慌與貪婪指數（Fear & Greed）** 及其 7 大底層驅動因子、**11 大板塊相對輪動圖（RRG）**、跨資產相關性體制對比，以及於瀏覽器端即時運算的 **投資組合風險與壓力測試實驗室**。

網頁介面支援 **繁體中文（預設）**、**簡體中文** 與 **英文** 即時切換。

---

## 系統架構

```mermaid
flowchart LR
    A["GitHub Actions 定時排程<br/>(美股交易日 UTC 22:30)"] --> B["Python ETL 數據管線<br/>CNN Fear & Greed + yfinance (48 隻標的)"]
    B --> C["指標計算與契約校驗<br/>RRG · Z-Score · RSI · 相關性 · 情緒統計"]
    C --> D["靜態 JSON 快照<br/>frontend/public/data/*.json"]
    D -->|數據變動即觸發 workflow_call| E["Next.js 15 靜態匯出<br/>output: export + .nojekyll"]
    E --> F["GitHub Pages CDN<br/>solis925.github.io/beta-atlas/"]
    F --> G["瀏覽器端風險運算引擎 (TypeScript)<br/>VaR/CVaR · 風險貢獻 · 危機壓力測試 · 有效前緣"]
```

### 核心設計特點
- **無後端瓶頸的靜態架構**：所有外部行情（CNN 情緒數據及 48 隻公開 ETF 與藍籌股近 20 年日線數據）於每個美股交易日收盤後由 GitHub Actions 統一抓取驗證並輸出靜態 JSON（未壓縮約 1.7 MB，Gzip 後約 550 KB），無伺服器冷啟動或高併發限流問題。
- **按需懶加載（Lazy Loading）**：進站首載僅讀取約 65 KB 情緒與板塊快照；20 年完整價格矩陣（`universe_prices.json`）僅於切換至「組合風險實驗室」時才載入，並在用戶瀏覽器內完成全部計算。
- **上游異常降級保護**：若 CNN 接口暫時受限或超時，爬蟲會自動進行指數退避重試並安全回退至前一日有效快照（`meta.cnn_status = "fallback_cached"`），同時長期增量歸檔累積歷史情緒序列。

---

## 核心模組

1. **市場情緒與雷達（Sentiment & Radar）**
   - CNN Fear & Greed 半圓儀表盤（`0–100`）、歷史基準對比（昨收／1 週／1 月／1 年）、增量歸檔走勢圖及 7 大底層驅動因子拆解。
   - **無前視偏差情緒體制統計**：嚴格區分「滯後一日（`t-1`）條件報酬」與「同日描述性統計」，觀察不同恐慌/貪婪區間下 `SPY`、`QQQ`、`TLT`、`GLD` 的表現。
   - **公開市場異動掃描表**：支援分類篩選與欄位排序，追蹤 48 隻公開標的之 1D/5D/20D 漲跌、RSI(14)、20 日量能 Z-Score 異動及距 52 週高點距離。

2. **板塊輪動圖（Sector Rotation）**
   - **互動式 11 大板塊 RRG 輪動圖**：以 `SPY` 為基準計算週線標準化 `RS-Ratio` 與 `RS-Momentum`（領先 / 轉弱 / 落後 / 改善 四象限），支援切換 `4W / 8W / 12W / 26W` 尾巴長度、時間軸回放滑桿及點擊檢視近 60 日相對走勢。
   - **跨資產相關性體制矩陣**：一鍵切換比較 `近 60 日`、`20 年全期（2006 至今）` 及 `高恐慌期（VIX > 25）` 下 `SPY`、`QQQ`、`TLT`、`GLD`、`USO`、`^VIX` 的相關係數變化。

3. **組合風險實驗室（Portfolio Risk Lab）**
   - **瀏覽器端即時分析**：支援每月固定權重再平衡與買入持有漂移對比、累積淨值與水下回撤曲線、CAGR、波動率、Sharpe / Sortino / Calmar、歷史與參數法 VaR / CVaR（95% / 99%）、追蹤誤差、資訊比率、滾動 1Y/3Y 勝率及月度報酬年曆。
   - **資金權重 vs 風險貢獻拆解**：以協方差矩陣計算各資產邊際波動貢獻比例（$RC_i\% = w_i (\Sigma w)_i / w^\top \Sigma w$，總和恆等 `100%`）。
   - **嚴格缺歷史處理合約（Missing History Contract）**：於 `2008 金融海嘯`、`2020 疫情衝擊`、`2022 加息熊市` 等壓力測試視窗檢查每隻標的 `first_date`；較晚上市標的（例如 `XLRE` 於 `2015-10` 上市）會被明確剔除並顯示覆蓋權重警告，對當時已上市資產重新歸一化計算。
   - **蒙地卡羅有效前緣與網址分享**：固定隨機種子 Dirichlet 模擬 2,400+ 組配置並支援一鍵套用最大夏普權重，支援 `?assets=SPY:60,IEF:40` 無狀態網址分享及匯出 Markdown 報告。

---

## 畫面預覽

### 板塊輪動圖與跨資產相關性體制
![板塊輪動圖](docs/screenshots/sector-rotation.png)

### 組合風險實驗室與蒙地卡羅有效前緣
![組合風險實驗室](docs/screenshots/portfolio-risk-lab.png)

---

## 本地開發與測試

```bash
# 1. 安裝 Python 依賴並執行 ETL 測試
pip install -r requirements.txt
python -m pytest data_pipeline/tests -v

# 2. 重新建置最新公開數據快照（選用）
python -m data_pipeline.build_static_data

# 3. 安裝前端依賴、執行 Vitest 單元測試與靜態匯出建置
cd frontend
npm install
npm test
npm run build
```

> **排程提示**：依 GitHub 規則，公開倉庫若連續 60 日沒有任何手動 commit 會自動暫停排程工作流，屆時可於倉庫的 **Actions** 頁面點擊啟用恢復。

---

*免責聲明：BetaAtlas 僅使用公開市場數據作研究與教育用途，本網站任何內容均不構成任何投資建議。*
