"use client";

import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";

interface IntroAnimationProps {
  onComplete: () => void;
}

const WORD = "Tickr";

export default function IntroAnimation({ onComplete }: IntroAnimationProps) {
  const reduce = useReducedMotion();
  const total = reduce ? 700 : 3300;
  const [progress, setProgress] = useState(0);

  // Auto-advance to the main page when the sequence finishes.
  useEffect(() => {
    const done = setTimeout(onComplete, total);
    const startedAt = Date.now();
    const tick = setInterval(() => {
      setProgress(Math.min(1, (Date.now() - startedAt) / total));
    }, 16);
    return () => {
      clearTimeout(done);
      clearInterval(tick);
    };
  }, [onComplete, total]);

  return (
    <motion.div
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-ink"
      exit={{ opacity: 0, scale: 1.06, filter: "blur(8px)" }}
      transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
    >
      {/* ambient expanding ring */}
      {!reduce && (
        <motion.div
          className="pointer-events-none absolute h-[42rem] w-[42rem] rounded-full"
          style={{
            background:
              "radial-gradient(circle, rgba(45,212,191,0.16), transparent 60%)",
          }}
          initial={{ scale: 0.6, opacity: 0 }}
          animate={{ scale: 1.15, opacity: [0, 1, 0.7] }}
          transition={{ duration: 2.4, ease: "easeOut" }}
        />
      )}

      <div className="relative flex flex-col items-center">
        {/* logo mark: a rising chart line that draws itself */}
        <motion.div
          initial={{ opacity: 0, y: 8, scale: 0.9 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
          className="mb-6"
        >
          <div className="relative grid h-20 w-20 place-items-center rounded-2xl border border-white/10 bg-white/[0.03] glow-brand">
            <svg width="46" height="46" viewBox="0 0 46 46" fill="none">
              <motion.polyline
                points="6,34 17,24 25,29 40,10"
                fill="none"
                stroke="#5eead4"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
                initial={{ pathLength: 0, opacity: 0 }}
                animate={{ pathLength: 1, opacity: 1 }}
                transition={{ duration: reduce ? 0.3 : 1.1, ease: "easeInOut", delay: 0.2 }}
                style={{ filter: "drop-shadow(0 0 6px rgba(45,212,191,0.8))" }}
              />
              <motion.circle
                cx="40"
                cy="10"
                r="3.4"
                fill="#5eead4"
                initial={{ scale: 0, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ delay: reduce ? 0.3 : 1.2, type: "spring", stiffness: 320, damping: 14 }}
                style={{ filter: "drop-shadow(0 0 8px rgba(45,212,191,1))" }}
              />
            </svg>
          </div>
        </motion.div>

        {/* wordmark, letter by letter */}
        <div className="flex items-end" aria-label={WORD}>
          {WORD.split("").map((ch, i) => (
            <motion.span
              key={i}
              className="font-display text-6xl font-bold tracking-tight sm:text-7xl"
              initial={{ opacity: 0, y: 22, filter: "blur(12px)" }}
              animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
              transition={{
                duration: 0.6,
                ease: [0.22, 1, 0.36, 1],
                delay: (reduce ? 0.1 : 0.5) + i * (reduce ? 0.03 : 0.09),
              }}
              style={
                i === 0
                  ? { color: "#5eead4", textShadow: "0 0 30px rgba(45,212,191,0.55)" }
                  : { color: "#f1f5f9" }
              }
            >
              {ch}
            </motion.span>
          ))}
        </div>

        {/* underline sweep */}
        <motion.div
          className="mt-3 h-[2px] rounded-full bg-gradient-to-r from-transparent via-brand to-transparent"
          initial={{ width: 0, opacity: 0 }}
          animate={{ width: "14rem", opacity: 1 }}
          transition={{ duration: reduce ? 0.3 : 0.9, ease: [0.22, 1, 0.36, 1], delay: reduce ? 0.2 : 0.9 }}
        />

        {/* tagline */}
        <motion.p
          className="mt-5 text-sm tracking-[0.28em] text-slate-400 uppercase"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: reduce ? 0.3 : 1.5 }}
        >
          Read the market&rsquo;s pulse
        </motion.p>
      </div>

      {/* thin progress line at the bottom */}
      <div className="absolute bottom-0 left-0 h-[2px] w-full bg-white/5">
        <div
          className="h-full bg-gradient-to-r from-brand-deep via-brand to-brand-glow"
          style={{ width: `${progress * 100}%`, boxShadow: "0 0 12px rgba(45,212,191,0.7)" }}
        />
      </div>

      {/* skip */}
      <button
        onClick={onComplete}
        className="absolute bottom-6 right-6 text-xs uppercase tracking-[0.2em] text-slate-500 transition-colors hover:text-slate-200"
      >
        Skip intro →
      </button>
    </motion.div>
  );
}
