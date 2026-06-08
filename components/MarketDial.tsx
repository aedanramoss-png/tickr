"use client";

import { useMemo } from "react";
import { useAnimatedNumber } from "./hooks";
import { colorForScore, labelForScore } from "@/lib/ui";
import type { SentimentLabel } from "@/lib/types";

// ----- gauge geometry -----
const CX = 220;
const CY = 210;
const R = 150; // radius of the coloured band
const SWEEP = 240; // total arc degrees
const START_ANGLE = 210; // math angle for score 0 (lower-left)

/** Math angle (degrees) for a 0..100 score. 0->210°, 50->90°, 100->-30°. */
function angleForScore(score: number): number {
  return START_ANGLE - (score / 100) * SWEEP;
}

/** Needle rotation (clockwise from straight-up) for a score. */
function needleRotation(score: number): number {
  return (score / 100) * SWEEP - SWEEP / 2; // -120 .. +120
}

function polar(cx: number, cy: number, r: number, angleDeg: number) {
  const a = (angleDeg * Math.PI) / 180;
  return { x: cx + r * Math.cos(a), y: cy - r * Math.sin(a) };
}

/** SVG arc path between two scores, drawn clockwise (increasing score). */
function arcBetweenScores(score0: number, score1: number, r: number): string {
  const a0 = angleForScore(score0);
  const a1 = angleForScore(score1);
  const start = polar(CX, CY, r, a0);
  const end = polar(CX, CY, r, a1);
  const largeArc = Math.abs(a0 - a1) > 180 ? 1 : 0;
  return `M ${start.x} ${start.y} A ${r} ${r} 0 ${largeArc} 1 ${end.x} ${end.y}`;
}

const ZONES: { from: number; to: number; color: string; label: SentimentLabel }[] = [
  { from: 0, to: 20, color: "#ef4444", label: "Very Bearish" },
  { from: 20, to: 40, color: "#f97316", label: "Bearish" },
  { from: 40, to: 60, color: "#eab308", label: "Neutral" },
  { from: 60, to: 80, color: "#84cc16", label: "Bullish" },
  { from: 80, to: 100, color: "#2dd4bf", label: "Very Bullish" },
];

interface MarketDialProps {
  /** Target score 0..100. */
  score: number;
  /** Label to display (falls back to one derived from the score). */
  label?: SentimentLabel;
}

export default function MarketDial({ score, label }: MarketDialProps) {
  const animated = useAnimatedNumber(score, 1200);
  const rounded = Math.round(animated);
  const color = colorForScore(animated);
  const shownLabel = label ?? labelForScore(rounded);

  // Static scaffold (ticks + zone labels) computed once.
  const ticks = useMemo(() => {
    const out: { x1: number; y1: number; x2: number; y2: number; major: boolean }[] = [];
    for (let s = 0; s <= 100; s += 5) {
      const major = s % 20 === 0;
      const a = angleForScore(s);
      const inner = polar(CX, CY, R - (major ? 20 : 12), a);
      const outer = polar(CX, CY, R - 2, a);
      out.push({ x1: inner.x, y1: inner.y, x2: outer.x, y2: outer.y, major });
    }
    return out;
  }, []);

  const zoneLabels = useMemo(
    () =>
      ZONES.map((z) => {
        const mid = (z.from + z.to) / 2;
        const p = polar(CX, CY, R + 30, angleForScore(mid));
        return { ...z, x: p.x, y: p.y };
      }),
    []
  );

  const needleRot = needleRotation(animated);

  return (
    <div className="relative w-full max-w-[560px] mx-auto select-none">
      <svg
        viewBox="0 0 440 320"
        className="w-full h-auto overflow-visible"
        role="img"
        aria-label={`Market strength ${rounded} out of 100, ${shownLabel}`}
      >
        <defs>
          <radialGradient id="hub" cx="50%" cy="40%" r="60%">
            <stop offset="0%" stopColor="#e2e8f0" />
            <stop offset="55%" stopColor="#64748b" />
            <stop offset="100%" stopColor="#1e293b" />
          </radialGradient>
          <linearGradient id="needle" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor={color} />
            <stop offset="100%" stopColor="#0f172a" />
          </linearGradient>
        </defs>

        {/* faint base track */}
        <path
          d={arcBetweenScores(0, 100, R)}
          fill="none"
          stroke="rgba(148,163,184,0.10)"
          strokeWidth={26}
          strokeLinecap="round"
        />

        {/* coloured zone band (the scale) */}
        {ZONES.map((z) => (
          <path
            key={z.label}
            d={arcBetweenScores(z.from + 0.6, z.to - 0.6, R)}
            fill="none"
            stroke={z.color}
            strokeOpacity={0.32}
            strokeWidth={26}
            strokeLinecap="butt"
          />
        ))}

        {/* glowing progress arc (the "fuel level") */}
        <path
          d={arcBetweenScores(0, Math.max(0.2, animated), R)}
          fill="none"
          stroke={color}
          strokeWidth={26}
          strokeLinecap="round"
          style={{ filter: `drop-shadow(0 0 9px ${color})` }}
        />

        {/* tick marks */}
        {ticks.map((t, i) => (
          <line
            key={i}
            x1={t.x1}
            y1={t.y1}
            x2={t.x2}
            y2={t.y2}
            stroke={t.major ? "rgba(226,232,240,0.85)" : "rgba(148,163,184,0.45)"}
            strokeWidth={t.major ? 2.4 : 1.2}
            strokeLinecap="round"
          />
        ))}

        {/* zone labels around the arc */}
        {zoneLabels.map((z) => (
          <text
            key={z.label}
            x={z.x}
            y={z.y}
            textAnchor="middle"
            dominantBaseline="middle"
            className="font-sans"
            fontSize={12.5}
            fill={z.color}
            fillOpacity={0.92}
            style={{ letterSpacing: "0.02em" }}
          >
            {z.label}
          </text>
        ))}

        {/* center readout */}
        <text
          x={CX}
          y={CY + 8}
          textAnchor="middle"
          className="font-display nums"
          fontSize={74}
          fontWeight={700}
          fill={color}
          style={{ filter: `drop-shadow(0 0 18px ${color}66)` }}
        >
          {rounded}
        </text>
        <text
          x={CX}
          y={CY + 38}
          textAnchor="middle"
          className="font-sans"
          fontSize={13}
          fill="rgba(148,163,184,0.7)"
        >
          / 100
        </text>

        {/* needle */}
        <g transform={`rotate(${needleRot} ${CX} ${CY})`}>
          <path
            d={`M ${CX} ${CY - (R - 26)} L ${CX - 6} ${CY + 6} L ${CX} ${CY + 28} L ${CX + 6} ${CY + 6} Z`}
            fill="url(#needle)"
            stroke={color}
            strokeWidth={0.75}
            style={{ filter: `drop-shadow(0 0 6px ${color}aa)` }}
          />
        </g>

        {/* hub */}
        <circle cx={CX} cy={CY} r={15} fill="url(#hub)" stroke="rgba(255,255,255,0.25)" strokeWidth={1} />
        <circle cx={CX} cy={CY} r={5} fill={color} style={{ filter: `drop-shadow(0 0 6px ${color})` }} />
      </svg>

      {/* the sentiment label, large and glowing, just under the dial */}
      <div className="-mt-2 text-center">
        <span
          className="font-display text-2xl sm:text-3xl font-semibold tracking-tight"
          style={{ color, textShadow: `0 0 26px ${color}55` }}
        >
          {shownLabel}
        </span>
      </div>
    </div>
  );
}
