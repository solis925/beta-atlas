"""End-to-end static JSON builder for BetaAtlas."""

from __future__ import annotations

import datetime as dt
import json
import pathlib
import sys
from typing import Any

import pandas as pd

from .calculators import (
    compute_scanner_and_corr,
    compute_sectors_rrg_payload,
    compute_sentiment_regime_stats,
)
from .fetch_cnn import fetch_cnn_sentiment
from .fetch_market import fetch_universe_market_data, get_eastern_now
from .universe import ASSETS, PRESET_PORTFOLIOS

DEFAULT_OUTPUT_DIR = pathlib.Path(__file__).resolve().parent.parent / "frontend" / "public" / "data"


def _atomic_write_json(path: pathlib.Path, payload: Any) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    text = json.dumps(payload, ensure_ascii=False, separators=(",", ":"), allow_nan=False)
    tmp = path.with_suffix(".json.tmp")
    tmp.write_text(text, encoding="utf-8")
    tmp.replace(path)


def build_universe_prices_payload(prices_df: pd.DataFrame) -> dict[str, Any]:
    """Serialize 20Y aligned prices on SPY calendar with null before each asset's first_date."""
    dates = [d.strftime("%Y-%m-%d") for d in prices_df.index]
    asset_meta_out: list[dict[str, Any]] = []
    series_out: dict[str, list[float | None]] = {}

    for meta in ASSETS:
        if meta.ticker not in prices_df.columns:
            continue
        col = prices_df[meta.ticker]
        first_valid = col.first_valid_index()
        first_date_str = first_valid.strftime("%Y-%m-%d") if first_valid is not None else None
        valid_days = int(col.notna().sum())

        # Round to 2 decimals (>=10) or 4 decimals (<10) to keep payload compact
        rounded: list[float | None] = []
        for val in col.tolist():
            if pd.isna(val):
                rounded.append(None)
            else:
                f = float(val)
                rounded.append(round(f, 2 if abs(f) >= 10.0 else 4))

        series_out[meta.ticker] = rounded
        asset_meta_out.append(
            {
                "ticker": meta.ticker,
                "name": meta.name,
                "category": meta.category,
                "first_date": first_date_str,
                "valid_days": valid_days,
                "investable": meta.category != "volatility",
            }
        )

    return {
        "calendar_anchor": "SPY",
        "start_date": dates[0] if dates else "",
        "end_date": dates[-1] if dates else "",
        "trading_days": len(dates),
        "dates": dates,
        "assets": asset_meta_out,
        "presets": PRESET_PORTFOLIOS,
        "series": series_out,
    }


def run_build(output_dir: pathlib.Path = DEFAULT_OUTPUT_DIR) -> dict[str, Any]:
    """Run full ETL + computation + atomic JSON export."""
    output_dir.mkdir(parents=True, exist_ok=True)

    sentiment_path = output_dir / "sentiment.json"
    prices_path = output_dir / "universe_prices.json"

    # 1. Fetch CNN Fear & Greed (with archived incremental history + cached fallback)
    cnn_payload, cnn_status = fetch_cnn_sentiment(existing_json_path=sentiment_path)

    # 2. Fetch public asset universe
    prices_df, volumes_df, market_status = fetch_universe_market_data(
        start_date="2006-01-01",
        existing_prices_path=prices_path,
    )

    # 3. Compute derived analytics
    regime_stats = compute_sentiment_regime_stats(cnn_payload.get("history", []), prices_df)
    cnn_payload["regime_stats"] = regime_stats

    sectors_payload = compute_sectors_rrg_payload(prices_df, trail_weeks=26)
    scanner_corr_payload = compute_scanner_and_corr(prices_df, volumes_df)
    prices_payload = build_universe_prices_payload(prices_df)

    now_utc = dt.datetime.now(dt.timezone.utc)
    now_et = get_eastern_now(now_utc)
    tz_abbr = now_et.tzname() or "EST"
    if tz_abbr not in ("EST", "EDT"):
        tz_abbr = "EST"

    sent_hist = cnn_payload.get("history", [])
    rrg_trails = [s.get("trail", []) for s in sectors_payload.get("sectors", []) if s.get("trail")]
    rrg_ref_trail = max(rrg_trails, key=len) if rrg_trails else []
    data_coverage = {
        "price_start_date": prices_payload["start_date"],
        "price_end_date": prices_payload["end_date"],
        "price_trading_days": prices_payload["trading_days"],
        "sentiment_start_date": sent_hist[0]["date"] if sent_hist else "",
        "sentiment_end_date": sent_hist[-1]["date"] if sent_hist else "",
        "sentiment_days": len(sent_hist),
        "rrg_start_date": rrg_ref_trail[0]["date"] if rrg_ref_trail else "",
        "rrg_end_date": rrg_ref_trail[-1]["date"] if rrg_ref_trail else sectors_payload.get("as_of", ""),
        "rrg_weeks": len(rrg_ref_trail),
    }

    meta_payload = {
        "project": "BetaAtlas",
        "generated_at_utc": now_utc.strftime("%Y-%m-%dT%H:%M:%SZ"),
        "generated_at_est": f"{now_et.strftime('%Y-%m-%d %H:%M')} {tz_abbr}",
        "latest_trading_day": market_status["latest_trading_day"],
        "staleness_days": market_status["staleness_days"],
        "cnn_status": cnn_status,
        "yf_status": market_status["yf_status"],
        "failed_tickers": market_status["failed_tickers"],
        "restored_from_cache": market_status["restored_from_cache"],
        "stale_tickers": market_status.get("stale_tickers", []),
        "universe_count": market_status["active_assets"],
        "history_start": prices_payload["start_date"],
        "cnn_history_days": len(sent_hist),
        "data_coverage": data_coverage,
    }

    _atomic_write_json(output_dir / "sentiment.json", cnn_payload)
    _atomic_write_json(output_dir / "sectors_rrg.json", sectors_payload)
    _atomic_write_json(output_dir / "scanner_and_corr.json", scanner_corr_payload)
    _atomic_write_json(prices_path, prices_payload)
    _atomic_write_json(output_dir / "meta.json", meta_payload)

    return meta_payload


def main() -> int:
    meta = run_build()
    print(json.dumps(meta, indent=2, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    sys.exit(main())
