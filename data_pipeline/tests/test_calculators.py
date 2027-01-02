"""Unit and invariant tests for RRG, RSI, correlations, and zero-lookahead regime stats."""

from __future__ import annotations

import numpy as np
import pandas as pd

from data_pipeline.calculators import (
    classify_rrg_quadrant,
    compute_rrg_series,
    compute_rsi,
    compute_scanner_and_corr,
    compute_sentiment_regime_stats,
)


def test_rrg_benchmark_identity_and_synthetic_sector() -> None:
    dates = pd.bdate_range("2022-01-03", periods=600)
    rng = np.random.default_rng(42)
    spy = pd.Series(100.0 * np.exp(np.cumsum(rng.normal(0.0003, 0.01, len(dates)))), index=dates)

    # SPY vs SPY must stay anchored at (100.0, 100.0)
    identity = compute_rrg_series(spy, spy, trail_weeks=12)
    assert identity["rs_ratio"] == 100.0
    assert identity["rs_momentum"] == 100.0

    # Synthetic cyclical sector oscillating vs SPY
    t = np.linspace(0, 6 * np.pi, len(dates))
    sector = spy * (1.0 + 0.12 * np.sin(t))
    res = compute_rrg_series(sector, spy, trail_weeks=12)
    assert len(res["trail"]) == 12
    for pt in res["trail"]:
        assert np.isfinite(pt["rs_ratio"])
        assert np.isfinite(pt["rs_momentum"])
    assert res["quadrant"] in {"Leading", "Weakening", "Lagging", "Improving"}
    assert classify_rrg_quadrant(101.2, 100.5) == "Leading"
    assert classify_rrg_quadrant(101.2, 99.5) == "Weakening"
    assert classify_rrg_quadrant(98.8, 99.5) == "Lagging"
    assert classify_rrg_quadrant(98.8, 100.5) == "Improving"


def test_rsi_bounds() -> None:
    dates = pd.bdate_range("2025-01-01", periods=40)
    up = pd.Series(np.linspace(100.0, 140.0, 40), index=dates)
    down = pd.Series(np.linspace(140.0, 100.0, 40), index=dates)
    assert compute_rsi(up, 14) == 100.0
    assert compute_rsi(down, 14) == 0.0


def test_correlation_matrix_symmetry_and_diagonal() -> None:
    dates = pd.bdate_range("2024-01-01", periods=150)
    rng = np.random.default_rng(7)
    df = pd.DataFrame(
        {
            "SPY": 100.0 * np.exp(np.cumsum(rng.normal(0.0, 0.01, len(dates)))),
            "QQQ": 200.0 * np.exp(np.cumsum(rng.normal(0.0, 0.013, len(dates)))),
            "TLT": 90.0 * np.exp(np.cumsum(rng.normal(0.0, 0.008, len(dates)))),
            "GLD": 180.0 * np.exp(np.cumsum(rng.normal(0.0, 0.009, len(dates)))),
            "USO": 70.0 * np.exp(np.cumsum(rng.normal(0.0, 0.015, len(dates)))),
            "^VIX": 18.0 + 10.0 * np.abs(np.sin(np.linspace(0, 8, len(dates)))),
        },
        index=dates,
    )
    vols = pd.DataFrame({c: 1_000_000.0 + rng.normal(0, 50_000, len(dates)) for c in df.columns}, index=dates)
    payload = compute_scanner_and_corr(df, vols)
    tickers = payload["correlations"]["tickers"]
    mat = payload["correlations"]["recent_60d"]["matrix"]

    assert len(mat) == len(tickers)
    for i in range(len(tickers)):
        assert mat[i][i] == 1.0
        for j in range(len(tickers)):
            assert mat[i][j] == mat[j][i]


def test_lagged_regime_stats_has_zero_lookahead() -> None:
    dates = pd.bdate_range("2026-01-01", periods=5)
    prices = pd.DataFrame({"SPY": [100.0, 102.0, 101.0, 103.0, 108.0]}, index=dates)

    # Base sentiment history: day 3 is 'fear' -> governs day 4 return (+4.85%)
    hist_base = [
        {"date": dates[0].strftime("%Y-%m-%d"), "score": 30.0, "rating": "fear"},
        {"date": dates[1].strftime("%Y-%m-%d"), "score": 30.0, "rating": "fear"},
        {"date": dates[2].strftime("%Y-%m-%d"), "score": 30.0, "rating": "fear"},
        {"date": dates[3].strftime("%Y-%m-%d"), "score": 30.0, "rating": "fear"},
        {"date": dates[4].strftime("%Y-%m-%d"), "score": 30.0, "rating": "fear"},
    ]
    # Mutate ONLY the final day's sentiment to 'extreme greed' -> lagged_1d must NOT change!
    hist_mutated_today = [dict(r) for r in hist_base]
    hist_mutated_today[-1] = {"date": dates[4].strftime("%Y-%m-%d"), "score": 90.0, "rating": "extreme greed"}

    res_base = compute_sentiment_regime_stats(hist_base, prices, target_tickers=["SPY"])
    res_mut = compute_sentiment_regime_stats(hist_mutated_today, prices, target_tickers=["SPY"])

    assert res_base["lagged_1d"] == res_mut["lagged_1d"]
    assert res_base["same_day"] != res_mut["same_day"]


