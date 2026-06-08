// ============================================================
//  US market clock (US/Eastern)
// ------------------------------------------------------------
//  Small, dependency-free helpers for reasoning about the US
//  regular-session open (09:30 ET) across DST, used to drive the
//  once-per-trading-day summary refresh and the countdown.
//
//  NOTE: weekends are handled; market holidays are NOT (a real
//  deployment should add an exchange-holiday calendar — see the
//  README). Treating a holiday as a normal session is harmless
//  here: the summary simply regenerates from that day's data.
// ============================================================

const ET = "America/New_York";
const OPEN_MINUTES = 9 * 60 + 30; // 09:30 ET

export interface ETParts {
  year: number;
  month: number; // 1..12
  day: number; // 1..31
  hour: number;
  minute: number;
  weekday: number; // 0 = Sun .. 6 = Sat
}

const WEEKDAY_INDEX: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

/** Decompose an instant into its US/Eastern wall-clock parts. */
export function getETParts(date: Date): ETParts {
  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone: ET,
    hour12: false,
    weekday: "short",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
  const parts = fmt.formatToParts(date).reduce<Record<string, string>>((acc, p) => {
    acc[p.type] = p.value;
    return acc;
  }, {});
  return {
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    // Intl can emit "24" for midnight in hour23 mode; normalise to 0.
    hour: Number(parts.hour) % 24,
    minute: Number(parts.minute),
    weekday: WEEKDAY_INDEX[parts.weekday] ?? 1,
  };
}

/** Offset, in minutes, of US/Eastern from UTC at `date` (negative). */
function etOffsetMinutes(date: Date): number {
  const p = getETParts(date);
  const asUTC = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, 0);
  return (asUTC - date.getTime()) / 60000;
}

/** Build the UTC instant for a given US/Eastern wall-clock time. */
export function makeETInstant(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number
): Date {
  const wallAsUTC = Date.UTC(year, month - 1, day, hour, minute, 0);
  // The offset depends on the instant; one refinement pass is plenty
  // (only matters within the brief DST-transition window).
  let off = etOffsetMinutes(new Date(wallAsUTC));
  let t = wallAsUTC - off * 60000;
  off = etOffsetMinutes(new Date(t));
  t = wallAsUTC - off * 60000;
  return new Date(t);
}

const DAY_MS = 86400000;

/** The 09:30 ET open instant for whatever ET calendar day `instant` falls on. */
function openForDayOf(instant: Date): Date {
  const p = getETParts(instant);
  return makeETInstant(p.year, p.month, p.day, 9, 30);
}

function isWeekday(weekday: number): boolean {
  return weekday >= 1 && weekday <= 5;
}

/** `YYYY-MM-DD` trading-day string (US/Eastern) for an instant. */
export function tradingDayString(instant: Date): string {
  const p = getETParts(instant);
  const mm = String(p.month).padStart(2, "0");
  const dd = String(p.day).padStart(2, "0");
  return `${p.year}-${mm}-${dd}`;
}

/**
 * The open instant of the most recent session whose 09:30 ET has already
 * passed (skipping weekends). This is the session the current summary belongs
 * to.
 */
export function currentSessionOpen(now: Date = new Date()): Date {
  for (let i = 0; i < 10; i++) {
    const probe = new Date(now.getTime() - i * DAY_MS);
    const open = openForDayOf(probe);
    const wd = getETParts(open).weekday;
    if (isWeekday(wd) && open.getTime() <= now.getTime()) {
      return open;
    }
  }
  // Fallback (should never hit): today's open.
  return openForDayOf(now);
}

/**
 * The next 09:30 ET open strictly after `now` (skipping weekends). This is
 * when the summary will next refresh, and what the countdown targets.
 */
export function nextSessionOpen(now: Date = new Date()): Date {
  for (let i = 0; i < 10; i++) {
    const probe = new Date(now.getTime() + i * DAY_MS);
    const open = openForDayOf(probe);
    const wd = getETParts(open).weekday;
    if (isWeekday(wd) && open.getTime() > now.getTime()) {
      return open;
    }
  }
  // Fallback (should never hit): tomorrow's open.
  return openForDayOf(new Date(now.getTime() + DAY_MS));
}

/** True if the US regular session is currently open (Mon–Fri, 09:30–16:00 ET). */
export function isMarketOpen(now: Date = new Date()): boolean {
  const p = getETParts(now);
  if (!isWeekday(p.weekday)) return false;
  const minutes = p.hour * 60 + p.minute;
  return minutes >= OPEN_MINUTES && minutes < 16 * 60;
}
