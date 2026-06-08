# Tickr — Market Strength, at a glance

A premium financial‑market sentiment dashboard. Tickr opens with a sleek
animated intro, then presents a large **speedometer‑style market‑strength dial**
that blends index performance, volatility, and news sentiment into a single
score (0 = extremely bearish, 100 = extremely bullish). Under the dial sits a
**written daily outlook** that refreshes once per trading day after the U.S.
market opens, with a live countdown to the next refresh.

It runs fully in **mock mode with no API keys**, and switches to live data when
you add keys.

---

## ✨ Features

- **Animated intro** for the Tickr brand (skippable, respects reduced‑motion).
- **Market‑strength dial** — a glowing speedometer that animates smoothly as the
  score changes, labelled Very Bearish → Very Bullish.
- **Live signals + score breakdown** — see the exact inputs (S&P/Nasdaq/Dow,
  VIX, news tone, momentum) and how each weighted factor contributes.
- **Daily written outlook** — generated from the data, refreshing **once per
  trading day** after the 9:30 AM ET open, with last‑updated time + countdown.
- **Premium dark UI** — glassmorphism, soft glows, tabular numerals, fully
  responsive.
- **Mock mode by default** — realistic, deterministic‑per‑day data so the site
  works instantly. Falls back to mock automatically if a live fetch fails.

---

## 🚀 Run it locally

Requirements: **Node 18.17+** (Node 20+ recommended).

```bash
# 1. install
npm install

# 2. start the dev server
npm run dev

# 3. open
#    http://localhost:3000
```

That's it — no keys needed. For a production build:

```bash
npm run build && npm start
```

---

## 🔌 Going live (adding real market data)

Tickr ships in **mock mode**. To use real data:

```bash
cp .env.example .env.local
```

Then edit `.env.local`:

```ini
TICKR_DATA_MODE=live
FINNHUB_API_KEY=your_key_here      # quotes (indices via SPY/QQQ/DIA, VIX)
MARKETAUX_API_KEY=your_key_here    # optional: ready-made news sentiment
# NEWSAPI_API_KEY=...              # optional alternative news source
```

**Where to get keys (all have free tiers):**

| Data | Provider | URL |
| --- | --- | --- |
| Index/ETF quotes, VIX, news | **Finnhub** (default) | https://finnhub.io/register |
| News + sentiment scores | **Marketaux** | https://www.marketaux.com |
| Headlines | **NewsAPI** | https://newsapi.org |
| Alt. quotes | Alpha Vantage / Twelve Data | links in `.env.example` |

All live‑data wiring lives in **`lib/marketData.ts`** (`fetchLiveSignals`) and is
clearly marked. If a fetch fails or a key is missing, Tickr logs a warning and
**falls back to mock mode** so the site never breaks.

> **Notes on real data:** free tiers usually expose **ETF proxies** (SPY/QQQ/DIA)
> rather than the raw indices, and may not include **futures** or **^VIX** — the
> code degrades gracefully in those cases. For true index/futures quotes and a
> production news‑sentiment model, use a paid provider and extend
> `fetchLiveSignals`. Market **holidays** are not modelled in the trading‑day
> clock (`lib/marketClock.ts`) — add an exchange‑holiday calendar for production.

**Test live mode locally** (it falls back to mock if the key is bad, so this is safe):

```bash
# real key → real data; bad/empty key → mock fallback with an on-screen note
TICKR_DATA_MODE=live FINNHUB_API_KEY=your_key npm run dev
```

Live provider calls are **throttled to once every ~15s** server‑side, so 30s
client polling (and multiple visitors) won't blow through free‑tier rate limits.

---

## 🌐 Deploy to production (updates every trading day, hands‑off)

For the summary to refresh **every day on its own**, the site needs to be
always‑on (not your laptop). Deploying to **Vercel** gives you that plus two
extras that are already wired up:

