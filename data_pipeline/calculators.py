"""Financial analytics calculators for BetaAtlas static JSON generation."""

from __future__ import annotations

import math
from typing import Any

import numpy as np
import pandas as pd

from .universe import ASSETS, CROSS_ASSET_CORR_TICKERS, SECTOR_TICKERS

REGIME_ORDER = ["extreme fear", "fear", "neutral", "greed", "extreme greed"]


def _safe_float(val: Any, digits: int = 4) -> float | None:
    if val is None:
        return None
    try:
        f = float(val)
    except (TypeError, ValueError):
        return None
    if not math.isfinite(f):
        return None
    return round(f, digits)


def classify_rrg_quadrant(rs_ratio: float, rs_momentum: float) -> str:
    if rs_ratio >= 100.0 and rs_momentum >= 100.0:
        return "Leading"
    if rs_ratio >= 100.0 and rs_momentum < 100.0:
        return "Weakening"
    if rs_ratio < 100.0 and rs_momentum < 100.0:
        return "Lagging"
    return "Improving"


def compute_rrg_series(
    sector_prices: pd.Series,
    spy_prices: pd.Series,
    trail_weeks: int = 26,
) -> dict[str, Any]:
    """Compute weekly JdK-style normalized RS-Ratio & RS-Momentum around 100."""
    df = pd.concat(
        [sector_prices.rename("sec"), spy_prices.rename("spy")],
        axis=1,
        sort=True,
    ).dropna()

    if len(df) < 180:
        return {
            "trail": [],
            "quadrant": "Neutral",
            "rs_ratio": 100.0,
            "rs_momentum": 100.0,
            "is_partial_week": False,
            "weeks_in_quadrant": 0,
            "heading_deg": None,
            "distance_from_center": 0.0,
        }

    # Group into W-FRI buckets but label each week by its actual last trading day (<= as_of)
    week_rows: list[tuple[pd.Timestamp, float, float, int]] = []
    for _, grp in df.groupby(pd.Grouper(freq="W-FRI")):
        if grp.empty:
            continue
        last_row = grp.iloc[-1]
        week_rows.append((grp.index[-1], float(last_row["sec"]), float(last_row["spy"]), len(grp)))

    if len(week_rows) < 60:
        return {
            "trail": [],
            "quadrant": "Neutral",
            "rs_ratio": 100.0,
            "rs_momentum": 100.0,
            "is_partial_week": False,
            "weeks_in_quadrant": 0,
            "heading_deg": None,
            "distance_from_center": 0.0,
        }

    weekly = pd.DataFrame(
        {"sec": [r[1] for r in week_rows], "spy": [r[2] for r in week_rows]},
        index=pd.DatetimeIndex([r[0] for r in week_rows]),
    )
    last_actual_date = week_rows[-1][0]
    last_bucket_days = week_rows[-1][3]
    is_partial_week = bool(last_actual_date.weekday() < 4 and last_bucket_days < 5)

    rs = 100.0 * (weekly["sec"] / weekly["spy"])
    ema10 = rs.ewm(span=10, adjust=False).mean()
    ema26 = rs.ewm(span=26, adjust=False).mean()
    raw_ratio = ema10 / ema26

    # Handle degenerate constant benchmark case (e.g., SPY vs SPY -> exact 100, 100)
    if float(raw_ratio.std(ddof=0)) < 1e-12:
        tail_dates = [d.strftime("%Y-%m-%d") for d in weekly.index[-trail_weeks:]]
        return {
            "trail": [{"date": d, "rs_ratio": 100.0, "rs_momentum": 100.0} for d in tail_dates],
            "quadrant": "Leading",
            "rs_ratio": 100.0,
            "rs_momentum": 100.0,
            "is_partial_week": is_partial_week,
            "weeks_in_quadrant": len(weekly),
            "heading_deg": None,
            "distance_from_center": 0.0,
        }

    mean_r = raw_ratio.rolling(52, min_periods=26).mean()
    std_r = raw_ratio.rolling(52, min_periods=26).std(ddof=0).replace(0.0, np.nan)
    rs_ratio = (100.0 + (raw_ratio - mean_r) / std_r).fillna(100.0)

    m_ema4 = rs_ratio.ewm(span=4, adjust=False).mean()
    m_ema10 = rs_ratio.ewm(span=10, adjust=False).mean()
    raw_mom = m_ema4 / m_ema10
    mean_m = raw_mom.rolling(52, min_periods=26).mean()
    std_m = raw_mom.rolling(52, min_periods=26).std(ddof=0).replace(0.0, np.nan)
    rs_momentum = (100.0 + (raw_mom - mean_m) / std_m).fillna(100.0)

    valid = pd.concat([rs_ratio.rename("r"), rs_momentum.rename("m")], axis=1).dropna()
    tail = valid.tail(trail_weeks)
    trail = [
        {
            "date": idx.strftime("%Y-%m-%d"),
            "rs_ratio": round(float(row["r"]), 3),
            "rs_momentum": round(float(row["m"]), 3),
        }
        for idx, row in tail.iterrows()
    ]
    latest_r = trail[-1]["rs_ratio"] if trail else 100.0
    latest_m = trail[-1]["rs_momentum"] if trail else 100.0
    latest_q = classify_rrg_quadrant(latest_r, latest_m)

    # Consecutive weeks spent in current quadrant
    weeks_in_quadrant = 0
    for _, row in valid.iloc[::-1].iterrows():
        q = classify_rrg_quadrant(round(float(row["r"]), 3), round(float(row["m"]), 3))
        if q == latest_q:
            weeks_in_quadrant += 1
        else:
            break

    heading_deg: float | None = None
    if len(trail) >= 2:
        dr = trail[-1]["rs_ratio"] - trail[-2]["rs_ratio"]
        dm = trail[-1]["rs_momentum"] - trail[-2]["rs_momentum"]
        if math.hypot(dr, dm) > 1e-9:
            deg = math.degrees(math.atan2(dm, dr))
            heading_deg = _safe_float(deg % 360.0, 1)

    distance_from_center = _safe_float(math.hypot(latest_r - 100.0, latest_m - 100.0), 3) or 0.0

    return {
        "trail": trail,
        "quadrant": latest_q,
        "rs_ratio": latest_r,
        "rs_momentum": latest_m,
        "is_partial_week": is_partial_week,
        "weeks_in_quadrant": weeks_in_quadrant,
        "heading_deg": heading_deg,
        "distance_from_center": distance_from_center,
    }


