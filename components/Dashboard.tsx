"use client";

import { useCallback, useEffect, useState } from "react";
import { motion } from "framer-motion";
import MarketDial from "./MarketDial";
import SummaryCard from "./SummaryCard";
import SignalGrid from "./SignalGrid";
import type { MarketSnapshot } from "@/lib/types";

// How often the live dial polls for fresh data (the written summary still only
// changes once per trading day — that cadence is enforced server-side).
const POLL_MS = 30_000;

export default function Dashboard() {
  const [data, setData] = useState<MarketSnapshot | null>(null);
  const [error, setError] = useState<string | null>(null);

  const fetchData = useCallback(async (signal?: AbortSignal) => {
    try {
      const res = await fetch("/api/market", { signal, cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = (await res.json()) as MarketSnapshot;
      setData(json);
      setError(null);
    } catch (e) {
      if ((e as { name?: string }).name !== "AbortError") {
        setError("Couldn't reach the market data feed. Retrying…");
      }
    }
  }, []);

  useEffect(() => {
    const ac = new AbortController();
    fetchData(ac.signal);
    const id = setInterval(() => fetchData(), POLL_MS);
    return () => {
      ac.abort();
      clearInterval(id);
    };
  }, [fetchData]);

  return (
    <div className="relative mx-auto flex min-h-screen max-w-5xl flex-col px-5 pb-16 sm:px-8">
      <BrandHeader mock={data?.mock} />

      <main className="flex flex-1 flex-col gap-8">
        {/* HERO — the dial */}
        <motion.section
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
          className="relative flex flex-col items-center pt-6 sm:pt-10"
        >
          {/* glow puddle behind the dial */}
          <div className="pointer-events-none absolute top-10 h-72 w-72 rounded-full bg-brand/10 blur-3xl" />

          <p className="mb-2 text-center text-xs uppercase tracking-[0.3em] text-slate-400">
            Overall market strength
          </p>

          {data ? (
            <MarketDial score={data.live.score} label={data.live.label} />
          ) : (
            <DialSkeleton error={error} />
          )}
        </motion.section>

        {/* SUMMARY + SIGNALS */}
        {data && (
          <>
            <SummaryCard
              summary={data.summary}
              nextRefresh={data.nextRefresh}
              onRefresh={() => fetchData()}
            />
            <SignalGrid signals={data.live.signals} breakdown={data.live.breakdown} />

            {data.note && (
              <p className="rounded-2xl border border-amber-400/20 bg-amber-400/5 px-4 py-3 text-center text-xs text-amber-200/80">
                {data.note}
              </p>
            )}
          </>
        )}
      </main>

      <Footer mock={data?.mock} />
    </div>
  );
}

function BrandHeader({ mock }: { mock?: boolean }) {
  return (
    <header className="flex items-center justify-between py-6">
      <div className="flex items-center gap-2.5">
        <div className="grid h-9 w-9 place-items-center rounded-xl border border-white/10 bg-white/[0.03] glow-brand">
          <svg width="22" height="22" viewBox="0 0 46 46" fill="none" aria-hidden>
            <polyline
              points="6,34 17,24 25,29 40,10"
              fill="none"
              stroke="#5eead4"
              strokeWidth="3.4"
              strokeLinecap="round"
              strokeLinejoin="round"
              style={{ filter: "drop-shadow(0 0 4px rgba(45,212,191,0.7))" }}
            />
            <circle cx="40" cy="10" r="3.2" fill="#5eead4" />
          </svg>
        </div>
        <span className="font-display text-xl font-bold tracking-tight">
          <span className="text-brand">T</span>
          <span className="text-white">ickr</span>
        </span>
      </div>

      <span
        className={`label-chip ${
          mock ? "text-amber-300" : "text-brand"
        }`}
        style={{ borderColor: mock ? "rgba(251,191,36,0.35)" : "rgba(45,212,191,0.35)" }}
        title={mock ? "Running on generated demo data" : "Connected to a live data provider"}
      >
        <span
          className={`h-2 w-2 rounded-full ${mock ? "bg-amber-400" : "bg-brand"} animate-pulse-slow`}
          style={{ boxShadow: mock ? "0 0 8px #fbbf24" : "0 0 8px #2dd4bf" }}
        />
        {mock ? "Demo data" : "Live data"}
      </span>
    </header>
  );
}

function DialSkeleton({ error }: { error: string | null }) {
  return (
    <div className="flex h-[320px] w-full max-w-[560px] flex-col items-center justify-center">
      <div className="h-44 w-44 animate-pulse rounded-full border-2 border-dashed border-white/10" />
      <p className="mt-6 text-sm text-slate-400">
        {error ?? "Reading the market…"}
      </p>
    </div>
  );
}

function Footer({ mock }: { mock?: boolean }) {
  return (
    <footer className="mt-12 border-t border-white/5 pt-6 text-center">
      <p className="text-xs leading-relaxed text-slate-500">
        Tickr blends index performance, volatility, and news sentiment into a single
        market-strength score.{" "}
        {mock && (
          <span className="text-slate-400">
            Currently showing generated demo data — add API keys to go live.
          </span>
        )}
      </p>
      <p className="mt-2 text-[11px] text-slate-600">
        For informational purposes only. Not investment advice.
      </p>
    </footer>
  );
}
