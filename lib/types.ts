// ============================================================
//  Shared types for the Taurel data + scoring layer
// ============================================================

export type SentimentLabel =
  | "Very Bearish"
  | "Bearish"
  | "Neutral"
  | "Bullish"
  | "Very Bullish";

/** A single tradable instrument's daily snapshot. */
export interface Quote {
  symbol: string;
  name: string;
  /** Percent change on the session, e.g. 1.24 means +1.24%. */
  changePct: number;
  /** Last price, when available. */
  price?: number;
}

/** A scored news headline. */
export interface Headline {
  title: string;
  /** Per-article sentiment, -1 (very negative) .. 1 (very positive). */
  sentiment: number;
  source?: string;
  url?: string;
}

/**
 * The raw market signals that feed the scoring model. This is the single
 * shape every data provider (mock or live) must return.
 */
export interface MarketSignals {
  /** Major indices (or ETF proxies: SPY, QQQ, DIA). */
  indices: Quote[];
  /** Index futures, when the cash market is closed. */
  futures: Quote[];
  /** Current VIX level (e.g. 16.4). */
  vix: number;
  /** VIX percent change on the session. */
  vixChangePct: number;
  /** Aggregate news sentiment, -1 .. 1. */
  newsSentiment: number;
  /** The headlines that produced the aggregate sentiment. */
  newsHeadlines: Headline[];
  /**
   * Confirmation/momentum signal, -1 .. 1. In practice this blends market
   * breadth (advancers vs decliners) and short-term trend persistence.
   */
  momentum: number;
}

/** The four weighted sub-scores plus their weighted contributions. */
export interface ScoreBreakdown {
  index: number; // 0..100
  volatility: number; // 0..100
  news: number; // 0..100
  momentum: number; // 0..100
  /** Each sub-score multiplied by its weight (these sum to `score`). */
  contributions: {
    index: number;
    volatility: number;
    news: number;
    momentum: number;
  };
}

export interface MarketScore {
  /** Final market-strength score, 0 (extremely bearish) .. 100 (extremely bullish). */
  score: number;
  label: SentimentLabel;
  breakdown: ScoreBreakdown;
}

/** The once-per-trading-day written prediction. */
export interface DailySummary {
  headline: string;
  text: string;
  label: SentimentLabel;
  score: number;
  /** Trading day this summary belongs to, `YYYY-MM-DD` in US/Eastern. */
  tradingDay: string;
  /** ISO timestamp the summary was generated. */
  generatedAt: string;
}

/** The full payload returned by `/api/market`. */
export interface MarketSnapshot {
  live: MarketScore & {
    signals: MarketSignals;
    /** ISO timestamp the live reading was taken. */
    asOf: string;
  };
  summary: DailySummary;
  /** ISO timestamp of the next summary refresh (next US market open). */
  nextRefresh: string;
  /** True when the data is generated (mock) rather than from a live provider. */
  mock: boolean;
  /** Optional human-readable note (e.g. why mock mode is active). */
  note?: string;
}
