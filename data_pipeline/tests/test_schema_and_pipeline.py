"""Schema contract and end-to-end mocked pipeline build tests."""

from __future__ import annotations

import json
import pathlib
from unittest.mock import patch

import numpy as np
import pandas as pd

from data_pipeline.build_static_data import build_universe_prices_payload, run_build
from data_pipeline.universe import ASSETS


def _make_mock_market_data() -> tuple[pd.DataFrame, pd.DataFrame, dict]:
    dates = pd.bdate_range("2014-01-02", periods=650)
    rng = np.random.default_rng(123)
    prices = {}
    vols = {}
    for idx, asset in enumerate(ASSETS):
        series = 100.0 * np.exp(np.cumsum(rng.normal(0.0002, 0.01, len(dates))))
        s = pd.Series(series, index=dates)
        if asset.ticker == "XLRE":
            # Simulate late listing: missing before index 200
            s.iloc[:200] = np.nan
        prices[asset.ticker] = s
        vols[asset.ticker] = pd.Series(1_000_000.0 + idx * 1000.0 + rng.normal(0, 20_000, len(dates)), index=dates)

    prices_df = pd.DataFrame(prices, index=dates)
    volumes_df = pd.DataFrame(vols, index=dates)
    status = {
        "yf_status": "ok",
        "latest_trading_day": dates[-1].strftime("%Y-%m-%d"),
        "staleness_days": 1,
        "failed_tickers": [],
        "restored_from_cache": [],
        "total_assets": len(ASSETS),
        "active_assets": len(ASSETS),
    }
    return prices_df, volumes_df, status


def test_universe_prices_preserves_null_before_first_date() -> None:
    prices_df, _, _ = _make_mock_market_data()
    payload = build_universe_prices_payload(prices_df)

    xlre_meta = next(a for a in payload["assets"] if a["ticker"] == "XLRE")
    assert xlre_meta["first_date"] == prices_df.index[200].strftime("%Y-%m-%d")
    assert all(v is None for v in payload["series"]["XLRE"][:200])
    assert all(v is not None for v in payload["series"]["XLRE"][200:])


def test_run_build_outputs_all_five_valid_jsons(tmp_path: pathlib.Path) -> None:
    prices_df, volumes_df, status = _make_mock_market_data()
    mock_cnn = {
        "current": {
            "score": 40.0,
            "rating": "fear",
            "timestamp": "2016-06-30T20:00:00Z",
            "previous_close": 42.0,
            "previous_1_week": 35.0,
            "previous_1_month": 48.0,
            "previous_1_year": 55.0,
        },
        "indicators": [{"key": "k", "name": "n", "description": "d", "score": 40.0, "rating": "fear"}],
        "history": [
            {"date": d.strftime("%Y-%m-%d"), "score": 40.0, "rating": "fear"}
            for d in prices_df.index[-30:]
        ],
    }

    with (
        patch("data_pipeline.build_static_data.fetch_cnn_sentiment", return_value=(mock_cnn, "ok")),
        patch("data_pipeline.build_static_data.fetch_universe_market_data", return_value=(prices_df, volumes_df, status)),
    ):
        meta = run_build(output_dir=tmp_path)

    assert meta["project"] == "BetaAtlas"
    assert meta["cnn_status"] == "ok"

    for fname in ("meta.json", "sentiment.json", "sectors_rrg.json", "scanner_and_corr.json", "universe_prices.json"):
        fpath = tmp_path / fname
        assert fpath.exists()
        parsed = json.loads(fpath.read_text(encoding="utf-8"))
        assert parsed is not None
