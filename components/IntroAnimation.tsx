"use client";

import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";

interface IntroAnimationProps {
  onComplete: () => void;
}

const WORD = "Taurel";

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
        {/* logo mark: the Taurel bull — paws, glares and snorts */}
        <motion.div
          initial={{ opacity: 0, y: 8, scale: 0.85 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
          className="mb-5"
        >
          <div className="bull-charge" style={{ filter: "drop-shadow(0 0 14px rgba(45,212,191,0.55))" }}>
            <svg viewBox="0 0 140 120" width="104" height="90" fill="none" aria-hidden="true">
              <defs>
                <filter id="bsteam" x="-50%" y="-50%" width="200%" height="200%">
                  <feGaussianBlur stdDeviation="1.6" />
                </filter>
              </defs>
              {/* ears */}
              <path d="M51 44 C42 40 35 43 36 51 C42 51 49 49 52 46 Z" fill="#5eead4" opacity="0.5" />
              <path d="M89 44 C98 40 105 43 104 51 C98 51 91 49 88 46 Z" fill="#5eead4" opacity="0.5" />
              {/* horns */}
              <path className="bull-horn" d="M54 42 C42 47 27 44 19 35 C14 30 14 23 18 16" stroke="#5eead4" strokeWidth="7.5" strokeLinecap="round" fill="none" />
              <path className="bull-horn" d="M86 42 C98 47 113 44 121 35 C126 30 126 23 122 16" stroke="#5eead4" strokeWidth="7.5" strokeLinecap="round" fill="none" style={{ animationDelay: "0.32s" }} />
              {/* head */}
              <path d="M50 46 C48 34 56 30 70 30 C84 30 92 34 90 46 C88 56 86 62 83 70 C80 84 76 96 70 98 C64 96 60 84 57 70 C54 62 52 56 50 46 Z" fill="rgba(45,212,191,0.08)" stroke="#5eead4" strokeWidth="3.5" />
              {/* fierce brows */}
              <path d="M53 53 L65 56" stroke="#5eead4" strokeWidth="2.5" strokeLinecap="round" fill="none" />
              <path d="M87 53 L75 56" stroke="#5eead4" strokeWidth="2.5" strokeLinecap="round" fill="none" />
              {/* eyes */}
              <ellipse className="bull-eye" cx="60" cy="58" rx="3" ry="3.6" fill="#fcd34d" style={{ filter: "drop-shadow(0 0 5px #fcd34d)" }} />
              <ellipse className="bull-eye" cx="80" cy="58" rx="3" ry="3.6" fill="#fcd34d" style={{ filter: "drop-shadow(0 0 5px #fcd34d)", animationDelay: "0.2s" }} />
              {/* nostrils */}
              <ellipse cx="64" cy="84" rx="2.6" ry="3.2" fill="rgba(230,237,246,0.6)" />
              <ellipse cx="76" cy="84" rx="2.6" ry="3.2" fill="rgba(230,237,246,0.6)" />
              {/* snorted steam */}
              <g filter="url(#bsteam)">
                <circle className="bull-snort" cx="62" cy="90" r="5" fill="rgba(204,251,241,0.85)" style={{ ["--sx" as string]: "-9px" }} />
                <circle className="bull-snort" cx="78" cy="90" r="5" fill="rgba(204,251,241,0.85)" style={{ ["--sx" as string]: "9px", animationDelay: "0.55s" }} />
              </g>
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
