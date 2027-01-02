[English](README.md) | [繁體中文](README.zh-TW.md) | [简体中文](README.zh-CN.md)

# BetaAtlas

[![CI](https://github.com/solis925/beta-atlas/actions/workflows/ci.yml/badge.svg)](https://github.com/solis925/beta-atlas/actions/workflows/ci.yml)
[![Deploy GitHub Pages](https://github.com/solis925/beta-atlas/actions/workflows/deploy-pages.yml/badge.svg)](https://github.com/solis925/beta-atlas/actions/workflows/deploy-pages.yml)
[![Daily Market Data Update](https://github.com/solis925/beta-atlas/actions/workflows/daily-data-update.yml/badge.svg)](https://github.com/solis925/beta-atlas/actions/workflows/daily-data-update.yml)

**Live Site:** https://solis925.github.io/beta-atlas/

**BetaAtlas** is an open-source, static-first institutional global equity & cross-asset analytics platform combining macro sentiment (**CNN Fear & Greed Index** + 84-asset breadth pulse & watchlist), **11-sector Relative Rotation Graphs (RRG)**, multi-regime cross-asset correlations, and a **client-side Portfolio Risk, Carino Attribution, Factor & Walk-Forward Lab**.

The web interface supports **Traditional Chinese (default)**, **Simplified Chinese**, and **English**, with **WCAG AA Dark & Light themes**, **View Transitions**, an accessible **`⌘K` / `Ctrl+K` Command Palette**, global keyboard shortcuts (`1 / 2 / 3 / T / D / F`), a **Data Coverage Popover**, and a built-in **Feedback & Ticker Request Loop** backed by GitHub Issue Templates (`.github/ISSUE_TEMPLATE/`).

---

## Architecture

```mermaid
flowchart LR
    A["GitHub Actions Schedule<br/>(US Trading Days 22:30 UTC)"] --> B["Python ETL Pipeline<br/>CNN Fear & Greed + yfinance (84 Global Assets)"]
    B --> C["Analytics & Schema Verification<br/>RRG · Z-Score · RSI · Correlations · Regimes"]
    C --> D["Static JSON Snapshots<br/>frontend/public/data/*.json"]
    D -->|diff-gated workflow_call| E["Next.js 15 Static Export<br/>output: export + .nojekyll"]
    E --> F["GitHub Pages CDN<br/>solis925.github.io/beta-atlas/"]
    F --> G["Client-Side Quant Engine (TypeScript)<br/>Carino Attribution · Convex Optimizer · Walk-Forward OOS · OLS"]
```

### Design Principles & Data Coverage
- **84-Asset Global Universe (2006–2026, 21-Year History)**: Covers US & global benchmarks (`SPY`, `QQQ`, `VT`, `RSP`), 11 sectors, 23 large-cap leaders (`TSM`, `AMD`, `PLTR`, Mag 7), **International Markets** (`DXJ`, `EWJ`, `HEFA`, `VGK`, `EWT`, `EWY`, `INDA`, `FXI`, `EWZ`, `VXUS`), **Thematic & Factor ETFs** (`SMH`, `VNQ`, `ITA`, `ARKK`, `MTUM`, `SPMO`, `QUAL`, `USMV`, `VTV`, `VUG`, `AVUV`, `JEPI`, `JEPQ`), and **Fixed Income / Commodities / CTA / Crypto** (`AGG`, `SGOV`, `TIP`, `GDX`, `DBC`, `DBMF`, `VIG`, `IBIT`), with transparent per-asset inception dates (`first_date`) and common backtest start warnings.
- **Zero-Backend Static Delivery & Smart Caching**: Processed once per US trading day via GitHub Actions with holiday no-op diff gating; only `meta.json` uses `no-store`, while versioned data payloads leverage browser disk caching and lazy-load `universe_prices.json` on demand.
- **Transparent Data Coverage & Community Feedback**: Click the header coverage pill (`2006–2026 · 84`) for exact module date spans (21Y price matrix, CNN archive, RRG weekly trails) or use the built-in **Feedback / Ticker Request Modal** (pre-filled GitHub Issue + one-click copy) from anywhere, including zero-result searches.

---

## Features

1. **Sentiment & Radar**
   - **Market Breadth Pulse Strip & Watchlist ★**: Single-row breadth bar showing daily advancers/decliners, overbought/oversold counts, and clickable Top Gainer / Top Loser across all 84 assets; star any assets into a local **Watchlist ★** and one-click batch-load them into the Portfolio Lab.
   - **CNN Fear & Greed Dashboard & Zero-Lookahead Regimes**: `0–100` gauge with deltas, percentile rank, `3M / 6M / YTD / ALL` trajectory + `20D SMA`, 7 underlying drivers, and strict `t-1` vs. same-day regime stats (`SPY / QQQ / TLT / GLD`).
   - **84-Asset Scanner & Quick-View Drawer (`DXJ vs EWJ` & `HEFA vs EFA` FX-Hedge Insights)**: Category filters (including International & Thematic/Factors), 52-week range bars, anomaly presets, CSV export, per-asset inception tags, and a slide-over **Quick-View Drawer** (`60D / 1Y` price + `SMA20/50`) featuring empirical **`DXJ vs EWJ` (JPY)** and **`HEFA vs EFA` (Developed EAFE)** currency-hedge comparison cards.

2. **Sector Rotation**
   - **Interactive 11-Sector RRG**: Weekly JdK `RS-Ratio` / `RS-Momentum` vs. `SPY` with explicit weekly trail coverage badge, **Quadrant Breadth Filter Bar**, `4W / 8W / 12W / 26W` tails, synchronized timeline replay (with partial-week badge), dual-sector comparison (`20D / 40D / 60D`), and one-click batch load of Leading / Improving sectors.
   - **Cross-Asset Correlation & Regime Delta Matrix**: `60D`, `20Y (2006–2026)`, `VIX > 25`, plus **`Δ 60D − 20Y`** and **`Δ VIX>25 − 20Y`** views; click any off-diagonal cell for a 3-regime pair comparison card.

3. **Portfolio Risk Lab**
   - **9 Global Presets, Local Saved Portfolios & 84-Asset Searchable Combobox**: Includes `Classic 60/40`, `All-Weather`, `Mega-Cap Tech`, `Defensive Quality`, `Permanent Portfolio`, `Global 60/40`, `Japan Hedged & Tech Barbell (DXJ + SMH)`, `Multi-Factor Defense`, and `Momentum + CTA Crisis Alpha (SPMO + DXJ + DBMF)`, plus browser-saved custom portfolios, a 6px color allocation strip, and `limitingTicker` one-click release.
   - **Carino Per-Asset Performance & Risk Attribution + What-If Leave-One-Out**: 4-mode financial waterfall chart (**Cumulative pp**, **Annualized pp**, **USD P&L**, **MaxDD Attribution pp**), 3-bar **Weight vs. Return Share vs. Risk Share** comparison, sortable attribution table, and one-click **What-If removal** (auto-pins baseline snapshot to show live `Δ` impact).
   - **Convex Optimizer, Portfolio Health & Walk-Forward OOS ERC**: 5 institutional one-click allocations (`Min-Vol`, `Max-Sharpe`, `1/N`, `Risk Parity ERC`, `Max Div`), 25-point exact frontier + Sharpe cloud, **Portfolio Health & Diversification Diagnostics** (`Effective N by Weight vs. Risk`, Diversification Ratio, MaxDD Hedge/Drag), **5-Schedule Rebalance Comparison Table**, and a toggleable **Walk-Forward Out-of-Sample (OOS) Dynamic ERC** curve overlay.
   - **Stress Tests, Factor OLS, Tail Analytics & Forward Bootstrap**: Clickable **6 Historical Crises** synced with `markArea` highlights on Equity & Drawdown curves (`Indexed 100 / USD $`, `Linear / Log`, DCA, A/B snapshot), **9 advanced tail/win-rate metrics**, **Top-5 Drawdown Episodes**, **6-Factor Proxy OLS Attribution**, **Hypothetical Macro Shock Simulator**, **Block Bootstrap Fan Chart** (`1Y / 3Y / 5Y`), full URL state sharing, and MD / CSV / PNG / Print export.

---

## Screenshots

*(Screenshots automatically adapt to your GitHub Dark / Light theme.)*

### Sentiment & Radar — CNN Fear & Greed, Regime Analytics & Quick-View Scanner
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/sentiment-dark.png">
  <source media="(prefers-color-scheme: light)" srcset="docs/screenshots/sentiment-light.png">
  <img alt="Sentiment and Radar" src="docs/screenshots/sentiment-dark.png">
</picture>

### Sector Rotation — 11-Sector RRG, Quadrant Breadth & Correlation Regime Delta
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/sector-rotation-dark.png">
  <source media="(prefers-color-scheme: light)" srcset="docs/screenshots/sector-rotation-light.png">
  <img alt="Sector Rotation" src="docs/screenshots/sector-rotation-dark.png">
</picture>

### Portfolio Risk Lab — Exact Frontier, Factor OLS, Tail Analytics & Bootstrap Forecast
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/portfolio-risk-lab-dark.png">
  <source media="(prefers-color-scheme: light)" srcset="docs/screenshots/portfolio-risk-lab-light.png">
  <img alt="Portfolio Risk Lab" src="docs/screenshots/portfolio-risk-lab-dark.png">
</picture>

---

## Local Development & Testing

```bash
# 1. Install Python dependencies and run ETL tests
pip install -r requirements.txt
python -m pytest data_pipeline/tests -v

# 2. Build fresh public market snapshots (optional; snapshots are already tracked)
python -m data_pipeline.build_static_data

# 3. Install frontend dependencies, run Vitest & static build
cd frontend
npm install
npm test
npm run build
```

> **Note on Scheduled Updates**: GitHub Actions automatically pauses scheduled cron workflows if a public repository has no manual commits for 60 consecutive days; workflows can be re-enabled in the **Actions** tab.

---

*Disclaimer: BetaAtlas uses strictly public market data for educational and research purposes only. Nothing on this site constitutes financial or investment advice.*
