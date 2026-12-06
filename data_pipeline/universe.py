"""Public asset universe and benchmark portfolio definitions for BetaAtlas."""

from __future__ import annotations

from dataclasses import dataclass


@dataclass(frozen=True)
class AssetMeta:
    ticker: str
    name: str
    category: str  # benchmark | sector | cross_asset | equity | volatility


ASSETS: list[AssetMeta] = [
    # Broad Benchmarks (4)
    AssetMeta("SPY", "SPDR S&P 500 ETF", "benchmark"),
    AssetMeta("QQQ", "Invesco QQQ Trust (Nasdaq-100)", "benchmark"),
    AssetMeta("IWM", "iShares Russell 2000 ETF", "benchmark"),
    AssetMeta("DIA", "SPDR Dow Jones Industrial Avg ETF", "benchmark"),
    # 11 US GICS Sector ETFs (11)
    AssetMeta("XLK", "Technology Select Sector SPDR", "sector"),
    AssetMeta("XLF", "Financial Select Sector SPDR", "sector"),
    AssetMeta("XLE", "Energy Select Sector SPDR", "sector"),
    AssetMeta("XLV", "Health Care Select Sector SPDR", "sector"),
    AssetMeta("XLI", "Industrial Select Sector SPDR", "sector"),
    AssetMeta("XLP", "Consumer Staples Select Sector SPDR", "sector"),
    AssetMeta("XLY", "Consumer Discretionary Select SPDR", "sector"),
    AssetMeta("XLU", "Utilities Select Sector SPDR", "sector"),
    AssetMeta("XLB", "Materials Select Sector SPDR", "sector"),
    AssetMeta("XLRE", "Real Estate Select Sector SPDR", "sector"),
    AssetMeta("XLC", "Communication Services Select Sector SPDR", "sector"),
    # Cross-Asset / Fixed Income / Commodities / International / Factor ETFs (12)
    AssetMeta("TLT", "iShares 20+ Year Treasury Bond ETF", "cross_asset"),
    AssetMeta("IEF", "iShares 7-10 Year Treasury Bond ETF", "cross_asset"),
    AssetMeta("SHY", "iShares 1-3 Year Treasury Bond ETF", "cross_asset"),
    AssetMeta("LQD", "iShares Investment Grade Corp Bond ETF", "cross_asset"),
    AssetMeta("HYG", "iShares High Yield Corp Bond ETF", "cross_asset"),
    AssetMeta("GLD", "SPDR Gold Shares", "cross_asset"),
    AssetMeta("SLV", "iShares Silver Trust", "cross_asset"),
    AssetMeta("USO", "United States Oil Fund", "cross_asset"),
    AssetMeta("EFA", "iShares MSCI EAFE ETF", "cross_asset"),
    AssetMeta("EEM", "iShares MSCI Emerging Markets ETF", "cross_asset"),
    AssetMeta("VTI", "Vanguard Total Stock Market ETF", "cross_asset"),
    AssetMeta("SCHD", "Schwab US Dividend Equity ETF", "cross_asset"),
    # 20 Large-Cap US Equities (20)
    AssetMeta("AAPL", "Apple Inc.", "equity"),
    AssetMeta("MSFT", "Microsoft Corp.", "equity"),
    AssetMeta("NVDA", "NVIDIA Corp.", "equity"),
    AssetMeta("AMZN", "Amazon.com Inc.", "equity"),
    AssetMeta("GOOGL", "Alphabet Inc. (Class A)", "equity"),
    AssetMeta("META", "Meta Platforms Inc.", "equity"),
    AssetMeta("TSLA", "Tesla Inc.", "equity"),
    AssetMeta("BRK-B", "Berkshire Hathaway Inc. (Class B)", "equity"),
    AssetMeta("JPM", "JPMorgan Chase & Co.", "equity"),
    AssetMeta("V", "Visa Inc.", "equity"),
    AssetMeta("UNH", "UnitedHealth Group Inc.", "equity"),
    AssetMeta("XOM", "Exxon Mobil Corp.", "equity"),
    AssetMeta("JNJ", "Johnson & Johnson", "equity"),
    AssetMeta("PG", "Procter & Gamble Co.", "equity"),
    AssetMeta("COST", "Costco Wholesale Corp.", "equity"),
    AssetMeta("AVGO", "Broadcom Inc.", "equity"),
    AssetMeta("LLY", "Eli Lilly and Co.", "equity"),
    AssetMeta("HD", "Home Depot Inc.", "equity"),
    AssetMeta("MA", "Mastercard Inc.", "equity"),
    AssetMeta("NFLX", "Netflix Inc.", "equity"),
    # Volatility Index (1)
    AssetMeta("^VIX", "CBOE Volatility Index", "volatility"),
]

SECTOR_TICKERS: list[str] = [a.ticker for a in ASSETS if a.category == "sector"]
CROSS_ASSET_CORR_TICKERS: list[str] = ["SPY", "QQQ", "TLT", "GLD", "USO", "^VIX"]
INVESTABLE_TICKERS: list[str] = [a.ticker for a in ASSETS if a.category != "volatility"]

PRESET_PORTFOLIOS: list[dict[str, object]] = [
    {
        "id": "classic_60_40",
        "name": "Classic 60/40",
        "description": "60% US Equities (SPY) + 40% Intermediate Treasuries (IEF)",
        "weights": {"SPY": 0.60, "IEF": 0.40},
    },
    {
        "id": "all_weather",
        "name": "All-Weather Inspired",
        "description": "Balanced growth, long duration bonds, gold & broad commodities",
        "weights": {"VTI": 0.30, "TLT": 0.40, "IEF": 0.15, "GLD": 0.075, "USO": 0.075},
    },
    {
        "id": "mega_cap_tech",
        "name": "Mega-Cap Tech Leaders",
        "description": "Equal-weighted top 6 US technology & AI platform leaders",
        "weights": {
            "AAPL": 1 / 6,
            "MSFT": 1 / 6,
            "NVDA": 1 / 6,
            "AMZN": 1 / 6,
            "GOOGL": 1 / 6,
            "META": 1 / 6,
        },
    },
    {
        "id": "defensive_income",
        "name": "Defensive Quality & Yield",
        "description": "Dividend equity, staples, healthcare, utilities & short treasuries",
        "weights": {"SCHD": 0.30, "XLP": 0.20, "XLV": 0.20, "XLU": 0.15, "SHY": 0.15},
    },
]