def compute_sectors_rrg_payload(prices_df: pd.DataFrame, trail_weeks: int = 26) -> dict[str, Any]:
    """Build sectors_rrg.json payload for all 11 US GICS sector ETFs."""
    spy = prices_df["SPY"].dropna()
    asset_lookup = {a.ticker: a.name for a in ASSETS}
    as_of = spy.index[-1].strftime("%Y-%m-%d")
    current_year_start = f"{spy.index[-1].year}-01-01"

    sectors_out: list[dict[str, Any]] = []
    for ticker in SECTOR_TICKERS:
        if ticker not in prices_df.columns:
            continue
        sec = prices_df[ticker].dropna()
        if sec.empty:
            continue

        rrg = compute_rrg_series(sec, spy, trail_weeks=trail_weeks)
        aligned = pd.concat([sec.rename("sec"), spy.rename("spy")], axis=1, sort=True).dropna()

        def _rel_return(days: int) -> float | None:
            if len(aligned) <= days:
                return None
            sec_ret = aligned["sec"].iloc[-1] / aligned["sec"].iloc[-1 - days] - 1.0
            spy_ret = aligned["spy"].iloc[-1] / aligned["spy"].iloc[-1 - days] - 1.0
            return _safe_float((sec_ret - spy_ret) * 100.0, 2)

        ytd_slice = aligned[aligned.index >= current_year_start]
        rel_ytd = None
        prior = aligned[aligned.index < current_year_start]
        if len(ytd_slice) >= 1 and (not prior.empty or len(ytd_slice) >= 2):
            # Anchor at last trading day before current year when available (supports Jan first trading day)
            base_sec = prior["sec"].iloc[-1] if not prior.empty else ytd_slice["sec"].iloc[0]
            base_spy = prior["spy"].iloc[-1] if not prior.empty else ytd_slice["spy"].iloc[0]
            if base_sec > 0 and base_spy > 0:
                sec_ytd = aligned["sec"].iloc[-1] / base_sec - 1.0
                spy_ytd = aligned["spy"].iloc[-1] / base_spy - 1.0
                rel_ytd = _safe_float((sec_ytd - spy_ytd) * 100.0, 2)

        # Recent 60-day relative strength line normalized to 100 for click-to-inspect
        rs_60 = aligned.tail(60)
        rel_ratio_60 = rs_60["sec"] / rs_60["spy"]
        base_r60 = float(rel_ratio_60.iloc[0]) if len(rel_ratio_60) > 0 else 0.0
        if base_r60 > 0 and math.isfinite(base_r60):
            rel_norm_60 = [
                _safe_float(v / base_r60 * 100.0, 2) or 100.0 for v in rel_ratio_60.tolist()
            ]
        else:
            rel_norm_60 = [100.0] * len(rel_ratio_60)
        rel_dates_60 = [d.strftime("%Y-%m-%d") for d in rs_60.index]

        sectors_out.append(
            {
                "ticker": ticker,
                "name": asset_lookup.get(ticker, ticker),
                "quadrant": rrg["quadrant"],
                "rs_ratio": rrg["rs_ratio"],
                "rs_momentum": rrg["rs_momentum"],
                "is_partial_week": rrg["is_partial_week"],
                "weeks_in_quadrant": rrg["weeks_in_quadrant"],
                "heading_deg": rrg["heading_deg"],
                "distance_from_center": rrg["distance_from_center"],
                "rel_1m_pct": _rel_return(21),
                "rel_3m_pct": _rel_return(63),
                "rel_ytd_pct": rel_ytd,
                "trail": rrg["trail"],
                "rel_60d_dates": rel_dates_60,
                "rel_60d_curve": rel_norm_60,
            }
        )

    return {
        "as_of": as_of,
        "benchmark": "SPY",
        "trail_weeks": trail_weeks,
        "sectors": sectors_out,
    }


