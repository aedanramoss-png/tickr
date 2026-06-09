// ============================================================
//  Taurel scoring model
// ------------------------------------------------------------
//  Turns raw market signals into a single `marketStrengthScore`
//  on a 0..100 scale:
//
//      0   = extremely bearish
//      50  = neutral
//      100 = extremely bullish
//
//  The final score is a weighted blend of four sub-scores. The
//  weights below are the tunable heart of the model — adjust them
//  to change how much each factor matters.
// ============================================================

import type {
  MarketScore,
  MarketSignals,
  ScoreBreakdown,
  SentimentLabel,
} from "./types";

/**
 * Weighting of each factor. Must sum to 1.
 *  - 40% price action of the major indices / futures
 *  - 25% volatility regime (VIX level + direction)
 *  - 25% news sentiment
 *  - 10% momentum / breadth confirmation
 */
export const WEIGHTS = {
  index: 0.4,
  volatility: 0.25,
  news: 0.25,
  momentum: 0.1,
} as const;

// ---------- small math helpers ----------

export function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

/**
 * Linearly remap `value` from the input range to the output range,
 * clamped to the output bounds. This is how we normalise every raw
 * signal onto a comparable 0..100 scale.
 */
export function mapRange(
  value: number,
  inMin: number,
  inMax: number,
  outMin: number,
  outMax: number
): number {
  if (inMax === inMin) return (outMin + outMax) / 2;
  const t = (value - inMin) / (inMax - inMin);
  return clamp(outMin + t * (outMax - outMin), Math.min(outMin, outMax), Math.max(outMin, outMax));
}

// ---------- individual factor sub-scores (each 0..100) ----------

/**
 * Index / futures price action.
 * We average the session percent-change of the indices (and futures, which
 * matter more when the cash market is closed). A broad single-session move of
 * about ±2.5% is treated as the practical extreme, so:
 *      -2.5% avg -> 0   (capitulation)
 *       0.0% avg -> 50  (flat)
 *      +2.5% avg -> 100 (melt-up)
 */
export function scoreIndices(
  indices: { changePct: number }[],
  futures: { changePct: number }[] = []
): number {
  const pool = [...indices, ...futures];
  if (pool.length === 0) return 50;
  const avg = pool.reduce((sum, q) => sum + q.changePct, 0) / pool.length;
  return mapRange(avg, -2.5, 2.5, 0, 100);
}

/**
 * Volatility regime from the VIX.
 * Low VIX = complacent / risk-on (bullish); high VIX = fear (bearish).
 *      VIX 12 -> 100  (very calm)
 *      VIX 20 -> ~57
 *      VIX 35 -> 0    (high fear)
 * We then tilt by the VIX's direction: a spiking VIX is an extra bearish
 * confirmation, a falling VIX an extra bullish one (±10 points max).
 */
export function scoreVolatility(vix: number, vixChangePct: number): number {
  const levelScore = mapRange(vix, 12, 35, 100, 0);
  // Rising VIX (positive change) pushes the score down; falling VIX pushes up.
  const directionTilt = mapRange(vixChangePct, -20, 20, 10, -10);
  return clamp(levelScore + directionTilt, 0, 100);
}

/** News sentiment: a -1..1 aggregate mapped straight onto 0..100. */
export function scoreNews(newsSentiment: number): number {
  return mapRange(newsSentiment, -1, 1, 0, 100);
}

/** Momentum / breadth confirmation: a -1..1 signal mapped onto 0..100. */
export function scoreMomentum(momentum: number): number {
  return mapRange(momentum, -1, 1, 0, 100);
}

// ---------- label mapping ----------

/** Convert a 0..100 score into the five-band sentiment label. */
export function labelForScore(score: number): SentimentLabel {
  if (score < 20) return "Very Bearish";
  if (score < 40) return "Bearish";
  if (score < 60) return "Neutral";
  if (score < 80) return "Bullish";
  return "Very Bullish";
}

// ---------- the model ----------

/**
 * Compute the full market-strength score from raw signals.
 * Returns the 0..100 score, its label, and a transparent breakdown of how
 * each factor contributed (useful for the UI and for debugging the model).
 */
export function computeScore(signals: MarketSignals): MarketScore {
  const index = scoreIndices(signals.indices, signals.futures);
  const volatility = scoreVolatility(signals.vix, signals.vixChangePct);
  const news = scoreNews(signals.newsSentiment);
  const momentum = scoreMomentum(signals.momentum);

  const contributions = {
    index: index * WEIGHTS.index,
    volatility: volatility * WEIGHTS.volatility,
    news: news * WEIGHTS.news,
    momentum: momentum * WEIGHTS.momentum,
  };

  const raw =
    contributions.index +
    contributions.volatility +
    contributions.news +
    contributions.momentum;

  const score = Math.round(clamp(raw, 0, 100));

  const breakdown: ScoreBreakdown = {
    index,
    volatility,
    news,
    momentum,
    contributions,
  };

  return { score, label: labelForScore(score), breakdown };
}
