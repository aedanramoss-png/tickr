"use client";

import { useEffect, useRef, useState } from "react";

interface CountdownTimerProps {
  /** ISO timestamp to count down to (next market open). */
  target: string;
  /** Called once when the countdown reaches zero. */
  onElapsed?: () => void;
}

function breakdown(remainingMs: number) {
  const totalSec = Math.max(0, Math.floor(remainingMs / 1000));
  return {
    totalSec,
    days: Math.floor(totalSec / 86400),
    hours: Math.floor((totalSec % 86400) / 3600),
    minutes: Math.floor((totalSec % 3600) / 60),
    seconds: totalSec % 60,
  };
}

function Segment({ value, unit }: { value: number; unit: string }) {
  return (
    <div className="flex flex-col items-center">
      <div className="glass rounded-xl px-3 py-2 min-w-[54px] text-center">
        <span className="font-display nums text-2xl font-semibold text-white">
          {String(value).padStart(2, "0")}
        </span>
      </div>
      <span className="mt-1.5 text-[10px] uppercase tracking-[0.2em] text-slate-400">
        {unit}
      </span>
    </div>
  );
}

export default function CountdownTimer({ target, onElapsed }: CountdownTimerProps) {
  const targetMs = new Date(target).getTime();
  const [now, setNow] = useState(() => Date.now());
  const firedRef = useRef(false);

  useEffect(() => {
    firedRef.current = false;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [target]);

  const remaining = targetMs - now;
  const { days, hours, minutes, seconds, totalSec } = breakdown(remaining);

  useEffect(() => {
    if (totalSec <= 0 && !firedRef.current) {
      firedRef.current = true;
      onElapsed?.();
    }
  }, [totalSec, onElapsed]);

  return (
    <div className="flex items-center justify-center gap-2.5">
      {days > 0 && (
        <>
          <Segment value={days} unit="days" />
          <span className="pb-5 text-xl text-slate-500">:</span>
        </>
      )}
      <Segment value={hours} unit="hours" />
      <span className="pb-5 text-xl text-slate-500">:</span>
      <Segment value={minutes} unit="min" />
      <span className="pb-5 text-xl text-slate-500">:</span>
      <Segment value={seconds} unit="sec" />
    </div>
  );
}
