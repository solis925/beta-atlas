[English](README.md) | [繁體中文](README.zh-TW.md) | [简体中文](README.zh-CN.md)

# BetaAtlas

[![CI](https://github.com/solis925/beta-atlas/actions/workflows/ci.yml/badge.svg)](https://github.com/solis925/beta-atlas/actions/workflows/ci.yml)
[![Deploy GitHub Pages](https://github.com/solis925/beta-atlas/actions/workflows/deploy-pages.yml/badge.svg)](https://github.com/solis925/beta-atlas/actions/workflows/deploy-pages.yml)
[![Daily Market Data Update](https://github.com/solis925/beta-atlas/actions/workflows/daily-data-update.yml/badge.svg)](https://github.com/solis925/beta-atlas/actions/workflows/daily-data-update.yml)

**Live Site:** https://solis925.github.io/beta-atlas/

**BetaAtlas** is an open-source, static-first equity analytics web application combining macro market sentiment (**CNN Fear & Greed Index** + 7 underlying drivers), **11-sector Relative Rotation Graphs (RRG)**, cross-asset correlation regimes, and an interactive **client-side Portfolio Risk & Stress-Test Lab**.

The web interface supports **Traditional Chinese (default)**, **Simplified Chinese**, and **English**.

---

## Architecture

```mermaid
flowchart LR
    A["GitHub Actions Schedule<br/>(Weekdays 22:30 UTC)"] --> B["Python ETL Pipeline<br/>CNN Fear & Greed + yfinance (48 Assets)"]
    B --> C["Analytics & Schema Verification<br/>RRG · Z-Score · RSI · Correlations · Regimes"]
    C --> D["Static JSON Snapshots<br/>frontend/public/data/*.json"]
    D -->|workflow_call on diff| E["Next.js 15 Static Export<br/>output: export + .nojekyll"]
    E --> F["GitHub Pages CDN<br/>solis925.github.io/beta-atlas/"]
    F --> G["Client-Side Risk Engine (TypeScript)<br/>VaR/CVaR · Risk Parity · Crisis Stress · Monte Carlo"]
```

### Design Principles
- **Zero-Backend-Bottleneck Static Delivery**: Upstream feeds (CNN Fear & Greed and 20 years of daily market history across 48 public ETFs and large-cap equities) are processed once per US trading day via GitHub Actions and published as compact JSON snapshots (~1.7 MB raw / ~550 KB gzipped).
- **On-Demand Lazy Loading**: Initial page load fetches only ~65 KB of sentiment and sector snapshots. The 20-year daily price matrix (`universe_prices.json`) is loaded lazily only when opening the **Portfolio Risk Lab**, where all simulations execute locally in the browser.
- **Resilient Upstream Fallback**: If CNN's dataviz feed experiences transient failures, the ETL pipeline retries with exponential backoff and gracefully falls back to the last verified snapshot (`meta.cnn_status = "fallback_cached"`) while incrementally archiving historical sentiment points over time.

---

## Features

1. **Sentiment & Radar**
   - CNN Fear & Greed Gauge (`0–100`), benchmark comparisons (`Prev Close`, `1W`, `1M`, `1Y`), incrementally archived sentiment trajectory, and all 7 underlying market drivers.
   - **Zero-Lookahead Regime Statistics**: Separates lagged `t-1` sentiment regime returns from same-day descriptive groupings across `SPY`, `QQQ`, `TLT`, and `GLD`.
   - **Public Universe Scanner**: Sortable 48-asset screener tracking 1D/5D/20D momentum, Wilder RSI(14), 20-day Volume Z-Score anomalies, and distance from 52-week highs.

2. **Sector Rotation**
   - **Interactive 11-Sector RRG**: Weekly JdK-style normalized `RS-Ratio` and `RS-Momentum` against `SPY` (`Leading`, `Weakening`, `Lagging`, `Improving`), with configurable tail lengths (`4W / 8W / 12W / 26W`), timeline replay slider, and click-to-inspect 60-day relative curves.
   - **Multi-Regime Cross-Asset Correlation Heatmap**: Switchable correlation matrices across `Recent 60D`, `Full 20Y (2006–Present)`, and `Stress Regime (VIX > 25)` for `SPY`, `QQQ`, `TLT`, `GLD`, `USO`, and `^VIX`.

3. **Portfolio Risk Lab**
   - **Client-Side Simulation Engine**: Monthly-rebalanced vs. Buy-and-Hold equity curves, underwater drawdowns, CAGR, Volatility, Sharpe, Sortino, Calmar, Historical & Parametric VaR/CVaR (95% / 99%), Tracking Error, Information Ratio, Rolling 1Y/3Y win rates, and Monthly Return Calendar.
   - **Component Risk Contribution**: Covariance-based marginal volatility decomposition ($RC_i\% = w_i (\Sigma w)_i / w^\top \Sigma w$, invariant $\sum RC_i\% = 100\%$).
   - **Missing History Contract**: Historical stress windows (`2008 GFC`, `2020 COVID`, `2022 Rate-Hike Bear`) check each holding's `first_date`; late-listed assets (such as `XLRE` listed `2015-10`) are transparently excluded with coverage notices and remaining weights re-normalized.
   - **Monte Carlo Efficient Frontier & Stateless Sharing**: Deterministic seeded Dirichlet sampling (2,400+ allocations) with one-click Max Sharpe application, shareable `?assets=SPY:60,IEF:40` URLs, and Markdown report export.

---

## Screenshots

### Sector Rotation & Cross-Asset Correlation Regimes
![Sector Rotation](docs/screenshots/sector-rotation.png)

### Portfolio Risk Lab & Monte Carlo Efficient Frontier
![Portfolio Risk Lab](docs/screenshots/portfolio-risk-lab.png)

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
