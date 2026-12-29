import { sessionDurationMinutes } from "./duration";

export interface SessionForStats {
  dayKey: string;
  startTime: string;
  endTime: string;
  distanceKm: number;
  averageHeartRate: number;
}

export interface PeriodTotals {
  distanceKm: number;
  durationMinutes: number;
  sessionCount: number;
  // Time-weighted mean of the sessions' average heart rates, so a long run
  // counts more than a short one. null when no session carries a usable FC.
  averageHeartRate: number | null;
  // Overall pace in seconds per km, derived from the totals (total time over
  // total distance) rather than averaging the per-session paces, so each
  // kilometre weighs the same. null when there is no distance or no time.
  averagePaceSeconds: number | null;
}

export function aggregate(sessions: SessionForStats[]): PeriodTotals {
  let distanceKm = 0;
  let durationMinutes = 0;
  let hrWeightedSum = 0;
  let hrWeight = 0;
  for (const s of sessions) {
    const minutes = sessionDurationMinutes(s.startTime, s.endTime);
    distanceKm += s.distanceKm;
    durationMinutes += minutes;
    if (s.averageHeartRate > 0) {
      // Zero-length sessions would otherwise carry no weight at all: fall back
      // to counting them once so their FC is not silently dropped.
      const weight = minutes > 0 ? minutes : 1;
      hrWeightedSum += s.averageHeartRate * weight;
      hrWeight += weight;
    }
  }
  return {
    distanceKm,
    durationMinutes,
    sessionCount: sessions.length,
    averageHeartRate: hrWeight > 0 ? Math.round(hrWeightedSum / hrWeight) : null,
    averagePaceSeconds:
      distanceKm > 0 && durationMinutes > 0
        ? Math.round((durationMinutes * 60) / distanceKm)
        : null,
  };
}

// dayKeys is the ordered list of YYYY-MM-DD strings for a single week row.
export function aggregateForWeek(
  sessions: SessionForStats[],
  dayKeys: string[],
): PeriodTotals {
  const set = new Set(dayKeys);
  return aggregate(sessions.filter((s) => set.has(s.dayKey)));
}

// Filters sessions whose dayKey falls within the given calendar month (1-12).
export function aggregateForMonth(
  sessions: SessionForStats[],
  year: number,
  month: number,
): PeriodTotals {
  const prefix = `${year}-${String(month).padStart(2, "0")}-`;
  return aggregate(sessions.filter((s) => s.dayKey.startsWith(prefix)));
}

export interface YearBreakdown {
  // Index 0 is January, 11 is December.
  months: PeriodTotals[];
  total: PeriodTotals;
}

// Splits a year's sessions into its 12 calendar months, plus the yearly
// totals. The yearly averages are recomputed from all the sessions (not
// averaged over the months), so they weigh the same way as the monthly ones.
export function aggregateByMonth(
  sessions: SessionForStats[],
  year: number,
): YearBreakdown {
  const inYear = sessions.filter((s) => s.dayKey.startsWith(`${year}-`));
  const months = Array.from({ length: 12 }, (_, i) =>
    aggregateForMonth(inYear, year, i + 1),
  );
  return { months, total: aggregate(inYear) };
}

export interface StrengthTotals {
  sessionCount: number;
  durationMinutes: number;
}

// Strength sessions only carry a time span: count them and add up their
// durations. Deliberately separate from `aggregate`, which is running-only.
export function aggregateStrength(
  sessions: { startTime: string; endTime: string }[],
): StrengthTotals {
  return {
    sessionCount: sessions.length,
    durationMinutes: sessions.reduce(
      (sum, s) => sum + sessionDurationMinutes(s.startTime, s.endTime),
      0,
    ),
  };
}

export interface StrengthSessionForStats {
  dayKey: string;
  startTime: string;
  endTime: string;
  rpe: number | null;
  focuses: string[];
}

export interface StrengthPeriod {
  sessionCount: number;
  durationMinutes: number;
  averageDurationMinutes: number | null;
  // Mean of the RPE values that were filled in; null when none were.
  averageRpe: number | null;
  // Sessions per zone. A session working two zones counts in both.
  byFocus: Record<string, number>;
}

export interface StrengthYearBreakdown {
  // Index 0 is January, 11 is December.
  months: StrengthPeriod[];
  total: StrengthPeriod;
}

function aggregateStrengthPeriod(
  sessions: StrengthSessionForStats[],
): StrengthPeriod {
  const { sessionCount, durationMinutes } = aggregateStrength(sessions);
  const rpes = sessions
    .map((s) => s.rpe)
    .filter((v): v is number => v !== null);
  const byFocus: Record<string, number> = {};
  for (const s of sessions) {
    for (const f of s.focuses) byFocus[f] = (byFocus[f] ?? 0) + 1;
  }
  return {
    sessionCount,
    durationMinutes,
    averageDurationMinutes:
      sessionCount > 0 ? Math.round(durationMinutes / sessionCount) : null,
    averageRpe:
      rpes.length > 0
        ? Math.round((rpes.reduce((a, b) => a + b, 0) / rpes.length) * 10) / 10
        : null,
    byFocus,
  };
}

// Strength counterpart of `aggregateByMonth`.
export function aggregateStrengthByMonth(
  sessions: StrengthSessionForStats[],
  year: number,
): StrengthYearBreakdown {
  const inYear = sessions.filter((s) => s.dayKey.startsWith(`${year}-`));
  const months = Array.from({ length: 12 }, (_, i) => {
    const prefix = `${year}-${String(i + 1).padStart(2, "0")}-`;
    return aggregateStrengthPeriod(
      inYear.filter((s) => s.dayKey.startsWith(prefix)),
    );
  });
  return { months, total: aggregateStrengthPeriod(inYear) };
}
