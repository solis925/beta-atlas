"""Fetch historical daily prices and volumes for the public BetaAtlas universe."""

from __future__ import annotations

import datetime as dt
import json
import pathlib
import time
from typing import Any
from zoneinfo import ZoneInfo

import pandas as pd
import yfinance as yf

from .universe import ASSETS


def get_eastern_now(now_utc: dt.datetime | None = None) -> dt.datetime:
    """Return current US Eastern time (EST/EDT via ZoneInfo, fallback UTC-5)."""
    base = now_utc or dt.datetime.now(dt.timezone.utc)
    try:
        return base.astimezone(ZoneInfo("America/New_York"))
    except Exception:  # noqa: BLE001
        return base.astimezone(dt.timezone(dt.timedelta(hours=-5)))


def _clean_series(series: pd.Series) -> pd.Series:
    s = pd.to_numeric(series, errors="coerce").dropna()
    s.index = pd.to_datetime(s.index).tz_localize(None).normalize()
    s = s[~s.index.duplicated(keep="last")].sort_index()
    return s


def _download_single(ticker: str, start: str, retries: int = 3) -> tuple[pd.Series, pd.Series]:
    last_err: Exception | None = None
    for attempt in range(max(1, retries)):
        try:
            df = yf.download(
                ticker,
                start=start,
                auto_adjust=True,
                progress=False,
                threads=False,
            )
            if df is None or df.empty:
                raise ValueError(f"Empty dataframe returned for {ticker}")

            if isinstance(df.columns, pd.MultiIndex):
                close = df["Close"][ticker] if ticker in df["Close"].columns else df["Close"].iloc[:, 0]
                vol = df["Volume"][ticker] if ticker in df["Volume"].columns else df["Volume"].iloc[:, 0]
            else:
                close = df["Close"]
                vol = df["Volume"] if "Volume" in df.columns else pd.Series(0.0, index=df.index)

            return _clean_series(close), _clean_series(vol)
        except Exception as exc:  # noqa: BLE001
            last_err = exc
            if attempt < retries - 1:
                time.sleep(1.5 * (2**attempt))

    raise ValueError(f"Failed to download {ticker} after {retries} attempts: {last_err}")


def fetch_universe_market_data(
    start_date: str = "2006-01-01",
    existing_prices_path: pathlib.Path | None = None,
) -> tuple[pd.DataFrame, pd.DataFrame, dict[str, Any]]:
    """Fetch aligned close prices and volumes on the SPY trading calendar.

    Returns (prices_df, volumes_df, status_info).
    """
    tickers = [a.ticker for a in ASSETS]
    close_map: dict[str, pd.Series] = {}
    vol_map: dict[str, pd.Series] = {}
    failed: list[str] = []

    # Primary bulk fetch for speed, followed by isolated per-ticker fallback for gaps
    try:
        bulk = yf.download(
            tickers,
            start=start_date,
            auto_adjust=True,
            progress=False,
            group_by="ticker",
            threads=True,
        )
    except Exception:  # noqa: BLE001
        bulk = None

    for ticker in tickers:
        got = False
        if bulk is not None and not bulk.empty:
            try:
                if isinstance(bulk.columns, pd.MultiIndex) and ticker in bulk.columns.get_level_values(0):
                    sub = bulk[ticker]
                    c = _clean_series(sub["Close"])
                    v = _clean_series(sub["Volume"]) if "Volume" in sub.columns else pd.Series(0.0, index=c.index)
                    if len(c) > 20:
                        close_map[ticker] = c
                        vol_map[ticker] = v
                        got = True
            except Exception:  # noqa: BLE001
                got = False

        if not got:
            try:
                c, v = _download_single(ticker, start_date)
                if len(c) > 20:
                    close_map[ticker] = c
                    vol_map[ticker] = v
                    got = True
            except Exception:  # noqa: BLE001
                failed.append(ticker)

    # Restore from prior JSON cache if any non-benchmark ticker failed completely
    restored_from_cache: list[str] = []
    if failed and existing_prices_path and existing_prices_path.exists():
        try:
            old_payload = json.loads(existing_prices_path.read_text(encoding="utf-8"))
            old_dates = pd.to_datetime(old_payload.get("dates", []))
            old_series = old_payload.get("series", {})
            for t in list(failed):
                if t in old_series and len(old_series[t]) == len(old_dates):
                    s = pd.Series(old_series[t], index=old_dates, dtype="float64").dropna()
                    if len(s) > 20:
                        close_map[t] = s
                        vol_map[t] = pd.Series(dtype="float64")
                        restored_from_cache.append(t)
                        failed.remove(t)
        except Exception:  # noqa: BLE001
            pass

    if "SPY" not in close_map or close_map["SPY"].empty:
        raise RuntimeError("Critical benchmark SPY failed to download; aborting update.")

    # Master trading calendar anchored strictly to SPY
    master_index = close_map["SPY"].index.sort_values()
    prices_df = pd.DataFrame(index=master_index)
    volumes_df = pd.DataFrame(index=master_index)
    stale_tickers: list[str] = []

    for ticker in tickers:
        if ticker in close_map:
            # Align to master calendar; forward-fill tiny 1-3 day internal gaps only AFTER first_date
            s = close_map[ticker].reindex(master_index)
            first_valid = s.first_valid_index()
            if first_valid is not None:
                if pd.isna(s.iloc[-1]):
                    stale_tickers.append(ticker)
                after = s.loc[first_valid:].ffill(limit=3)
                s.loc[first_valid:] = after
            prices_df[ticker] = s
            volumes_df[ticker] = vol_map[ticker].reindex(master_index) if ticker in vol_map else pd.Series(index=master_index, dtype="float64")
        else:
            prices_df[ticker] = pd.Series(index=master_index, dtype="float64")
            volumes_df[ticker] = pd.Series(index=master_index, dtype="float64")

    latest_date = master_index[-1].strftime("%Y-%m-%d")
    today_et = get_eastern_now().date()
    staleness_days = max(0, (today_et - master_index[-1].date()).days)

    status_info = {
        "yf_status": "ok" if not failed and not restored_from_cache else "partial_fallback",
        "latest_trading_day": latest_date,
        "staleness_days": staleness_days,
        "failed_tickers": failed,
        "restored_from_cache": restored_from_cache,
        "stale_tickers": stale_tickers,
        "total_assets": len(tickers),
        "active_assets": int(prices_df.notna().any().sum()),
    }
    return prices_df, volumes_df, status_info
