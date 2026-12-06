"""Fetch and normalize CNN Fear & Greed Index data with incremental archiving."""

from __future__ import annotations

import datetime as dt
import json
import pathlib
import time
from typing import Any

import requests

CNN_GRAPH_URL = "https://production.dataviz.cnn.io/index/fearandgreed/graphdata"

DEFAULT_HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) "
        "Chrome/131.0.0.0 Safari/537.36"
    ),
    "Accept": "application/json, text/plain, */*",
    "Referer": "https://edition.cnn.com/",
    "Origin": "https://edition.cnn.com",
}

INDICATOR_LABELS: list[tuple[str, str, str]] = [
    ("market_momentum_sp500", "Market Momentum", "S&P 500 vs. 125-day moving average"),
    ("stock_price_strength", "Stock Price Strength", "NYSE 52-week highs vs. lows"),
    ("stock_price_breadth", "Stock Price Breadth", "McClellan Volume Summation Index"),
    ("put_call_options", "Put & Call Options", "5-day average CBOE put/call ratio"),
    ("market_volatility_vix", "Market Volatility", "VIX vs. 50-day moving average"),
    ("junk_bond_demand", "Junk Bond Demand", "Spread between junk & investment-grade yields"),
    ("safe_haven_demand", "Safe Haven Demand", "20-day stock vs. Treasury return gap"),
]


def rating_bucket(score: float) -> str:
    """Map a 0-100 score into CNN's five canonical sentiment buckets."""
    if score < 25:
        return "extreme fear"
    if score < 45:
        return "fear"
    if score <= 55:
        return "neutral"
    if score <= 75:
        return "greed"
    return "extreme greed"


def _epoch_ms_to_date(epoch_ms: float | int) -> str:
    return dt.datetime.fromtimestamp(epoch_ms / 1000.0, tz=dt.timezone.utc).strftime("%Y-%m-%d")


def parse_cnn_payload(
    raw: dict[str, Any],
    existing_history: list[dict[str, Any]] | None = None,
) -> dict[str, Any]:
    """Transform raw CNN dataviz JSON into BetaAtlas's normalized sentiment schema."""
    fg = raw.get("fear_and_greed") or {}
    if "score" not in fg:
        raise ValueError("Missing 'fear_and_greed.score' in CNN response")

    # Merge new historical points with previously archived dates (deduplicated)
    merged: dict[str, dict[str, Any]] = {}
    if existing_history:
        for row in existing_history:
            date_str = str(row.get("date", ""))
            if date_str and row.get("score") is not None:
                merged[date_str] = {
                    "date": date_str,
                    "score": round(float(row["score"]), 2),
                    "rating": str(row.get("rating") or rating_bucket(float(row["score"]))),
                }

    hist_rows = (raw.get("fear_and_greed_historical") or {}).get("data") or []
    for item in hist_rows:
        if "x" not in item or "y" not in item or item["y"] is None:
            continue
        date_str = _epoch_ms_to_date(item["x"])
        score = round(float(item["y"]), 2)
        rating = str(item.get("rating") or rating_bucket(score))
        merged[date_str] = {"date": date_str, "score": score, "rating": rating}

    history_sorted = [merged[d] for d in sorted(merged.keys())]

    indicators: list[dict[str, Any]] = []
    for key, title, desc in INDICATOR_LABELS:
        block = raw.get(key) or {}
        score_val = block.get("score")
        indicators.append(
            {
                "key": key,
                "name": title,
                "description": desc,
                "score": round(float(score_val), 2) if score_val is not None else None,
                "rating": str(block.get("rating") or (rating_bucket(float(score_val)) if score_val is not None else "unknown")),
            }
        )

    score_now = round(float(fg["score"]), 2)
    return {
        "current": {
            "score": score_now,
            "rating": str(fg.get("rating") or rating_bucket(score_now)),
            "timestamp": str(fg.get("timestamp") or ""),
            "previous_close": round(float(fg["previous_close"]), 2) if fg.get("previous_close") is not None else None,
            "previous_1_week": round(float(fg["previous_1_week"]), 2) if fg.get("previous_1_week") is not None else None,
            "previous_1_month": round(float(fg["previous_1_month"]), 2) if fg.get("previous_1_month") is not None else None,
            "previous_1_year": round(float(fg["previous_1_year"]), 2) if fg.get("previous_1_year") is not None else None,
        },
        "indicators": indicators,
        "history": history_sorted,
    }


def fetch_cnn_sentiment(
    existing_json_path: pathlib.Path | None = None,
    retries: int = 3,
    timeout: int = 12,
    session: requests.Session | None = None,
) -> tuple[dict[str, Any], str]:
    """Fetch CNN Fear & Greed with exponential backoff and cached fallback.

    Returns (payload, status) where status is 'ok' or 'fallback_cached'.
    """
    existing_data: dict[str, Any] | None = None
    existing_history: list[dict[str, Any]] | None = None
    if existing_json_path and existing_json_path.exists():
        try:
            existing_data = json.loads(existing_json_path.read_text(encoding="utf-8"))
            existing_history = existing_data.get("history")
        except (OSError, json.JSONDecodeError):
            existing_data = None

    http = session or requests.Session()
    last_error: Exception | None = None

    for attempt in range(retries):
        try:
            resp = http.get(CNN_GRAPH_URL, headers=DEFAULT_HEADERS, timeout=timeout)
            resp.raise_for_status()
            raw = resp.json()
            parsed = parse_cnn_payload(raw, existing_history=existing_history)
            return parsed, "ok"
        except Exception as exc:  # noqa: BLE001
            last_error = exc
            if attempt < retries - 1:
                time.sleep(1.5 * (2**attempt))

    if existing_data is not None:
        return existing_data, "fallback_cached"

    raise RuntimeError(f"Failed to fetch CNN Fear & Greed and no cached data exists: {last_error}")