def compute_rsi(series: pd.Series, period: int = 14) -> float | None:
    s = series.dropna()
    if len(s) < period + 2:
        return None
    delta = s.diff().dropna()
    gain = delta.clip(lower=0.0)
    loss = (-delta).clip(lower=0.0)
    avg_gain = gain.ewm(alpha=1.0 / period, min_periods=period, adjust=False).mean()
    avg_loss = loss.ewm(alpha=1.0 / period, min_periods=period, adjust=False).mean()

    last_g = float(avg_gain.iloc[-1])
    last_l = float(avg_loss.iloc[-1])
    if last_l < 1e-12:
        return 100.0 if last_g > 0 else 50.0
    rs = last_g / last_l
    rsi = 100.0 - (100.0 / (1.0 + rs))
    return _safe_float(min(100.0, max(0.0, rsi)), 2)


def _corr_matrix_dict(returns_df: pd.DataFrame, tickers: list[str]) -> list[list[float | None]]:
    clean = returns_df[tickers].dropna()
    if len(clean) < 10:
        return [[1.0 if i == j else None for j in range(len(tickers))] for i in range(len(tickers))]
    corr = clean.corr()
    matrix: list[list[float | None]] = []
    for i, t1 in enumerate(tickers):
        row: list[float | None] = []
        for j, t2 in enumerate(tickers):
            if i == j:
                row.append(1.0)
            else:
                val = corr.loc[t1, t2]
                row.append(_safe_float(val, 3))
        matrix.append(row)
    return matrix


