"""Schema contract and end-to-end mocked pipeline build tests."""

from __future__ import annotations

import json
import math
import pathlib
import re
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
    assert xlre_meta["valid_days"] == len(prices_df) - 200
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
    assert "stale_tickers" in meta
    cov = meta.get("data_coverage")
    assert cov is not None
    assert cov["price_trading_days"] == len(prices_df)
    assert cov["sentiment_days"] == 30
    assert cov["rrg_weeks"] > 0


def test_universe_invariants_and_privacy_negative_detection(tmp_path: pathlib.Path) -> None:
    from data_pipeline.universe import INVESTABLE_TICKERS, PRESET_PORTFOLIOS
    from scripts.privacy_check import scan_repo

    tickers = [a.ticker for a in ASSETS]
    assert len(tickers) == 84
    assert len(tickers) == len(set(tickers))
    assert "DXJ" in tickers
    assert "SPMO" in tickers
    assert "DBMF" in tickers
    assert "AVUV" in tickers
    assert "TSM" in tickers
    assert "IBIT" in tickers
    assert "SMH" in tickers
    assert len(PRESET_PORTFOLIOS) == 9
    preset_ids = {p["id"] for p in PRESET_PORTFOLIOS}
    assert {
        "permanent_portfolio",
        "global_60_40",
        "japan_tech_barbell",
        "factor_defensive",
        "crisis_alpha_factor",
    }.issubset(preset_ids)
    investable_set = set(INVESTABLE_TICKERS)
    for preset in PRESET_PORTFOLIOS:
        weights = preset["weights"]
        assert abs(sum(weights.values()) - 1.0) < 1e-6
        assert all(t in investable_set for t in weights)

    # Privacy check negative test: dynamically assemble forbidden strings to keep source clean
    leak_file = tmp_path / "leak.md"
    fake_path = "c:" + "\\Users\\" + "sam36\\secret"
    fake_term = "My " + "C" + "V notes"
    leak_file.write_text(f"path: {fake_path}\n{fake_term}\n", encoding="utf-8")
    violations = scan_repo(root=tmp_path)
    assert any("parent_workspace_path" in v for v in violations)
    assert any("meta_cv_leak" in v for v in violations)


def test_fetch_market_fallback_cache_stale_and_spy_guard(tmp_path: pathlib.Path) -> None:
    import pytest
    from data_pipeline.fetch_market import fetch_universe_market_data

    dates = pd.bdate_range("2025-01-02", periods=35)
    spy_s = pd.Series(np.linspace(100.0, 110.0, len(dates)), index=dates)
    qqq_stale = pd.Series(np.linspace(200.0, 210.0, len(dates) - 1), index=dates[:-1])
    vol_s = pd.Series(1_000_000.0, index=dates)

    # Cache file with IEF so fallback restores it when download fails
    cache_path = tmp_path / "universe_prices.json"
    cache_path.write_text(
        json.dumps({"dates": [d.strftime("%Y-%m-%d") for d in dates], "series": {"IEF": [95.0] * len(dates)}}),
        encoding="utf-8",
    )

    def _fake_single(ticker: str, start: str, retries: int = 3):
        if ticker == "SPY":
            return spy_s, vol_s
        if ticker == "QQQ":
            return qqq_stale, vol_s.iloc[:-1]
        raise ValueError("fail")

    with (
        patch("data_pipeline.fetch_market.yf.download", side_effect=RuntimeError("bulk fail")),
        patch("data_pipeline.fetch_market._download_single", side_effect=_fake_single),
    ):
        prices_df, _, status = fetch_universe_market_data(existing_prices_path=cache_path)

    assert "IEF" in status["restored_from_cache"]
    assert "QQQ" in status["stale_tickers"]
    assert status["yf_status"] == "partial_fallback"
    assert pd.notna(prices_df["QQQ"].iloc[-1])  # ffilled 1 day

    # Missing SPY must abort
    with (
        patch("data_pipeline.fetch_market.yf.download", side_effect=RuntimeError("bulk fail")),
        patch("data_pipeline.fetch_market._download_single", side_effect=ValueError("no spy")),
    ):
        with pytest.raises(RuntimeError, match="SPY"):
            fetch_universe_market_data()


def test_static_snapshots_84_asset_integrity() -> None:
    data_dir = pathlib.Path(__file__).resolve().parents[2] / "frontend" / "public" / "data"
    meta = json.loads((data_dir / "meta.json").read_text(encoding="utf-8"))
    scanner_corr = json.loads((data_dir / "scanner_and_corr.json").read_text(encoding="utf-8"))
    prices = json.loads((data_dir / "universe_prices.json").read_text(encoding="utf-8"))

    expected_tickers = [a.ticker for a in ASSETS]
    expected_set = set(expected_tickers)
    assert len(expected_tickers) == 84

    assert meta["universe_count"] == 84
    assert meta["failed_tickers"] == []

    price_assets = prices["assets"]
    scanner_rows = scanner_corr["scanner"]
    price_tickers = [a["ticker"] for a in price_assets]
    scanner_tickers = [r["ticker"] for r in scanner_rows]
    assert len(price_tickers) == 84 and len(set(price_tickers)) == 84
    assert len(scanner_tickers) == 84 and len(set(scanner_tickers)) == 84
    assert set(price_tickers) == expected_set
    assert set(scanner_tickers) == expected_set

    dates: list[str] = prices["dates"]
    trading_days: int = prices["trading_days"]
    assert trading_days >= 5282
    assert len(dates) == trading_days

    date_index = {d: i for i, d in enumerate(dates)}
    scanner_by_ticker = {r["ticker"]: r for r in scanner_rows}
    date_re = re.compile(r"^\d{4}-\d{2}-\d{2}$")

    for asset_meta in price_assets:
        ticker = asset_meta["ticker"]
        first_date = asset_meta["first_date"]
        assert isinstance(first_date, str) and date_re.match(first_date)
        assert first_date in date_index

        series = prices["series"][ticker]
        assert len(series) == trading_days

        start_idx = date_index[first_date]
        assert all(v is None for v in series[:start_idx]), f"{ticker} has value before first_date"
        tail = series[start_idx:]
        assert len(tail) > 0
        for v in tail:
            assert isinstance(v, (int, float)) and math.isfinite(v) and v > 0, (
                f"{ticker} has invalid price after first_date: {v!r}"
            )

        row = scanner_by_ticker[ticker]
        assert isinstance(row.get("first_date"), str) and date_re.match(row["first_date"])
        assert row["first_date"] == first_date
        assert row["last_close"] is not None
        assert abs(float(series[-1]) - float(row["last_close"])) <= 0.02, (
            f"{ticker} last_close mismatch: series={series[-1]} vs scanner={row['last_close']}"
        )

    assert len(prices["presets"]) == 9
    assert any(p["id"] == "crisis_alpha_factor" for p in prices["presets"])