def test_rrg_never_emits_future_dates_and_handles_short_series() -> None:
    # End on Thursday 2026-12-31 -> last trail date must be <= 2026-12-31 (not 2027-01-01!)
    dates = pd.bdate_range("2024-01-02", "2026-12-31")
    rng = np.random.default_rng(11)
    spy = pd.Series(100.0 * np.exp(np.cumsum(rng.normal(0.0002, 0.01, len(dates)))), index=dates)
    sec = spy * (1.0 + 0.08 * np.sin(np.linspace(0, 8 * np.pi, len(dates))))

    res = compute_rrg_series(sec, spy, trail_weeks=12)
    assert res["trail"][-1]["date"] == "2026-12-31"
    assert res["is_partial_week"] is True
    assert res["weeks_in_quadrant"] >= 1
    assert res["distance_from_center"] >= 0.0
    assert res["heading_deg"] is None or (0.0 <= res["heading_deg"] < 360.0)

    short = compute_rrg_series(sec.iloc[:100], spy.iloc[:100])
    assert short["quadrant"] == "Neutral"
    assert short["trail"] == []


def test_sectors_payload_ytd_first_trading_day_and_rsi_flat() -> None:
    from data_pipeline.calculators import compute_sectors_rrg_payload

    # Cross into new year with only 1 trading day in 2026 (Jan 1 holiday excluded)
    dates = pd.bdate_range("2024-01-02", "2026-01-02")
    dates = dates[dates != pd.Timestamp("2026-01-01")]
    spy = pd.Series(np.linspace(100.0, 120.0, len(dates)), index=dates)
    xlk = pd.Series(np.linspace(100.0, 130.0, len(dates)), index=dates)
    xlk.iloc[-1] = xlk.iloc[-2] * 1.02
    spy.iloc[-1] = spy.iloc[-2] * 1.01
    df = pd.DataFrame({"SPY": spy, "XLK": xlk}, index=dates)

    payload = compute_sectors_rrg_payload(df, trail_weeks=8)
    xlk_row = payload["sectors"][0]
    assert xlk_row["ticker"] == "XLK"
    assert xlk_row["rel_ytd_pct"] == 1.0
    assert xlk_row["rel_60d_curve"][0] == 100.0

    # Flat RSI -> 50.0, insufficient -> None
    flat = pd.Series([100.0] * 30, index=pd.bdate_range("2025-01-01", periods=30))
    assert compute_rsi(flat, 14) == 50.0
    assert compute_rsi(flat.iloc[:10], 14) is None


def test_scanner_volume_alignment_and_regime_small_sample_guard() -> None:
    dates = pd.bdate_range("2025-01-02", periods=40)
    df = pd.DataFrame(
        {
            "SPY": np.linspace(100.0, 110.0, len(dates)),
            "^VIX": [30.0] * len(dates),
        },
        index=dates,
    )
    vols = pd.DataFrame({"SPY": [1_000_000.0 + i * 1000 for i in range(len(dates))], "^VIX": [np.nan] * len(dates)}, index=dates)
    vols.iloc[-1, vols.columns.get_loc("SPY")] = np.nan  # latest day volume missing
    out = compute_scanner_and_corr(df, vols)
    spy_scan = next(r for r in out["scanner"] if r["ticker"] == "SPY")
    assert spy_scan["vol_zscore_20d"] is None

    # Regime stats with <5 days should expose mean_daily_pct and suppress noisy ann_return_pct
    hist = [{"date": dates[i].strftime("%Y-%m-%d"), "score": 30.0, "rating": "fear"} for i in range(3)]
    reg = compute_sentiment_regime_stats(hist, df, target_tickers=["SPY"])
    fear_row = next(r for r in reg["lagged_1d"] if r["bucket"] == "fear")
    assert fear_row["days"] <= 4
    assert fear_row["assets"]["SPY"]["ann_return_pct"] is None
    assert fear_row["assets"]["SPY"]["mean_daily_pct"] is not None
    # Empty history guard
    empty = compute_sentiment_regime_stats([], df, target_tickers=["SPY"])
    assert empty["sample_days"] == 0
