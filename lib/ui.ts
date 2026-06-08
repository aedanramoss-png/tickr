// ============================================================
//  Shared UI helpers — sentiment colours & formatting
//  (pure functions, safe on both server and client)
// ============================================================

import type { SentimentLabel } from "./types";

export interface LabelMeta {
  label: SentimentLabel;
  color: string; // primary accent
  soft: string; // translucent fill
}

export const LABEL_META: Record<SentimentLabel, LabelMeta> = {
  "Very Bearish": { label: "Very Bearish", color: "#ef4444", soft: "rgba(239,68,68,0.16)" },
  Bearish: { label: "Bearish", color: "#f97316", soft: "rgba(249,115,22,0.16)" },
  Neutral: { label: "Neutral", color: "#eab308", soft: "rgba(234,179,8,0.16)" },
  Bullish: { label: "Bullish", color: "#84cc16", soft: "rgba(132,204,22,0.16)" },
  "Very Bullish": { label: "Very Bullish", color: "#2dd4bf", soft: "rgba(45,212,191,0.18)" },
};

// Colour stops across the 0..100 dial, used to interpolate the needle/figure
// colour smoothly (red -> orange -> yellow -> lime -> teal).
const STOPS: { at: number; rgb: [number, number, number] }[] = [
  { at: 0, rgb: [239, 68, 68] },
  { at: 25, rgb: [249, 115, 22] },
  { at: 50, rgb: [234, 179, 8] },
  { at: 75, rgb: [132, 204, 22] },
  { at: 100, rgb: [45, 212, 191] },
];

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/** Smoothly interpolated colour for a 0..100 score. */
export function colorForScore(score: number): string {
  const s = Math.min(100, Math.max(0, score));
  for (let i = 0; i < STOPS.length - 1; i++) {
    const lo = STOPS[i];
    const hi = STOPS[i + 1];
    if (s >= lo.at && s <= hi.at) {
      const t = (s - lo.at) / (hi.at - lo.at);
      const r = Math.round(lerp(lo.rgb[0], hi.rgb[0], t));
      const g = Math.round(lerp(lo.rgb[1], hi.rgb[1], t));
      const b = Math.round(lerp(lo.rgb[2], hi.rgb[2], t));
      return `rgb(${r}, ${g}, ${b})`;
    }
  }
  return "rgb(234, 179, 8)";
}

export function labelForScore(score: number): SentimentLabel {
  if (score < 20) return "Very Bearish";
  if (score < 40) return "Bearish";
  if (score < 60) return "Neutral";
  if (score < 80) return "Bullish";
  return "Very Bullish";
}

/** Format a percent change with sign, e.g. +1.24% / -0.80%. */
export function formatPct(n: number): string {
  const sign = n > 0 ? "+" : "";
  return `${sign}${n.toFixed(2)}%`;
}

/** Format an ISO time into a friendly local string, e.g. "Jun 7, 9:34 AM". */
export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}
