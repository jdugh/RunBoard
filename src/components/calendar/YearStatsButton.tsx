"use client";

import { useEffect, useState } from "react";
import { BarChart3, ChevronLeft, ChevronRight, Loader2 } from "lucide-react";

import { getYearStats } from "@/app/stats-actions";
import { todayMonthKey } from "@/lib/date";
import { formatDurationCompact, formatDurationFromMinutes } from "@/lib/duration";
import {
  formatDistanceTotal,
  formatHeartRate,
  formatPaceFromSeconds,
} from "@/lib/format";
import { secondsToPace } from "@/lib/pace";
import type { PeriodTotals, YearBreakdown } from "@/lib/stats";
import { cn } from "@/lib/utils";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

type MetricKey = "distance" | "duration" | "sessions" | "pace" | "hr";

interface Metric {
  key: MetricKey;
  label: string;
  // "sum" metrics add up over the year and are drawn as bars from zero;
  // "avg" metrics are drawn as a line on a zoomed axis.
  kind: "sum" | "avg";
  // Value in chart units, null when the period has nothing to show.
  value: (t: PeriodTotals) => number | null;
  format: (v: number) => string;
  // Compact form for the labels drawn on the chart.
  short: (v: number) => string;
  // Pace: a smaller number is faster, so the axis is flipped to keep
  // "higher on the chart = better".
  invert?: boolean;
  // Minimum padding around the data on a zoomed ("avg") axis.
  minPad?: number;
}

const decimal1 = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 });

