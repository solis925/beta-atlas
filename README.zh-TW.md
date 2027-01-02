[English](README.md) | [繁體中文](README.zh-TW.md) | [简体中文](README.zh-CN.md)

# BetaAtlas

[![CI](https://github.com/solis925/beta-atlas/actions/workflows/ci.yml/badge.svg)](https://github.com/solis925/beta-atlas/actions/workflows/ci.yml)
[![Deploy GitHub Pages](https://github.com/solis925/beta-atlas/actions/workflows/deploy-pages.yml/badge.svg)](https://github.com/solis925/beta-atlas/actions/workflows/deploy-pages.yml)
[![Daily Market Data Update](https://github.com/solis925/beta-atlas/actions/workflows/daily-data-update.yml/badge.svg)](https://github.com/solis925/beta-atlas/actions/workflows/daily-data-update.yml)

**線上網站：** https://solis925.github.io/beta-atlas/

**BetaAtlas** 是一個開源、純靜態架構的機構級全球美股與跨資產數據分析平台，整合 **CNN 恐慌與貪婪指數**（含 84 檔全球市場廣度脈動條與關注清單）、**11 大板塊相對輪動圖（RRG）**、跨資產相關性體制對比，以及於瀏覽器端即時運算的 **投資組合風險、Carino 逐資產歸因、多因子回歸與樣本外動態實驗室**。

網頁介面支援 **繁體中文（預設）**、**簡體中文** 與 **英文** 即時切換，內建 **WCAG AA 驗證暗／淺雙主題**、**View Transitions 平滑過場**、無障礙 **`⌘K` / `Ctrl+K` 命令面板**、全域鍵盤快捷鍵（`1 / 2 / 3 / T / D / F`）、**全站資料覆蓋區間彈窗**，以及串聯 `.github/ISSUE_TEMPLATE/` 的 **內建意見回饋與 ETF 許願閉環**。

---

## 系統架構

```mermaid
flowchart LR
    A["GitHub Actions 定時排程<br/>(美股交易日 UTC 22:30)"] --> B["Python ETL 數據管線<br/>CNN Fear & Greed + yfinance (84 檔全球標的)"]
    B --> C["指標計算與契約校驗<br/>RRG · Z-Score · RSI · 相關性 · 情緒統計"]
    C --> D["靜態 JSON 快照<br/>frontend/public/data/*.json"]
    D -->|實質變動才觸發 workflow_call| E["Next.js 15 靜態匯出<br/>output: export + .nojekyll"]
    E --> F["GitHub Pages CDN<br/>solis925.github.io/beta-atlas/"]
    F --> G["瀏覽器端量化引擎 (TypeScript)<br/>Carino 歸因 · 凸優化器 · Walk-Forward OOS · OLS"]
```

### 核心設計與資料覆蓋透明度
- **84 檔全球跨資產標的池（2006–2026 完整 21 年價格矩陣）**：涵蓋美股與全球寬基（`SPY`, `QQQ`, `VT`, `RSP`）、11 大板塊、23 檔大型龍頭股（`TSM`, `AMD`, `PLTR`、Mag 7）、**國際市場**（`DXJ`, `EWJ`, `HEFA`, `VGK`, `EWT`, `EWY`, `INDA`, `FXI`, `EWZ`, `VXUS`）、**主題與因子 ETF**（`SMH`, `VNQ`, `ITA`, `ARKK`, `MTUM`, `SPMO`, `QUAL`, `USMV`, `VTV`, `VUG`, `AVUV`, `JEPI`, `JEPQ`）以及 **債券／商品／管理期貨 CTA／比特幣 ETF**（`AGG`, `SGOV`, `TIP`, `GDX`, `DBC`, `DBMF`, `VIG`, `IBIT`）；每檔皆標註實際上市起始日（`first_date`）並即時提示共同回測起點受限標的。
- **無後端靜態交付與版本化快取**：美股收盤後由 GitHub Actions 自動抓取驗證並具休市日防空更新 diff 過濾；僅 `meta.json` 禁用快取，其餘大檔採用版本化瀏覽器磁碟快取並按需懶加載 `universe_prices.json`。
- **資料覆蓋彈窗與社群許願閉環**：點擊頂欄覆蓋膠囊（`2006–2026 · 84`）檢視全站各模組起訖年份與日數；點擊「意見回饋」或於任何 0 結果搜尋處直接開啟預填 GitHub Issue 模板＋一鍵複製的許願表單。

---

## 核心模組

1. **市場情緒與雷達（Sentiment & Radar）**
   - **市場廣度脈動條與我的關注清單 Watchlist ★**：單行紅綠寬度比例條呈現 84 檔當日漲跌家數、超買／超賣計數與可點擊的當日最強／最弱標的；支援每列星標收藏（本地持久化）並一鍵將關注清單等權帶入組合實驗室。
   - **CNN 恐慌貪婪儀表盤與無前視體制統計**：`0–100` 儀表盤搭配 Δ 差值、歷史百分位、`3M / 6M / YTD / 全部` 走勢疊加 `SMA20`、7 大驅動因子，以及嚴格 `t-1` 次日對齊 vs 同日體制表現。
   - **84 檔異動掃描表與個股快速檢視抽屜（含 `DXJ vs EWJ` 與 `HEFA vs EFA` 兩組匯率對沖實證卡）**：支援國際市場／主題因子分類、52 週區間條、異動快篩、CSV 匯出、上市年份微標，以及滑出式 **快速檢視抽屜**（`60D / 1Y` 走勢＋`SMA20/50`），檢視 `DXJ / EWJ` 或 `HEFA / EFA` 時自動呈現日圓與發達市場匯率對沖實證對照卡。

2. **板塊輪動圖（Sector Rotation）**
   - **互動式 11 大板塊 RRG 輪動圖**：呈現週線真實起訖覆蓋徽章、**四象限廣度篩選條**、`4W / 8W / 12W / 26W` 尾巴、同步時間軸回放（含未完成週徽章）、雙板塊對比（`20D / 40D / 60D`），並支援一鍵將領先／改善象限等權帶入組合實驗室。
   - **跨資產相關性與體制差值矩陣**：提供 `近 60 日`、`20 年全期 (2006–2026)`、`恐慌期 VIX > 25` 與 **`Δ 60D−20Y`**、**`Δ VIX−20Y`** 五種視圖；點擊非對角線格展開三體制配對對比卡。

3. **組合風險實驗室（Portfolio Risk Lab）**
   - **9 組全球預設、本地收藏夾與 84 檔可搜尋快選器**：內建 `經典 60/40`、`全天候`、`科技巨頭`、`防禦高息`、`永久組合`、`全球分散 60/40`、`日股對沖啞鈴 (DXJ + SMH)`、`多因子品質防禦`、`動能＋CTA 危機超額 (Momentum + CTA Crisis Alpha: SPMO + DXJ + DBMF)`，搭配本機自訂組合收藏、6px 彩色配置條與 `limitingTicker` 一鍵移除恢復完整區間。
   - **Carino 逐資產績效與風險歸因 ＋ What-if 剔除試算**：4 模式財務瀑布圖（**累積貢獻 pp**／**年化貢獻 pp**／**美元損益 $**／**最大回撤歸因 pp**）、**資金權重 vs 報酬貢獻 vs 風險貢獻三柱對比**、可排序明細表與合計列，以及每列一鍵 **`What-if 剔除試算`**（自動鎖定基準快照顯示頂部 KPI 即時 `Δ`）。
   - **凸優化器、組合健康診斷與 Walk-Forward OOS ERC**：一鍵求解 5 種機構配置（`Min-Vol`、`Max-Sharpe`、`1/N`、`風險平價 ERC`、`最大分散度`）、25 點精確前緣＋Sharpe 色階點雲、**組合健康與真實分散度診斷**（權重有效標的數 vs 風險有效標的數、分散化比率、最大回撤對沖功臣）、**5 模式再平衡橫向比較表**，以及淨值圖可切換疊加 **Walk-Forward 嚴格樣本外動態 ERC (OOS)** 曲線。
   - **危機聯動高亮、因子歸因與前向模擬**：點擊 **6 大歷史危機壓力測試** 同步於淨值與回撤圖以 `markArea` 標亮區間（支援 `指數化 100 / 美元 $`、`線性 / 對數 Log`、DCA、A/B 快照），並含 **9 項進階尾部指標**、**前五大回撤表**、**6 因子 Proxy OLS 歸因**、**假設宏觀衝擊模擬器**、**Block Bootstrap 前向扇形圖**（`1Y / 3Y / 5Y`）、完整網址分享與 MD／CSV／PNG／Print 匯出。

---

## 畫面預覽

*（以下預覽圖會自動跟隨您的 GitHub 深色／淺色外觀切換。）*

### 市場情緒與雷達 — CNN 恐慌貪婪、體制分析與快速檢視掃描表
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/sentiment-dark.png">
  <source media="(prefers-color-scheme: light)" srcset="docs/screenshots/sentiment-light.png">
  <img alt="市場情緒與雷達" src="docs/screenshots/sentiment-dark.png">
</picture>

### 板塊輪動圖 — 11 大板塊 RRG、象限廣度與相關性體制差值
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/sector-rotation-dark.png">
  <source media="(prefers-color-scheme: light)" srcset="docs/screenshots/sector-rotation-light.png">
  <img alt="板塊輪動圖" src="docs/screenshots/sector-rotation-dark.png">
</picture>

### 組合風險實驗室 — 精確效率前緣、6 因子歸因、尾部風控與前向模擬
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/portfolio-risk-lab-dark.png">
  <source media="(prefers-color-scheme: light)" srcset="docs/screenshots/portfolio-risk-lab-light.png">
  <img alt="組合風險實驗室" src="docs/screenshots/portfolio-risk-lab-dark.png">
</picture>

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
