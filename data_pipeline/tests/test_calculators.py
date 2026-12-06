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
