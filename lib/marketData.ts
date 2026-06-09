// ============================================================
//  Market data orchestrator
// ------------------------------------------------------------
//  The single entry point the API + cron routes call: getSnapshot().
//
//  Responsibilities:
//   1. Choose the data source (mock vs live) from env.
//   2. Produce a LIVE reading (throttled) for the dial.
//   3. Produce / persist the ONCE-PER-DAY summary, keyed by the
//      US/Eastern trading day, using:
//        - a fast per-instance memory cache, and
//        - an optional shared store (Vercel KV / Upstash) so every
//          serverless instance agrees and it survives restarts.
//   4. Report when the summary will next refresh.
//
//  >>> ADD YOUR API KEYS in .env.local — see .env.example. <<<
// ============================================================

import { computeScore } from "./scoring";
import { getMockSignals } from "./mockData";
import { buildSummary } from "./summary";
import { getSharedStore } from "./store";
import {
  currentSessionOpen,
  nextSessionOpen,
  tradingDayString,
} from "./marketClock";
import type {
  DailySummary,
  Headline,
  MarketSignals,
  MarketSnapshot,
} from "./types";

// Small amount of live movement for the dial in mock mode.
const LIVE_JITTER = 0.18;
// Keep daily summaries for a week, then let them expire.
const SUMMARY_TTL_SECONDS = 7 * 24 * 60 * 60;
// Throttle real provider calls so 30s client polling can't blow the API budget.
const LIVE_CACHE_TTL_MS = 15_000;

function useMock(): boolean {
  return (process.env.TICKR_DATA_MODE ?? "mock").toLowerCase() !== "live";
}

/**
 * Per-instance memory cache of daily summaries (fast path + fallback when no
 * shared store is configured). Persisted on globalThis to survive HMR.
 */
const globalForCache = globalThis as unknown as {
  __taurelSummaries?: Map<string, DailySummary>;
};
const localSummaries: Map<string, DailySummary> =
  globalForCache.__taurelSummaries ?? new Map();
globalForCache.__taurelSummaries = localSummaries;

export async function getSnapshot(now: Date = new Date()): Promise<MarketSnapshot> {
  const sessionOpen = currentSessionOpen(now);
  const tradingDay = tradingDayString(sessionOpen);
  const nextRefresh = nextSessionOpen(now);

  let mock = useMock();
  let note: string | undefined;

  // ---- 1. LIVE signals (throttled -> the dial breathes) ----
  let liveSignals: MarketSignals;
  if (mock) {
    liveSignals = getMockSignals(tradingDay, LIVE_JITTER);
  } else {
    try {
      liveSignals = await getLiveSignalsThrottled();
    } catch (err) {
      // Never let the site break: fall back to mock and say so.
      mock = true;
      note =
        "Live data unavailable (missing keys or provider error) — showing mock data. " +
        "Check the server logs and .env.local.";
      console.warn("[taurel] live fetch failed, falling back to mock:", err);
      liveSignals = getMockSignals(tradingDay, LIVE_JITTER);
    }
  }
  const live = computeScore(liveSignals);

  // ---- 2. DAILY summary (memory + shared store, race-safe) ----
  const summary = await getOrCreateDailySummary(tradingDay, now, mock, liveSignals);

  return {
    live: { ...live, signals: liveSignals, asOf: now.toISOString() },
    summary,
    nextRefresh: nextRefresh.toISOString(),
    mock,
    note,
  };
}

/**
 * Resolve the day's written summary, generating it at most once per trading day
 * across the whole deployment.
 *
 * Order: per-instance memory → shared store → generate (+ persist race-safely).
 * Any shared-store error degrades gracefully to memory-only.
 */