def compute_scanner_and_corr(prices_df: pd.DataFrame, volumes_df: pd.DataFrame) -> dict[str, Any]:
    """Compute daily market anomaly scanner and multi-regime cross-asset correlations."""
    as_of = prices_df.index[-1].strftime("%Y-%m-%d")
    scanner_rows: list[dict[str, Any]] = []

    for meta in ASSETS:
        ticker = meta.ticker
        if ticker not in prices_df.columns:
            continue
        p = prices_df[ticker].dropna()
        if len(p) < 25:
            continue

        last_px = float(p.iloc[-1])
        chg_1d = (last_px / float(p.iloc[-2]) - 1.0) * 100.0 if len(p) >= 2 else None
        chg_5d = (last_px / float(p.iloc[-6]) - 1.0) * 100.0 if len(p) >= 6 else None
        chg_20d = (last_px / float(p.iloc[-21]) - 1.0) * 100.0 if len(p) >= 21 else None

        win_52w = p.tail(252)
        hi_52w = float(win_52w.max())
        lo_52w = float(win_52w.min())
        dist_hi = (last_px / hi_52w - 1.0) * 100.0 if hi_52w > 0 else None
        dist_lo = (last_px / lo_52w - 1.0) * 100.0 if lo_52w > 0 else None

        vol_z: float | None = None
        if meta.category != "volatility" and ticker in volumes_df.columns:
            # Align strictly to price index so a missing latest volume never silently uses yesterday's
            v_aligned = volumes_df.reindex(p.index)[ticker]
            if len(v_aligned) >= 21 and pd.notna(v_aligned.iloc[-1]):
                today_v = float(v_aligned.iloc[-1])
                hist_v = v_aligned.iloc[-21:-1].dropna()
                if len(hist_v) >= 10 and today_v > 0:
                    std_v = float(hist_v.std(ddof=1))
                    if std_v > 0:
                        vol_z = _safe_float((today_v - float(hist_v.mean())) / std_v, 2)

        first_date = p.index[0].strftime("%Y-%m-%d") if not p.empty else None

        scanner_rows.append(
            {
                "ticker": ticker,
                "name": meta.name,
                "category": meta.category,
                "first_date": first_date,
                "last_close": _safe_float(last_px, 2),
                "chg_1d_pct": _safe_float(chg_1d, 2),
                "chg_5d_pct": _safe_float(chg_5d, 2),
                "chg_20d_pct": _safe_float(chg_20d, 2),
                "rsi_14": compute_rsi(p, 14),
                "vol_zscore_20d": vol_z,
                "dist_52w_high_pct": _safe_float(dist_hi, 2),
                "dist_52w_low_pct": _safe_float(dist_lo, 2),
            }
        )

    # Cross-asset correlations
    avail_corr = [t for t in CROSS_ASSET_CORR_TICKERS if t in prices_df.columns]
    returns_all = prices_df[avail_corr].pct_change().dropna()
    recent_60 = returns_all.tail(60)

    vix_series = prices_df["^VIX"].reindex(returns_all.index) if "^VIX" in prices_df.columns else pd.Series(dtype=float)
    high_vix_mask = vix_series > 25.0
    high_vix_returns = returns_all.loc[high_vix_mask]

    return {
        "as_of": as_of,
        "scanner": scanner_rows,
        "correlations": {
            "tickers": avail_corr,
            "recent_60d": {
                "label": "Recent 60 Trading Days",
                "sample_days": int(len(recent_60)),
                "matrix": _corr_matrix_dict(recent_60, avail_corr),
            },
            "full_20y": {
                "label": "Full History (2006–Present)",
                "sample_days": int(len(returns_all)),
                "matrix": _corr_matrix_dict(returns_all, avail_corr),
            },
            "high_vix_20y": {
                "label": "Stress Regime (VIX > 25)",
                "sample_days": int(len(high_vix_returns)),
                "matrix": _corr_matrix_dict(high_vix_returns, avail_corr),
            },
        },
    }


