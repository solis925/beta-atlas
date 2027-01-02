"""Tests for CNN Fear & Greed fetcher, incremental archiving, and fallback."""

from __future__ import annotations

import json
import pathlib
from unittest.mock import MagicMock

import pytest

from data_pipeline.fetch_cnn import fetch_cnn_sentiment, parse_cnn_payload


def _sample_cnn_raw() -> dict:
    return {
        "fear_and_greed": {
            "score": 41.5,
            "rating": "fear",
            "timestamp": "2026-12-04T23:59:54+00:00",
            "previous_close": 45.2,
            "previous_1_week": 30.1,
            "previous_1_month": 35.0,
            "previous_1_year": 52.4,
        },
        "fear_and_greed_historical": {
            "data": [
                {"x": 1764720000000, "y": 45.2, "rating": "neutral"},  # 2025-12-03
                {"x": 1764806400000, "y": 41.5, "rating": "fear"},     # 2025-12-04
            ]
        },
        "market_momentum_sp500": {"score": 55.0, "rating": "neutral"},
        "stock_price_strength": {"score": 32.0, "rating": "fear"},
        "stock_price_breadth": {"score": 28.0, "rating": "fear"},
        "put_call_options": {"score": 40.0, "rating": "fear"},
        "market_volatility_vix": {"score": 60.0, "rating": "greed"},
        "junk_bond_demand": {"score": 50.0, "rating": "neutral"},
        "safe_haven_demand": {"score": 24.0, "rating": "extreme fear"},
    }


def test_parse_cnn_merges_incremental_history() -> None:
    old_history = [
        {"date": "2024-01-02", "score": 71.0, "rating": "greed"},
        {"date": "2025-12-03", "score": 99.0, "rating": "extreme greed"},  # should be overwritten by fresh payload
    ]
    parsed = parse_cnn_payload(_sample_cnn_raw(), existing_history=old_history)
    assert parsed["current"]["score"] == 41.5
    assert len(parsed["indicators"]) == 7

    dates = [row["date"] for row in parsed["history"]]
    assert dates == sorted(dates)
    assert len(dates) == 3
    assert parsed["history"][0]["date"] == "2024-01-02"
    assert parsed["history"][1]["score"] == 45.2  # updated from fresh raw


def test_fetch_cnn_falls_back_to_cache_on_http_418(tmp_path: pathlib.Path) -> None:
    cache_path = tmp_path / "sentiment.json"
    cached_payload = {"current": {"score": 50.0, "rating": "neutral"}, "indicators": [], "history": []}
    cache_path.write_text(json.dumps(cached_payload), encoding="utf-8")

    mock_session = MagicMock()
    mock_resp = MagicMock()
    mock_resp.raise_for_status.side_effect = RuntimeError("418 Client Error")
    mock_session.get.return_value = mock_resp

    data, status = fetch_cnn_sentiment(existing_json_path=cache_path, retries=1, session=mock_session)
    assert status == "fallback_cached"
    assert data["current"]["score"] == 50.0


def test_fetch_cnn_raises_without_cache(tmp_path: pathlib.Path) -> None:
    mock_session = MagicMock()
    mock_session.get.side_effect = RuntimeError("Network down")
    with pytest.raises(RuntimeError):
        fetch_cnn_sentiment(existing_json_path=tmp_path / "missing.json", retries=1, session=mock_session)


def test_rating_bucket_thresholds_and_invalid_payload(tmp_path: pathlib.Path) -> None:
    from data_pipeline.fetch_cnn import rating_bucket

    assert rating_bucket(0) == "extreme fear"
    assert rating_bucket(24.99) == "extreme fear"
    assert rating_bucket(25.0) == "fear"
    assert rating_bucket(44.99) == "fear"
    assert rating_bucket(45.0) == "neutral"
    assert rating_bucket(55.0) == "neutral"
    assert rating_bucket(55.01) == "greed"
    assert rating_bucket(75.0) == "greed"
    assert rating_bucket(75.01) == "extreme greed"

    with pytest.raises(ValueError, match="score"):
        parse_cnn_payload({"fear_and_greed": {}})

    # Corrupted cache file should be ignored gracefully and still succeed when HTTP works
    bad_cache = tmp_path / "corrupt.json"
    bad_cache.write_text("{bad json", encoding="utf-8")
    mock_session = MagicMock()
    mock_resp = MagicMock()
    mock_resp.json.return_value = _sample_cnn_raw()
    mock_session.get.return_value = mock_resp
    data, status = fetch_cnn_sentiment(existing_json_path=bad_cache, retries=1, session=mock_session)
    assert status == "ok"
    assert data["current"]["score"] == 41.5