const METRICS: Metric[] = [
  {
    key: "distance",
    label: "Distance",
    kind: "sum",
    value: (t) => (t.sessionCount > 0 ? t.distanceKm : null),
    format: formatDistanceTotal,
    short: (v) => (v >= 100 ? String(Math.round(v)) : decimal1.format(v)),
  },
  {
    key: "duration",
    label: "Durée",
    kind: "sum",
    // Charted in hours so the axis ticks land on round numbers.
    value: (t) => (t.sessionCount > 0 ? t.durationMinutes / 60 : null),
    format: (v) => formatDurationFromMinutes(v * 60),
    short: (v) => formatDurationCompact(v * 60),
  },
  {
    key: "sessions",
    label: "Séances",
    kind: "sum",
    value: (t) => (t.sessionCount > 0 ? t.sessionCount : null),
    format: (v) => String(v),
    short: (v) => String(v),
  },
  {
    key: "pace",
    label: "Allure moy.",
    kind: "avg",
    value: (t) => t.averagePaceSeconds,
    format: formatPaceFromSeconds,
    short: (v) => secondsToPace(v),
    invert: true,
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

const MONTH_LABELS = Array.from({ length: 12 }, (_, i) =>
  new Intl.DateTimeFormat("fr-FR", { month: "short" }).format(
    new Date(2000, i, 1),
  ),
);

const ACCENT = "#059669";
const GRID = "#e1e0d9";
const AXIS = "#c3c2b7";
const MUTED_INK = "#898781";

interface YearStatsButtonProps {
  // Year of the month currently displayed, used as the default.
  year: number;
}

export function YearStatsButton({ year: initialYear }: YearStatsButtonProps) {
  const [open, setOpen] = useState(false);
  const [year, setYear] = useState(initialYear);
  const [cache, setCache] = useState<Record<number, YearBreakdown>>({});
  const [error, setError] = useState<string | null>(null);
  const [metricKey, setMetricKey] = useState<MetricKey>("distance");

  const stats = cache[year];

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (cache[year]) return;
    let cancelled = false;
    getYearStats(year).then((result) => {
      if (cancelled) return;
      if (result.ok) {
        setCache((prev) => ({ ...prev, [result.year]: result.stats }));
      } else {
        setError(result.error);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [open, year, cache]);

  const { year: currentYear, month: currentMonth } = (() => {
    const [y, m] = todayMonthKey().split("-").map(Number);
    return { year: y, month: m };
  })();
  const highlightMonth = year === currentYear ? currentMonth - 1 : -1;
  const metric = METRICS.find((m) => m.key === metricKey) ?? METRICS[0];

  return (
    <>
      <Button
        variant="outline"
        size="sm"
        onClick={() => {
          // Data may have changed since the last opening (new or edited
          // sessions): always reload when the modal opens.
          setCache({});
          setYear(initialYear);
          setOpen(true);
        }}
        title="Voir les statistiques mois par mois de l'année"
        className="bg-emerald-50 text-emerald-900 border-emerald-200 hover:bg-emerald-100 hover:text-emerald-900"
      >
        <BarChart3 className="h-4 w-4" />
        Stats annuelles
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-6xl">
          <DialogHeader>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="icon"
                className="h-8 w-8"
                aria-label="Année précédente"
                onClick={() => setYear((y) => y - 1)}
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <DialogTitle className="tabular-nums">
                Statistiques {year}
              </DialogTitle>
              <Button
                variant="outline"
                size="icon"
                className="h-8 w-8"
                aria-label="Année suivante"
                onClick={() => setYear((y) => y + 1)}
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
            <DialogDescription>
              Totaux et moyennes de chaque mois, et cumul sur l&apos;année.
            </DialogDescription>
          </DialogHeader>

          {error ? (
            <p className="text-sm text-destructive" role="alert">
              {error}
            </p>
          ) : !stats ? (
            <div className="flex h-40 items-center justify-center text-muted-foreground">
              <Loader2 className="h-5 w-5 animate-spin" />
            </div>
          ) : stats.total.sessionCount === 0 ? (
            <p className="py-10 text-center text-sm italic text-muted-foreground">
              Aucune séance en {year}.
            </p>
          ) : (
            <div className="flex min-w-0 flex-col gap-6">
              <StatsTable
                stats={stats}
                highlightMonth={highlightMonth}
                selected={metricKey}
                onSelect={setMetricKey}
              />

              <section className="flex flex-col gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="mr-2 text-sm font-medium">Évolution</h3>
                  {METRICS.map((m) => (
                    <Button
                      key={m.key}
                      type="button"
                      size="sm"
                      variant={m.key === metricKey ? "default" : "outline"}
                      aria-pressed={m.key === metricKey}
                      className="h-7 px-2.5 text-xs"
                      onClick={() => setMetricKey(m.key)}
                    >
                      {m.label}
                    </Button>
                  ))}
                </div>
                <YearChart stats={stats} metric={metric} />
                {metric.invert && (
                  <p className="text-xs text-muted-foreground">
                    Axe inversé : plus le point est haut, plus l&apos;allure est
                    rapide.
                  </p>
                )}
              </section>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

function StatsTable({
  stats,
  highlightMonth,
  selected,
  onSelect,
}: {
  stats: YearBreakdown;
  highlightMonth: number;
  selected: MetricKey;
  onSelect: (key: MetricKey) => void;
}) {
  return (
    <div className="overflow-x-auto rounded-md border">
      <table className="w-full border-collapse text-sm tabular-nums">
        <thead>
          <tr className="border-b bg-muted/50">
            <th className="sticky left-0 z-10 bg-muted px-3 py-2 text-left font-medium">
              <span className="sr-only">Indicateur</span>
            </th>
            {MONTH_LABELS.map((label, i) => (
              <th
                key={label}
                scope="col"
                className={cn(
                  "whitespace-nowrap px-2 py-2 text-right font-medium capitalize",
                  i === highlightMonth && "text-emerald-700",
                )}
              >
                {label}
              </th>
            ))}
            <th
              scope="col"
              className="whitespace-nowrap border-l bg-emerald-50 px-3 py-2 text-right font-semibold text-emerald-900"
            >
              Année
            </th>
          </tr>
        </thead>
        <tbody>
          {METRICS.map((m) => {
            const total = m.value(stats.total);
            const isSelected = m.key === selected;
            return (
              <tr
                key={m.key}
                onClick={() => onSelect(m.key)}
                className={cn(
                  "cursor-pointer border-b last:border-b-0 hover:bg-muted/40",
                  isSelected && "bg-emerald-50/60",
                )}
              >
                <th
                  scope="row"
                  className={cn(
                    "sticky left-0 z-10 whitespace-nowrap bg-background px-3 py-2 text-left font-medium",
                    isSelected && "text-emerald-800",
                  )}
                >
                  {m.label}
                </th>
                {stats.months.map((month, i) => {
                  const v = m.value(month);
                  return (
                    <td
                      key={i}
                      className={cn(
                        "whitespace-nowrap px-2 py-2 text-right",
                        v === null && "text-muted-foreground/60",
                        i === highlightMonth && "bg-emerald-50/40",
                      )}
                    >
                      {v === null ? "—" : m.format(v)}
                    </td>
                  );
                })}
                <td className="whitespace-nowrap border-l bg-emerald-50 px-3 py-2 text-right font-semibold text-emerald-950">
                  {total === null ? "—" : m.format(total)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

// Picks ~count round tick values covering [min, max].
function niceTicks(min: number, max: number, count = 4): number[] {
  const span = max - min || 1;
  const raw = span / count;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const step =
    [1, 2, 2.5, 5, 10].map((s) => s * pow).find((s) => s >= raw) ?? 10 * pow;
  const ticks: number[] = [];
  for (let t = Math.ceil(min / step) * step; t <= max + 1e-9; t += step) {
    ticks.push(Number(t.toFixed(6)));
  }
  return ticks;
}

const W = 760;
const H = 200;
const PAD_L = 52;
const PAD_R = 12;
const PAD_T = 20;
const PAD_B = 26;

function YearChart({ stats, metric }: { stats: YearBreakdown; metric: Metric }) {
  const values = stats.months.map((t) => metric.value(t));
  const present = values.filter((v): v is number => v !== null);

  let lo: number;
  let hi: number;
  if (metric.kind === "sum") {
    lo = 0;
    hi = Math.max(...present, 0) * 1.1 || 1;
  } else {
    const dataMin = Math.min(...present);
    const dataMax = Math.max(...present);
    const pad = Math.max((dataMax - dataMin) * 0.2, metric.minPad ?? 1);
    lo = Math.max(0, dataMin - pad);
    hi = dataMax + pad;
  }
  const ticks = niceTicks(lo, hi);

  const plotW = W - PAD_L - PAD_R;
  const plotH = H - PAD_T - PAD_B;
  const slot = plotW / 12;
  const xCenter = (i: number) => PAD_L + slot * (i + 0.5);
  const y = (v: number) => {
    const ratio = (v - lo) / (hi - lo);
    return PAD_T + plotH * (metric.invert ? ratio : 1 - ratio);
  };

  // Line path for averages, broken where a month has no data.
  let path = "";
  if (metric.kind === "avg") {
    let penDown = false;
    values.forEach((v, i) => {
      if (v === null) {
        penDown = false;
        return;
      }
      path += `${penDown ? "L" : "M"}${xCenter(i)},${y(v)} `;
      penDown = true;
    });
  }

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="h-auto w-full"
      role="img"
      aria-label={`${metric.label} par mois`}
    >
      {ticks.map((t) => (
        <g key={t}>
          <line
            x1={PAD_L}
            x2={W - PAD_R}
            y1={y(t)}
            y2={y(t)}
            stroke={GRID}
            strokeDasharray={t === 0 ? undefined : "3 3"}
          />
          <text
            x={PAD_L - 8}
            y={y(t)}
            textAnchor="end"
            dominantBaseline="middle"
            fontSize={11}
            fill={MUTED_INK}
          >
            {metric.short(t)}
          </text>
        </g>
      ))}
      <line
        x1={PAD_L}
        x2={W - PAD_R}
        y1={PAD_T + plotH}
        y2={PAD_T + plotH}
        stroke={AXIS}
      />

      {MONTH_LABELS.map((label, i) => (
        <text
          key={label}
          x={xCenter(i)}
          y={H - 8}
          textAnchor="middle"
          fontSize={11}
          fill={MUTED_INK}
          className="capitalize"
        >
          {label}
        </text>
      ))}

      {metric.kind === "sum" &&
        values.map((v, i) => {
          if (v === null || v <= 0) return null;
          const barW = slot * 0.6;
          const top = y(v);
          return (
            <g key={i}>
              <rect
                x={xCenter(i) - barW / 2}
                y={top}
                width={barW}
                height={PAD_T + plotH - top}
                rx={3}
                fill={ACCENT}
              >
                <title>{`${MONTH_LABELS[i]} : ${metric.format(v)}`}</title>
              </rect>
              <text
                x={xCenter(i)}
                y={top - 5}
                textAnchor="middle"
                fontSize={10.5}
                fill="#3f3f46"
              >
                {metric.short(v)}
              </text>
            </g>
          );
        })}

      {metric.kind === "avg" && (
        <>
          <path d={path} fill="none" stroke={ACCENT} strokeWidth={2} />
          {values.map((v, i) => {
            if (v === null) return null;
            // A label above a valley point would sit on the line climbing
            // away from it: put it underneath instead.
            const neighbours = [values[i - 1], values[i + 1]].filter(
              (n): n is number => n !== null && n !== undefined,
            );
            const isValley =
              neighbours.length > 0 &&
              neighbours.every((n) => y(n) < y(v));
            return (
              <g key={i}>
                <circle
                  cx={xCenter(i)}
                  cy={y(v)}
                  r={4}
                  fill={ACCENT}
                  stroke="#ffffff"
                  strokeWidth={1.5}
                >
                  <title>{`${MONTH_LABELS[i]} : ${metric.format(v)}`}</title>
                </circle>
                <text
                  x={xCenter(i)}
                  y={isValley ? y(v) + 18 : y(v) - 10}
                  textAnchor="middle"
                  fontSize={10.5}
                  fill="#3f3f46"
                >
                  {metric.short(v)}
                </text>
              </g>
            );
          })}
        </>
      )}
    </svg>
  );
}
