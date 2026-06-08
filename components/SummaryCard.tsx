"use client";

import { motion } from "framer-motion";
import CountdownTimer from "./CountdownTimer";
import { LABEL_META, formatDateTime } from "@/lib/ui";
import type { DailySummary } from "@/lib/types";

interface SummaryCardProps {
  summary: DailySummary;
  nextRefresh: string;
  onRefresh?: () => void;
}

export default function SummaryCard({ summary, nextRefresh, onRefresh }: SummaryCardProps) {
  const meta = LABEL_META[summary.label];

  return (
    <motion.section
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1], delay: 0.15 }}
      className="glass glass-hover rounded-3xl p-6 sm:p-8"
    >
      {/* header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span
            className="label-chip"
            style={{ borderColor: `${meta.color}66`, background: meta.soft, color: meta.color }}
          >
            <span
              className="h-2 w-2 rounded-full"
              style={{ background: meta.color, boxShadow: `0 0 10px ${meta.color}` }}
            />
            {summary.label}
          </span>
          <h2 className="font-display text-lg sm:text-xl font-semibold text-white">
            Daily Market Outlook
          </h2>
        </div>
        <span className="font-display nums text-sm text-slate-400">
          Score{" "}
          <span className="text-white font-semibold" style={{ color: meta.color }}>
            {summary.score}
          </span>
          /100
        </span>
      </div>

      {/* the written read */}
      <div className="mt-5">
        <p className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-white">
          {summary.headline}.
        </p>
        <p className="mt-3 text-[15px] leading-relaxed text-slate-300">{summary.text}</p>
      </div>

      <div className="my-6 h-px w-full bg-gradient-to-r from-transparent via-white/10 to-transparent" />

      {/* refresh metadata + countdown */}
      <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 text-sm text-slate-300">
            <ClockIcon />
            <span>
              Last updated{" "}
              <span className="text-white">{formatDateTime(summary.generatedAt)}</span>
            </span>
          </div>
          <p className="max-w-md text-xs leading-relaxed text-slate-500">
            The written outlook refreshes <span className="text-slate-300">once per trading day</span>,
            shortly after the U.S. market opens (9:30 AM ET). The dial above updates continuously.
          </p>
        </div>

        <div className="lg:text-right">
          <p className="mb-2 text-[11px] uppercase tracking-[0.22em] text-slate-400">
            Next outlook refresh
          </p>
          <CountdownTimer target={nextRefresh} onElapsed={onRefresh} />
        </div>
      </div>
    </motion.section>
  );
}

function ClockIcon() {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="text-brand"
      aria-hidden
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </svg>
  );
}
