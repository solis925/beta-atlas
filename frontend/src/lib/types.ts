export type HealthStatus = "ok" | "fallback_cached" | "partial_fallback";

export interface DataCoverageInfo {
  price_start_date: string;
  price_end_date: string;
  price_trading_days: number;
  sentiment_start_date: string;
  sentiment_end_date: string;
  sentiment_days: number;
  rrg_start_date: string;
  rrg_end_date: string;
  rrg_weeks: number;
}

export interface MetaPayload {
  project: string;
  generated_at_utc: string;
  generated_at_est: string;
  latest_trading_day: string;
  staleness_days: number;
  cnn_status: HealthStatus;
  yf_status: HealthStatus;
  failed_tickers: string[];
  restored_from_cache: string[];
  stale_tickers?: string[];
  universe_count: number;
  history_start: string;
  cnn_history_days: number;
  data_coverage?: DataCoverageInfo;
}

export interface SentimentIndicator {
  key: string;
  name: string;
  description: string;
  score: number | null;
  rating: string;
}

export interface SentimentHistoryPoint {
  date: string;
  score: number;
  rating: string;
}

export interface RegimeAssetStat {
  mean_daily_pct?: number | null;
  ann_return_pct: number | null;
  ann_vol_pct: number | null;
  win_rate_pct: number | null;
}

export interface SentimentRegimeBucket {
  bucket: string;
  days: number;
  assets: Record<string, RegimeAssetStat>;
}

export interface SentimentPayload {
  current: {
    score: number;
    rating: string;
    timestamp: string;
    previous_close: number | null;
    previous_1_week: number | null;
    previous_1_month: number | null;
    previous_1_year: number | null;
  };
  indicators: SentimentIndicator[];
  history: SentimentHistoryPoint[];
  regime_stats: {
    sample_days: number;
    window_start: string;
    window_end: string;
    tickers: string[];
    lagged_1d: SentimentRegimeBucket[];
    same_day: SentimentRegimeBucket[];
  };
}

export interface RrgTrailPoint {
  date: string;
  rs_ratio: number;
  rs_momentum: number;
}

export interface SectorRrgItem {
  ticker: string;
  name: string;
  quadrant: "Leading" | "Weakening" | "Lagging" | "Improving" | "Neutral";
  rs_ratio: number;
  rs_momentum: number;
  is_partial_week?: boolean;
  weeks_in_quadrant?: number;
  heading_deg?: number | null;
  distance_from_center?: number;
  rel_1m_pct: number | null;
  rel_3m_pct: number | null;
  rel_ytd_pct: number | null;
  trail: RrgTrailPoint[];
  rel_60d_dates: string[];
  rel_60d_curve: number[];
}

export interface SectorsRrgPayload {
  as_of: string;
  benchmark: string;
  trail_weeks: number;
  sectors: SectorRrgItem[];
}

export interface ScannerRow {
  ticker: string;
  name: string;
  category: string;
  first_date?: string | null;
  last_close: number | null;
  chg_1d_pct: number | null;
  chg_5d_pct: number | null;
  chg_20d_pct: number | null;
  rsi_14: number | null;
  vol_zscore_20d: number | null;
  dist_52w_high_pct: number | null;
  dist_52w_low_pct: number | null;
}

export interface CorrelationView {
  label: string;
  sample_days: number;
  matrix: (number | null)[][];
}

export interface ScannerAndCorrPayload {
  as_of: string;
  scanner: ScannerRow[];
  correlations: {
    tickers: string[];
    recent_60d: CorrelationView;
    full_20y: CorrelationView;
    high_vix_20y: CorrelationView;
  };
}

export interface AssetInfo {
  ticker: string;
  name: string;
  category: string;
  first_date: string | null;
  valid_days?: number;
  investable: boolean;
}

export interface PresetPortfolio {
  id: string;
  name: string;
  description: string;
  weights: Record<string, number>;
}

export interface UniversePricesPayload {
  calendar_anchor: string;
  start_date: string;
  end_date: string;
  trading_days: number;
  dates: string[];
  assets: AssetInfo[];
  presets: PresetPortfolio[];
  series: Record<string, (number | null)[]>;
}
