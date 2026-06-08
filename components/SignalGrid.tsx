"use client";

import { motion } from "framer-motion";
import { WEIGHTS } from "@/lib/scoring";
import { colorForScore, formatPct } from "@/lib/ui";
import type { MarketSignals, ScoreBreakdown } from "@/lib/types";

interface SignalGridProps {
  signals: MarketSignals;
  breakdown: ScoreBreakdown;
}

const UP = "#34d399";
const DOWN = "#fb7185";

function changeColor(n: number) {
  if (n > 0.02) return UP;
  if (n < -0.02) return DOWN;
  return "#94a3b8";
}

function StatTile({
  label,
  value,
  sub,
  color,
}: {
  label: string;
  value: string;
  sub?: string;
  color?: string;
}) {
  return (
    <div className="glass glass-hover rounded-2xl p-4">
      <p className="text-[11px] uppercase tracking-[0.16em] text-slate-400">{label}</p>
      <p className="mt-1.5 font-display nums text-xl font-semibold" style={{ color: color ?? "#fff" }}>
        {value}
      </p>
      {sub && <p className="mt-0.5 nums text-xs text-slate-400">{sub}</p>}
    </div>
  );
}

function BreakdownBar({
  label,
  weightPct,
  subScore,
}: {
  label: string;
  weightPct: number;
  subScore: number;
}) {
  const color = colorForScore(subScore);
  return (
    <div>
      <div className="flex items-center justify-between text-xs">
        <span className="text-slate-300">
          {label}
          <span className="ml-1.5 text-slate-500">· {weightPct}% weight</span>
        </span>
        <span className="nums font-medium" style={{ color }}>
          {Math.round(subScore)}
        </span>
      </div>
      <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-white/5">
        <motion.div
          className="h-full rounded-full"
          style={{ background: color, boxShadow: `0 0 12px ${color}88` }}
          initial={{ width: 0 }}
          animate={{ width: `${subScore}%` }}
          transition={{ duration: 1, ease: [0.22, 1, 0.36, 1] }}
        />
      </div>
    </div>
  );
}

export default function SignalGrid({ signals, breakdown }: SignalGridProps) {
  const newsColor = changeColor(signals.newsSentiment);
  const momoColor = changeColor(signals.momentum);

  return (
    <motion.section
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1], delay: 0.25 }}
      className="glass rounded-3xl p-6 sm:p-8"
    >
      <div className="flex items-center gap-2">
        <span className="relative flex h-2 w-2">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-brand opacity-70" />
          <span className="relative inline-flex h-2 w-2 rounded-full bg-brand" />
        </span>
        <h3 className="font-display text-sm font-semibold uppercase tracking-[0.18em] text-slate-300">
          Live signals
        </h3>
      </div>

      {/* the raw inputs */}
      <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {signals.indices.map((q) => (
          <StatTile
            key={q.symbol}
            label={q.name}
            value={formatPct(q.changePct)}
            color={changeColor(q.changePct)}
          />
        ))}
        <StatTile
          label="VIX"
          value={signals.vix.toFixed(1)}
          sub={formatPct(signals.vixChangePct)}
          color={changeColor(-signals.vixChangePct)}
        />
        <StatTile
          label="News tone"
          value={signals.newsSentiment >= 0 ? `+${signals.newsSentiment.toFixed(2)}` : signals.newsSentiment.toFixed(2)}
          sub="−1 … +1"
          color={newsColor}
        />
        <StatTile
          label="Momentum"
          value={signals.momentum >= 0 ? `+${signals.momentum.toFixed(2)}` : signals.momentum.toFixed(2)}
          sub="−1 … +1"
          color={momoColor}
        />
      </div>

      {/* how those inputs combine */}
      <div className="mt-7">
        <p className="mb-3 text-[11px] uppercase tracking-[0.18em] text-slate-400">
          How the score breaks down
        </p>
        <div className="grid grid-cols-1 gap-x-8 gap-y-4 sm:grid-cols-2">
          <BreakdownBar
            label="Index / futures"
            weightPct={Math.round(WEIGHTS.index * 100)}
            subScore={breakdown.index}
          />
          <BreakdownBar
            label="Volatility (VIX)"
            weightPct={Math.round(WEIGHTS.volatility * 100)}
            subScore={breakdown.volatility}
          />
          <BreakdownBar
            label="News sentiment"
            weightPct={Math.round(WEIGHTS.news * 100)}
            subScore={breakdown.news}
          />
          <BreakdownBar
            label="Momentum / breadth"
            weightPct={Math.round(WEIGHTS.momentum * 100)}
            subScore={breakdown.momentum}
          />
        </div>
      </div>
    </motion.section>
  );
}