### 1. Push & import
Push the repo to GitHub and import it at [vercel.com/new](https://vercel.com/new).
It auto‑detects Next.js — no build config needed.

### 2. Add environment variables (Project → Settings → Environment Variables)
```ini
TICKR_DATA_MODE=live
FINNHUB_API_KEY=...
MARKETAUX_API_KEY=...        # optional
CRON_SECRET=...              # openssl rand -hex 32  (secures the cron route)
```

### 3. Add a shared store (so the daily summary is consistent & durable)
In the Vercel dashboard: **Storage → Create → KV** (or add an
[Upstash Redis](https://upstash.com) integration). Vercel injects
`KV_REST_API_URL` + `KV_REST_API_TOKEN` automatically — `lib/store.ts` picks
them up with **zero code changes**.

- **With a store:** all serverless instances share one daily summary, and it
  survives restarts/redeploys (writes are race‑safe via `SET NX`).
- **Without a store:** Tickr falls back to per‑instance memory — fine for a
  single always‑on server, but instances could drift on serverless.

### 4. The daily cron is already configured
[`vercel.json`](vercel.json) registers a scheduled hit to `/api/cron/refresh`
that **generates the day's summary right after the open — even with zero
visitors**. Generation is idempotent (it no‑ops if today's summary exists), and
the route is protected by `CRON_SECRET`.

> **Why two cron entries?** Vercel cron runs in **UTC** with no timezone
> support, and 9:30 AM ET is `13:30 UTC` (EDT, summer) or `14:30 UTC` (EST,
> winter). The two entries (`13:35` and `14:35` UTC, Mon–Fri) cover both DST
> regimes; the off‑season one harmlessly no‑ops. On Vercel **Hobby** (limited
> cron jobs), keep just the `35 14` entry — it always fires after the open
> year‑round (≈1h late in summer); regular visitors trigger it earlier anyway.

You can trigger it manually to test:

```bash
curl -H "Authorization: Bearer $CRON_SECRET" https://your-app.vercel.app/api/cron/refresh
```

---

## 🧠 The scoring model (`lib/scoring.ts`)

A single `marketStrengthScore` from **0–100** is computed as a weighted blend of
four normalised sub‑scores:

| Factor | Weight | How it's scored |
| --- | --- | --- |
| **Index / futures** | **40%** | avg session % change, ±2.5% → 0…100 |
| **Volatility (VIX)** | **25%** | VIX 12→100, 35→0; tilted by VIX direction |
| **News sentiment** | **25%** | aggregate −1…+1 mapped to 0…100 |
| **Momentum / breadth** | **10%** | confirmation signal −1…+1 → 0…100 |

The score maps to the dial position and a five‑band label:

```
0–20 Very Bearish · 20–40 Bearish · 40–60 Neutral · 60–80 Bullish · 80–100 Very Bullish
```

Nothing is hardcoded — every reading (and the written summary) is derived from
the signals. Tune the `WEIGHTS` constant to change the model's character.

### Why the summary only changes once a day

The dial polls every 30s for live‑ish movement, but the **written outlook** is
cached server‑side keyed by the **US/Eastern trading day** (`lib/marketData.ts`
+ `lib/marketClock.ts`). It only regenerates after the next 9:30 AM ET open,
which is exactly what the on‑screen countdown targets. Generation happens at
most once per trading day across the whole deployment, via three layers:

1. **Per‑instance memory** — instant fast path / fallback.
2. **Shared store** (optional, `lib/store.ts`) — one consistent summary across
   serverless instances, durable across restarts, race‑safe.
3. **Cron backstop** (`vercel.json` → `/api/cron/refresh`) — guarantees the new
   summary exists shortly after the open even if nobody has visited yet.

---

## 📁 Project structure

```
tickr/
├── app/
│   ├── api/market/route.ts        # GET /api/market → full snapshot (JSON)
│   ├── api/cron/refresh/route.ts  # scheduled daily-summary backstop (cron)
│   ├── globals.css                # theme: dark bg, glass, glows
│   ├── layout.tsx                 # fonts + metadata
│   └── page.tsx                   # intro → dashboard orchestration
├── components/
│   ├── IntroAnimation.tsx    # the Tickr brand reveal
│   ├── MarketDial.tsx        # the speedometer gauge (SVG)
│   ├── SummaryCard.tsx       # daily outlook + last-updated + countdown
│   ├── CountdownTimer.tsx    # counts down to next market open
│   ├── SignalGrid.tsx        # live inputs + weighted breakdown bars
│   ├── Dashboard.tsx         # data fetching/polling + layout
│   └── hooks.ts              # useAnimatedNumber (smooth dial motion)
├── lib/
│   ├── types.ts              # shared data shapes
│   ├── scoring.ts            # ⭐ the 0–100 scoring model
│   ├── mockData.ts           # realistic, deterministic-per-day mock provider
│   ├── marketData.ts         # ⭐ orchestrator: mock/live + daily summary cache
│   ├── marketClock.ts        # US/Eastern open + next-refresh logic
│   ├── summary.ts            # turns signals into the written outlook
│   ├── store.ts              # optional shared KV (Vercel KV / Upstash)
│   └── ui.ts                 # sentiment colours + formatting
├── vercel.json               # cron schedule for the daily refresh
└── .env.example              # ← copy to .env.local and add keys to go live
```

---

## 🛠 Reusable building blocks

Each piece is a self‑contained component/module you can drop elsewhere:
`IntroAnimation`, `MarketDial`, `SummaryCard`, `CountdownTimer`, `SignalGrid`,
plus the data layer (`marketData` + `scoring` + `mockData`).

---

## ⚖️ Disclaimer

For informational and educational purposes only. **Not investment advice.**
