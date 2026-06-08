// ============================================================
//  Daily prediction-summary generator
// ------------------------------------------------------------
//  Produces the written market read that sits under the dial.
//  It is fully data-driven: every sentence is assembled from the
//  same signals that produced the score, so the prose always
//  matches the dial. Nothing here is a hardcoded prediction.
// ============================================================

import type { DailySummary, MarketScore, MarketSignals } from "./types";

function pct(n: number): string {
  const sign = n > 0 ? "+" : "";
  return `${sign}${n.toFixed(2)}%`;
}

/** A short qualitative word for a percent move. */
function moveWord(avg: number): string {
  const a = Math.abs(avg);
  if (a < 0.15) return "flat";
  if (a < 0.6) return avg > 0 ? "modestly higher" : "modestly lower";
  if (a < 1.5) return avg > 0 ? "solidly higher" : "solidly lower";
  return avg > 0 ? "sharply higher" : "sharply lower";
}

function vixWord(vix: number): string {
  if (vix < 14) return "very subdued";
  if (vix < 18) return "calm";
  if (vix < 24) return "moderate";
  if (vix < 30) return "elevated";
  return "high";
}

function newsWord(s: number): string {
  if (s > 0.4) return "decidedly upbeat";
  if (s > 0.12) return "leaning positive";
  if (s < -0.4) return "decidedly downbeat";
  if (s < -0.12) return "leaning negative";
  return "mixed";
}

const HEADLINES: Record<string, string> = {
  "Very Bullish": "Risk appetite is running hot",
  Bullish: "Buyers have the upper hand",
  Neutral: "A market in balance",
  Bearish: "Sellers are in control",
  "Very Bearish": "Fear dominates the tape",
};

/**
 * Build the written summary for a session from its (stable) daily signals and
 * the score they produced.
 */
export function buildSummary(
  score: MarketScore,
  signals: MarketSignals,
  tradingDay: string,
  generatedAt: string
): DailySummary {
  const idxAvg =
    signals.indices.reduce((s, q) => s + q.changePct, 0) / Math.max(1, signals.indices.length);

  const indicesText = signals.indices
    .map((q) => `${q.name} ${pct(q.changePct)}`)
    .join(", ");

  const directionClause = `The major indices are trading ${moveWord(idxAvg)} (${indicesText}).`;

  const volClause =
    `Volatility is ${vixWord(signals.vix)} with the VIX near ${signals.vix.toFixed(1)} ` +
    `(${pct(signals.vixChangePct)} on the session), ` +
    `${signals.vixChangePct > 1 ? "a cautionary signal" : signals.vixChangePct < -1 ? "supportive of risk assets" : "broadly steady"}.`;

  const newsClause = `News flow is ${newsWord(signals.newsSentiment)}, and short-term momentum is ${
    signals.momentum > 0.15 ? "confirming the move" : signals.momentum < -0.15 ? "working against it" : "neutral"
  }.`;

  // A closing read that ties the factors to the label.
  const outlook = outlookSentence(score.label, idxAvg, signals);

  const text = [directionClause, volClause, newsClause, outlook].join(" ");

  return {
    headline: HEADLINES[score.label] ?? "Market read",
    text,
    label: score.label,
    score: score.score,
    tradingDay,
    generatedAt,
  };
}

function outlookSentence(
  label: string,
  idxAvg: number,
  signals: MarketSignals
): string {
  switch (label) {
    case "Very Bullish":
      return "With breadth, calm volatility, and supportive headlines all aligned, conditions read as strongly risk-on heading into the session.";
    case "Bullish":
      return "The balance of evidence favors the bulls, though a rise in volatility would be the first thing to watch for a change of tone.";
    case "Neutral":
      return "Signals are pulling in opposite directions, leaving no clear edge — a market best described as wait-and-see until a catalyst breaks the range.";
    case "Bearish":
      return "Pressure is to the downside; relief would likely require volatility to cool and the news tone to stabilize.";
    case "Very Bearish":
      return "Weak price action, a bid for protection, and negative headlines reinforce one another, leaving conditions firmly risk-off.";
    default:
      return "Conditions are evolving; watch volatility and breadth for the next directional cue.";
  }
}
