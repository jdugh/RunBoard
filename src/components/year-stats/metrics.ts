import { formatDurationCompact, formatDurationFromMinutes } from "@/lib/duration";
import {
  formatDistanceTotal,
  formatHeartRate,
  formatPaceFromSeconds,
} from "@/lib/format";
import { secondsToPace } from "@/lib/pace";
import type { PeriodTotals, StrengthPeriod } from "@/lib/stats";

// One indicator of the yearly stats: a table column and a chart series.
export interface Metric<T> {
  key: string;
  label: string;
  // "sum" metrics add up over the year and are drawn as bars from zero;
  // "avg" metrics are drawn as a line on a zoomed axis.
  kind: "sum" | "avg";
  // Value in chart units, null when the period has nothing to show.
  value: (t: T) => number | null;
  format: (v: number) => string;
  // Compact form for the labels drawn on the chart.
  short: (v: number) => string;
  // Round tick steps in chart units, when decimal ones would read badly
  // (pace in seconds: 50 s steps would give 5:50, 6:40...).
  tickSteps?: number[];
  // Minimum padding around the data on a zoomed ("avg") axis.
  minPad?: number;
}

export const MONTH_LABELS = Array.from({ length: 12 }, (_, i) =>
  new Intl.DateTimeFormat("fr-FR", { month: "short" }).format(
    new Date(2000, i, 1),
  ),
);

export const MONTH_LONG_LABELS = Array.from({ length: 12 }, (_, i) =>
  new Intl.DateTimeFormat("fr-FR", { month: "long" }).format(
    new Date(2000, i, 1),
  ),
);

const decimal1 = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 });

// Shared by both tabs: durations charted in hours so ticks land on round
// numbers.
function durationMetric<T extends { sessionCount: number; durationMinutes: number }>(): Metric<T> {
  return {
    key: "duration",
    label: "Durée",
    kind: "sum",
    value: (t) => (t.sessionCount > 0 ? t.durationMinutes / 60 : null),
    format: (v) => formatDurationFromMinutes(v * 60),
    short: (v) => formatDurationCompact(v * 60),
  };
}

function sessionsMetric<T extends { sessionCount: number }>(): Metric<T> {
  return {
    key: "sessions",
    label: "Séances",
    kind: "sum",
    value: (t) => (t.sessionCount > 0 ? t.sessionCount : null),
    format: (v) => String(v),
    short: (v) => String(v),
  };
}

export const RUNNING_METRICS: Metric<PeriodTotals>[] = [
  {
    key: "distance",
    label: "Distance",
    kind: "sum",
    value: (t) => (t.sessionCount > 0 ? t.distanceKm : null),
    format: formatDistanceTotal,
    short: (v) => (v >= 100 ? String(Math.round(v)) : decimal1.format(v)),
  },
  durationMetric<PeriodTotals>(),
  sessionsMetric<PeriodTotals>(),
  {
    key: "pace",
    label: "Allure moy.",
    kind: "avg",
    value: (t) => t.averagePaceSeconds,
    format: formatPaceFromSeconds,
    short: (v) => secondsToPace(v),
    tickSteps: [5, 10, 15, 20, 30, 60, 120, 300],
    minPad: 15,
  },
  {
    key: "hr",
    label: "FC moy.",
    kind: "avg",
    value: (t) => t.averageHeartRate,
    format: formatHeartRate,
    short: (v) => String(Math.round(v)),
    minPad: 5,
  },
];

export const STRENGTH_METRICS: Metric<StrengthPeriod>[] = [
  sessionsMetric<StrengthPeriod>(),
  durationMetric<StrengthPeriod>(),
  {
    key: "avgDuration",
    label: "Durée moy.",
    kind: "avg",
    value: (t) => t.averageDurationMinutes,
    format: (v) => formatDurationFromMinutes(v),
    short: (v) => `${Math.round(v)} min`,
    tickSteps: [5, 10, 15, 30, 60],
    minPad: 5,
  },
  {
    key: "rpe",
    label: "Intensité moy.",
    kind: "avg",
    value: (t) => t.averageRpe,
    format: (v) => `${decimal1.format(v)}/10`,
    short: (v) => decimal1.format(v),
    tickSteps: [0.5, 1, 2],
    minPad: 0.5,
  },
];