async function getOrCreateDailySummary(
  tradingDay: string,
  now: Date,
  mock: boolean,
  liveSignals: MarketSignals
): Promise<DailySummary> {
  const key = `taurel:summary:${tradingDay}`;

  // 1. fast per-instance path
  const local = localSummaries.get(tradingDay);
  if (local) return local;

  const shared = getSharedStore();

  // 2. shared store
  if (shared) {
    try {
      const existing = await shared.get(key);
      if (existing) {
        const parsed = JSON.parse(existing) as DailySummary;
        rememberLocal(tradingDay, parsed);
        return parsed;
      }
    } catch (err) {
      console.warn("[taurel] shared store read failed (using memory):", err);
    }
  }

  // 3. generate. The summary is a stable snapshot of the day's posture:
  //    - mock mode: deterministic from the trading-day seed (no jitter)
  //    - live mode: the live reading captured at first generation after the open
  const dailySignals = mock ? getMockSignals(tradingDay, 0) : liveSignals;
  const dailyScore = computeScore(dailySignals);
  const generated = buildSummary(dailyScore, dailySignals, tradingDay, now.toISOString());

  // 4. persist race-safely; if another instance won the race, adopt its value
  if (shared) {
    try {
      const wasSet = await shared.setIfAbsent(
        key,
        JSON.stringify(generated),
        SUMMARY_TTL_SECONDS
      );
      if (!wasSet) {
        const winner = await shared.get(key);
        if (winner) {
          const parsed = JSON.parse(winner) as DailySummary;
          rememberLocal(tradingDay, parsed);
          return parsed;
        }
      }
    } catch (err) {
      console.warn("[taurel] shared store write failed (using memory):", err);
    }
  }

  rememberLocal(tradingDay, generated);
  return generated;
}

function rememberLocal(tradingDay: string, summary: DailySummary) {
  localSummaries.set(tradingDay, summary);
  // Keep the in-memory map bounded.
  if (localSummaries.size > 21) {
    const oldest = [...localSummaries.keys()].sort()[0];
    localSummaries.delete(oldest);
  }
}

// ============================================================
//  LIVE PROVIDER (wire up your APIs here)
// ------------------------------------------------------------
//  Defensive by design: fetches what it can and throws if it can't
//  get the essentials, which makes getSnapshot fall back to mock.
//
//  Default wiring uses Finnhub (https://finnhub.io):
//    - ETF proxies SPY / QQQ / DIA for the index sub-score
//      (true index quotes like ^GSPC need a paid tier)
//    - VIX via "^VIX" (provider/tier dependent; degrades to neutral)
//    - general news for sentiment (or Marketaux if its key is set)
// ============================================================

const INDEX_PROXIES: { symbol: string; name: string }[] = [
  { symbol: "SPY", name: "S&P 500" },
  { symbol: "QQQ", name: "Nasdaq 100" },
  { symbol: "DIA", name: "Dow Jones" },
];

// Throttle cache so the live dial doesn't hammer the provider.
let liveCache: { at: number; signals: MarketSignals } | null = null;

async function getLiveSignalsThrottled(): Promise<MarketSignals> {
  if (liveCache && Date.now() - liveCache.at < LIVE_CACHE_TTL_MS) {
    return liveCache.signals;
  }
  const signals = await fetchLiveSignals();
  liveCache = { at: Date.now(), signals };
  return signals;
}

/** fetch JSON with a hard timeout so a hung provider can't hang the request. */
async function fetchJson(url: string): Promise<any> {
  const res = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(6000) });
  if (!res.ok) throw new Error(`${url.split("?")[0]} -> ${res.status}`);
  return res.json();
}