def compute_sentiment_regime_stats(
    history: list[dict[str, Any]],
    prices_df: pd.DataFrame,
    target_tickers: list[str] | None = None,
) -> dict[str, Any]:
    """Compute forward (t-1 lagged) and same-day conditional return stats by CNN sentiment bucket."""
    if target_tickers is None:
        target_tickers = ["SPY", "QQQ", "TLT", "GLD"]

    if not history:
        return {"sample_days": 0, "lagged_1d": [], "same_day": []}

    sent_df = pd.DataFrame(history)
    sent_df["date"] = pd.to_datetime(sent_df["date"])
    sent_df = sent_df.drop_duplicates(subset=["date"]).set_index("date").sort_index()
    sent_df["bucket"] = sent_df["rating"].astype(str).str.lower()

    avail = [t for t in target_tickers if t in prices_df.columns]
    rets = prices_df[avail].pct_change().dropna(how="all")

    def _summarize(mode: str) -> list[dict[str, Any]]:
        if mode == "lagged_1d":
            # Map each sentiment date strictly to the next single trading day (<= 5 calendar days ahead)
            trade_idx = rets.index
            mapped: dict[pd.Timestamp, str] = {}
            for s_date, bucket_val in sent_df["bucket"].items():
                pos = int(trade_idx.searchsorted(s_date, side="right"))
                if pos < len(trade_idx):
                    next_td = trade_idx[pos]
                    if (next_td - s_date).days <= 5:
                        mapped[next_td] = str(bucket_val)
            lagged_series = pd.Series(mapped, name="bucket")
            joined = rets.join(lagged_series, how="inner").dropna(subset=["bucket"])
        else:
            joined = rets.join(sent_df["bucket"].rename("bucket"), how="inner").dropna(subset=["bucket"])

        rows: list[dict[str, Any]] = []
        for bucket in REGIME_ORDER:
            sub = joined[joined["bucket"] == bucket]
            n_days = int(len(sub))
            stats_by_ticker: dict[str, Any] = {}
            for t in avail:
                ts = sub[t].dropna()
                if len(ts) >= 5:
                    mean_d = float(ts.mean())
                    ann_ret = mean_d * 252.0 * 100.0
                    ann_vol = float(ts.std(ddof=1)) * math.sqrt(252.0) * 100.0
                    win_rate = float((ts > 0).mean()) * 100.0
                    stats_by_ticker[t] = {
                        "mean_daily_pct": _safe_float(mean_d * 100.0, 3),
                        "ann_return_pct": _safe_float(ann_ret, 2),
                        "ann_vol_pct": _safe_float(ann_vol, 2),
                        "win_rate_pct": _safe_float(win_rate, 1),
                    }
                elif len(ts) >= 1:
                    mean_d = float(ts.mean())
                    win_rate = float((ts > 0).mean()) * 100.0
                    stats_by_ticker[t] = {
                        "mean_daily_pct": _safe_float(mean_d * 100.0, 3),
                        "ann_return_pct": None,
                        "ann_vol_pct": None,
                        "win_rate_pct": _safe_float(win_rate, 1),
                    }
                else:
                    stats_by_ticker[t] = {
                        "mean_daily_pct": None,
                        "ann_return_pct": None,
                        "ann_vol_pct": None,
                        "win_rate_pct": None,
                    }

            rows.append(
                {
                    "bucket": bucket,
                    "days": n_days,
                    "assets": stats_by_ticker,
                }
            )
        return rows

    lagged_rows = _summarize("lagged_1d")
    same_rows = _summarize("same_day")
    total_days = sum(r["days"] for r in lagged_rows)

    return {
        "sample_days": total_days,
        "window_start": sent_df.index.min().strftime("%Y-%m-%d"),
        "window_end": sent_df.index.max().strftime("%Y-%m-%d"),
        "tickers": avail,
        "lagged_1d": lagged_rows,
        "same_day": same_rows,
    }
