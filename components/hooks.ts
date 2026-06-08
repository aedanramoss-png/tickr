"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Smoothly animate a numeric value toward `target` using requestAnimationFrame
 * and an ease-out curve. Whenever `target` changes, the tween restarts from the
 * currently displayed value — so the dial glides rather than jumping.
 *
 * Respects `prefers-reduced-motion` by snapping straight to the target.
 */
export function useAnimatedNumber(target: number, duration = 1100): number {
  const [value, setValue] = useState(target);
  const valueRef = useRef(target);
  const rafRef = useRef<number | null>(null);

  // Keep a ref of the latest rendered value so the tween can start from it.
  valueRef.current = value;

  useEffect(() => {
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    const from = valueRef.current;
    const delta = target - from;

    if (prefersReduced || Math.abs(delta) < 0.01) {
      setValue(target);
      return;
    }

    let start: number | null = null;
    const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);

    const step = (ts: number) => {
      if (start === null) start = ts;
      const t = Math.min(1, (ts - start) / duration);
      setValue(from + delta * easeOutCubic(t));
      if (t < 1) {
        rafRef.current = requestAnimationFrame(step);
      }
    };

    rafRef.current = requestAnimationFrame(step);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
    // Intentionally only re-run when the target (or duration) changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target, duration]);

  return value;
}

/** Tick `true` once after mount — handy for triggering enter transitions. */
export function useMounted(): boolean {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return mounted;
}
