// ============================================================
//  Mock market data provider
// ------------------------------------------------------------
//  Generates realistic market signals with no API keys required.
//
//  Design goals:
//   - DETERMINISTIC per trading day, so the once-daily written
//     summary is stable all day (seeded by the trading-day string).
//   - SLIGHTLY LIVE, so the dial gently moves between polls — we
//     layer a small random "jitter" on top of the daily posture.
//
//  Swap this out for `fetchLiveSignals` in marketData.ts once you
//  add API keys; both return the identical MarketSignals shape.
// ============================================================

import type { Headline, MarketSignals, Quote } from "./types";

/** Deterministic 32-bit hash of a string -> uint32 seed. */
function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** mulberry32 — tiny seeded PRNG returning a function that yields [0,1). */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const POSITIVE_HEADLINES = [
  "Megacap tech leads broad rally as risk appetite returns",
  "Cooling inflation print fuels soft-landing optimism",
  "Strong earnings beats lift sentiment across sectors",
  "Mega-cap buybacks underpin the bid into the close",
  "Falling yields give equities room to run",
  "Consumer resilience surprises to the upside",
];

const NEGATIVE_HEADLINES = [
  "Rate-cut bets unwind as yields push higher",
  "Growth scare hits cyclicals; defensives outperform",
  "Sticky inflation data revives hawkish fears",
  "Mega-cap wobble drags the broader tape lower",
  "Credit spreads widen as risk-off tone builds",
  "Geopolitical jitters sap appetite for risk",
];

const NEUTRAL_HEADLINES = [
  "Markets drift ahead of key macro data",
  "Indices little changed in tight, rangebound trade",
  "Investors await Fed guidance before committing",
  "Mixed earnings leave the tape directionless",
  "Light-volume session keeps benchmarks pinned",
];

/**
 * Build market signals.
 *
 * @param seedKey  A stable key for the day (trading-day string). Drives the
 *                 day's underlying posture so the summary stays constant.
 * @param jitter   Live-jitter amplitude. 0 = the pristine daily posture
 *                 (used for the summary); a small value (e.g. 0.15) gives the
 *                 live dial gentle movement between polls.
 */
export function getMockSignals(seedKey: string, jitter = 0): MarketSignals {
  const rng = mulberry32(hashString(seedKey));

  // The day's underlying "bias", -1 (bearish) .. 1 (bullish).
  const bias = (rng() * 2 - 1) * 0.85;

  // Live jitter uses real randomness so each poll differs a touch.
  const j = (amp: number) => (jitter > 0 ? (Math.random() * 2 - 1) * amp * jitter : 0);

  // Each index broadly tracks the bias but with its own personality.
  const mkIndex = (symbol: string, name: string, beta: number, noise: number): Quote => {
    const base = bias * 1.6 * beta + (rng() * 2 - 1) * noise;
    return {
      symbol,
      name,
      changePct: round2(base + j(0.6)),
    };
  };

  const indices: Quote[] = [
    mkIndex("SPX", "S&P 500", 1.0, 0.25),
    mkIndex("NDX", "Nasdaq 100", 1.25, 0.4), // higher beta
    mkIndex("DJI", "Dow Jones", 0.8, 0.2),
  ];

  const futures: Quote[] = [
    mkIndex("ES", "S&P 500 Futures", 1.0, 0.2),
    mkIndex("NQ", "Nasdaq Futures", 1.25, 0.3),
  ];

  // VIX moves inversely to the bias: bullish days -> calm, bearish -> fearful.
  const vix = round2(clamp(19 - bias * 7 + (rng() * 2 - 1) * 1.5 + j(2), 10.5, 44));
  const vixChangePct = round2(-bias * 9 + (rng() * 2 - 1) * 3 + j(6));

  // News sentiment hugs the bias with some spread.
  const newsSentiment = round2(clamp(bias * 0.8 + (rng() * 2 - 1) * 0.25 + j(0.3), -1, 1));
  const newsHeadlines = pickHeadlines(rng, newsSentiment);

  // Momentum / breadth: bias plus its own noise.
  const momentum = round2(clamp(bias * 0.75 + (rng() * 2 - 1) * 0.3 + j(0.35), -1, 1));

  return {
    indices,
    futures,
    vix,
    vixChangePct,
    newsSentiment,
    newsHeadlines,
    momentum,
  };
}

function pickHeadlines(rng: () => number, sentiment: number): Headline[] {
  // Bias the pool toward the day's sentiment, but always mix in some variety.
  const pool: { title: string; sentiment: number }[] = [];
  const push = (titles: string[], s: number, n: number) => {
    for (let i = 0; i < n; i++) {
      const idx = Math.floor(rng() * titles.length);
      pool.push({ title: titles[idx], sentiment: round2(s + (rng() * 2 - 1) * 0.2) });
    }
  };

  if (sentiment > 0.15) {
    push(POSITIVE_HEADLINES, 0.55, 3);
    push(NEUTRAL_HEADLINES, 0.0, 1);
    push(NEGATIVE_HEADLINES, -0.5, 1);
  } else if (sentiment < -0.15) {
    push(NEGATIVE_HEADLINES, -0.55, 3);
    push(NEUTRAL_HEADLINES, 0.0, 1);
    push(POSITIVE_HEADLINES, 0.5, 1);
  } else {
    push(NEUTRAL_HEADLINES, 0.0, 2);
    push(POSITIVE_HEADLINES, 0.5, 1);
    push(NEGATIVE_HEADLINES, -0.5, 1);
  }

  // De-duplicate by title, keep first 5.
  const seen = new Set<string>();
  const out: Headline[] = [];
  for (const h of pool) {
    if (seen.has(h.title)) continue;
    seen.add(h.title);
    out.push({ ...h, source: "Taurel Newsroom (mock)", sentiment: clamp(h.sentiment, -1, 1) });
    if (out.length >= 5) break;
  }
  return out;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}