async function fetchLiveSignals(): Promise<MarketSignals> {
  const finnhubKey = process.env.FINNHUB_API_KEY;
  if (!finnhubKey) {
    throw new Error("FINNHUB_API_KEY is not set");
  }

  // --- Index proxies (percent change) ---
  const indices = await Promise.all(
    INDEX_PROXIES.map(async ({ symbol, name }) => {
      const q = await finnhubQuote(symbol, finnhubKey);
      return { symbol, name, changePct: q.dp ?? 0, price: q.c };
    })
  );

  // --- VIX (degrade gracefully if the tier doesn't expose it) ---
  let vix = 18;
  let vixChangePct = 0;
  try {
    const v = await finnhubQuote("^VIX", finnhubKey);
    if (v.c) {
      vix = v.c;
      vixChangePct = v.dp ?? 0;
    }
  } catch {
    /* keep neutral VIX */
  }

  // --- Futures: most free tiers don't include them; leave empty. ---
  const futures: MarketSignals["futures"] = [];

  // --- News sentiment ---
  const { sentiment, headlines } = await fetchNewsSentiment(finnhubKey);

  // --- Momentum / breadth (placeholder: derive from index moves) ---
  const idxAvg = indices.reduce((s, q) => s + q.changePct, 0) / Math.max(1, indices.length);
  const momentum = Math.max(-1, Math.min(1, idxAvg / 1.5));

  return {
    indices,
    futures,
    vix,
    vixChangePct,
    newsSentiment: sentiment,
    newsHeadlines: headlines,
    momentum,
  };
}

interface FinnhubQuote {
  c: number; // current price
  d: number; // change
  dp: number; // percent change
}

async function finnhubQuote(symbol: string, key: string): Promise<FinnhubQuote> {
  return (await fetchJson(
    `https://finnhub.io/api/v1/quote?symbol=${encodeURIComponent(symbol)}&token=${key}`
  )) as FinnhubQuote;
}

/**
 * Fetch recent market news and reduce it to an aggregate sentiment.
 * Uses Marketaux ready-made sentiment when MARKETAUX_API_KEY is set, otherwise
 * Finnhub general news + a lightweight keyword model (replace for production).
 */
async function fetchNewsSentiment(
  finnhubKey: string
): Promise<{ sentiment: number; headlines: Headline[] }> {
  const marketauxKey = process.env.MARKETAUX_API_KEY;

  if (marketauxKey) {
    try {
      const data = await fetchJson(
        `https://api.marketaux.com/v1/news/all?language=en&filter_entities=true&limit=10&api_token=${marketauxKey}`
      );
      const items: any[] = data?.data ?? [];
      if (items.length) {
        const headlines: Headline[] = items.slice(0, 6).map((it) => {
          const entitySent = it.entities?.[0]?.sentiment_score ?? it.sentiment_score ?? 0;
          return {
            title: it.title,
            sentiment: clamp(Number(entitySent) || 0, -1, 1),
            source: it.source,
            url: it.url,
          };
        });
        return { sentiment: average(headlines.map((h) => h.sentiment)), headlines };
      }
    } catch (err) {
      console.warn("[taurel] marketaux failed, falling back to finnhub news:", err);
    }
  }

  // Fallback: Finnhub general news + keyword sentiment.
  const items: any[] = await fetchJson(
    `https://finnhub.io/api/v1/news?category=general&token=${finnhubKey}`
  );
  const headlines: Headline[] = items.slice(0, 6).map((it) => ({
    title: it.headline,
    sentiment: scoreHeadline(it.headline ?? ""),
    source: it.source,
    url: it.url,
  }));
  return { sentiment: average(headlines.map((h) => h.sentiment)), headlines };
}

// A tiny lexicon-based sentiment fallback. NOT a substitute for a real model —
// it just keeps the site coherent until you wire a proper news/sentiment API.
const POS_WORDS = ["rally", "surge", "gain", "jump", "beat", "soars", "record", "optimism", "rebound", "upbeat", "strong"];
const NEG_WORDS = ["fall", "drop", "plunge", "slump", "miss", "fear", "selloff", "recession", "warning", "cut", "weak", "tumble"];

function scoreHeadline(headline: string): number {
  const h = headline.toLowerCase();
  let s = 0;
  for (const w of POS_WORDS) if (h.includes(w)) s += 1;
  for (const w of NEG_WORDS) if (h.includes(w)) s -= 1;
  return clamp(s / 3, -1, 1);
}

function average(xs: number[]): number {
  if (xs.length === 0) return 0;
  return xs.reduce((a, b) => a + b, 0) / xs.length;
}

function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}
