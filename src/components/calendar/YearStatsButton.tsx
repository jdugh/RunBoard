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
  // Round tick steps in chart units, when decimal ones would read badly
  // (pace in seconds: 50 s steps would give 5:50, 6:40...).
  tickSteps?: number[];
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

const MONTH_LABELS = Array.from({ length: 12 }, (_, i) =>
  new Intl.DateTimeFormat("fr-FR", { month: "short" }).format(
    new Date(2000, i, 1),
  ),
);

const MONTH_LONG_LABELS = Array.from({ length: 12 }, (_, i) =>
  new Intl.DateTimeFormat("fr-FR", { month: "long" }).format(
    new Date(2000, i, 1),
  ),
);

const ACCENT = "#059669";
const COMPARE = "#f97316";
const GRID = "#e1e0d9";
const AXIS = "#c3c2b7";
const MUTED_INK = "#898781";

interface YearStatsButtonProps {
  // Year of the month currently displayed, used as the default.
  year: number;
}

// Two indicators can be charted at once: indicator 1 is the main series
// (left axis, always shown), indicator 2 is an optional overlay for comparison
// (right axis).
const SERIES_COLORS = [ACCENT, COMPARE];

// Selected chip style for each indicator row, matching its series colour.
const CHIP_ON = [
  "border-emerald-600 bg-emerald-600 text-white hover:bg-emerald-700 hover:text-white",
  "border-orange-500 bg-orange-500 text-white hover:bg-orange-600 hover:text-white",
];

export function YearStatsButton({ year: initialYear }: YearStatsButtonProps) {
  const [open, setOpen] = useState(false);
  const [year, setYear] = useState(initialYear);
  const [cache, setCache] = useState<Record<number, YearBreakdown>>({});
  const [error, setError] = useState<string | null>(null);
  const [primary, setPrimary] = useState<MetricKey>("distance");
  const [secondary, setSecondary] = useState<MetricKey | null>(null);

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
  const selected: MetricKey[] = secondary ? [primary, secondary] : [primary];
  const choosePrimary = (key: MetricKey) => {
    setPrimary(key);
    // The same indicator twice would just draw the same line twice.
    if (secondary === key) setSecondary(null);
  };
  // Clicking the selected indicator 2 again hides it.
  const toggleSecondary = (key: MetricKey) =>
    setSecondary((current) => (current === key ? null : key));
  const metrics = selected
    .map((k) => METRICS.find((m) => m.key === k))
    .filter((m): m is Metric => m !== undefined);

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
            <div className="grid min-w-0 gap-6 lg:grid-cols-[auto_minmax(0,1fr)]">
              <StatsTable
                stats={stats}
                highlightMonth={highlightMonth}
                selected={selected}
                onSelect={choosePrimary}
              />

              <section className="flex min-w-0 flex-col gap-2">
                <h3 className="text-sm font-medium">Évolution</h3>
                {(
                  [
                    { row: 0, label: "Indicateur 1", current: primary, onPick: choosePrimary },
                    { row: 1, label: "Indicateur 2", current: secondary, onPick: toggleSecondary },
                  ] as const
                ).map(({ row, label, current, onPick }) => (
                  <div
                    key={row}
                    role="group"
                    aria-label={label}
                    className="flex flex-wrap items-center gap-1.5"
                  >
                    <span className="flex w-24 items-center gap-1.5 text-xs text-muted-foreground">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: SERIES_COLORS[row] }}
                      />
                      {label}
                    </span>
                    {METRICS.map((m) => {
                      const isOn = current === m.key;
                      // Indicator 2 cannot repeat indicator 1.
                      const disabled = row === 1 && m.key === primary;
                      return (
                        <Button
                          key={m.key}
                          type="button"
                          size="sm"
                          variant="outline"
                          aria-pressed={isOn}
                          disabled={disabled}
                          className={cn("h-7 px-2.5 text-xs", isOn && CHIP_ON[row])}
                          onClick={() => onPick(m.key)}
                        >
                          {m.label}
                        </Button>
                      );
                    })}
                  </div>
                ))}
                <YearChart stats={stats} metrics={metrics} />
              </section>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

// Column tint per chart role: main series in green, comparison in orange.
const HEAD_TINT = [
  "bg-emerald-100/70 text-emerald-800",
  "bg-orange-100/70 text-orange-800",
];
const CELL_TINT = ["bg-emerald-50/60", "bg-orange-50/60"];
const TOTAL_TINT = ["bg-emerald-100/70", "bg-orange-100/70"];

function StatsTable({
  stats,
  highlightMonth,
  selected,
  onSelect,
}: {
  stats: YearBreakdown;
  highlightMonth: number;
  selected: MetricKey[];
  // Clicking a column header makes it indicator 1.
  onSelect: (key: MetricKey) => void;
}) {
  const role = (key: MetricKey) => selected.indexOf(key);

  return (
    <div className="self-start overflow-x-auto rounded-md border">
      <table className="w-full border-collapse text-sm tabular-nums">
        <thead>
          <tr className="border-b bg-muted/50">
            <th className="sticky left-0 z-10 bg-muted px-3 py-2 text-left font-medium">
              Mois
            </th>
            {METRICS.map((m) => (
              <th
                key={m.key}
                scope="col"
                title="Afficher en indicateur 1"
                className={cn(
                  "cursor-pointer whitespace-nowrap px-3 py-2 text-right font-medium hover:text-emerald-700",
                  HEAD_TINT[role(m.key)],
                )}
                onClick={() => onSelect(m.key)}
              >
                {m.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {stats.months.map((month, i) => (
            <tr
              key={i}
              className={cn(
                "border-b hover:bg-muted/40",
                i === highlightMonth && "font-medium",
              )}
            >
              <th
                scope="row"
                className={cn(
                  "sticky left-0 z-10 whitespace-nowrap bg-background px-3 py-1.5 text-left font-medium capitalize",
                  i === highlightMonth && "text-emerald-700",
                )}
              >
                {MONTH_LONG_LABELS[i]}
              </th>
              {METRICS.map((m) => {
                const v = m.value(month);
                return (
                  <td
                    key={m.key}
                    className={cn(
                      "whitespace-nowrap px-3 py-1.5 text-right",
                      v === null && "text-muted-foreground/60",
                      CELL_TINT[role(m.key)],
                    )}
                  >
                    {v === null ? "—" : m.format(v)}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="border-t-2 border-emerald-200 bg-emerald-50 text-emerald-950">
            <th
              scope="row"
              className="sticky left-0 z-10 bg-emerald-50 px-3 py-2 text-left font-semibold text-emerald-900"
            >
              Année
            </th>
            {METRICS.map((m) => {
              const total = m.value(stats.total);
              return (
                <td
                  key={m.key}
                  className={cn(
                    "whitespace-nowrap px-3 py-2 text-right font-semibold",
                    TOTAL_TINT[role(m.key)],
                  )}
                >
                  {total === null ? "—" : m.format(total)}
                </td>
              );
            })}
          </tr>
        </tfoot>
      </table>
    </div>
  );
}

// Picks ~count round tick values covering [min, max].
function niceTicks(
  min: number,
  max: number,
  count = 4,
  steps?: number[],
): number[] {
  const span = max - min || 1;
  const raw = span / count;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const step = steps
    ? (steps.find((s) => s >= raw) ?? steps[steps.length - 1])
    : ([1, 2, 2.5, 5, 10].map((s) => s * pow).find((s) => s >= raw) ??
      10 * pow);
  const ticks: number[] = [];
  for (let t = Math.ceil(min / step) * step; t <= max + 1e-9; t += step) {
    ticks.push(Number(t.toFixed(6)));
  }
  return ticks;
}

// Value range of one series: sums start at zero, averages are zoomed on the
// data so month-to-month changes stay visible.
function domainFor(metric: Metric, values: (number | null)[]) {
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
  const ticks = niceTicks(lo, hi, metric.tickSteps ? 5 : 4, metric.tickSteps);
  return { lo, hi, ticks };
}

const W = 540;
const H = 380;
const PAD_L = 52;
const PAD_T = 20;
const PAD_B = 26;

function YearChart({
  stats,
  metrics,
}: {
  stats: YearBreakdown;
  metrics: Metric[];
}) {
  const compare = metrics.length > 1;
  // Room for the comparison axis on the right.
  const padR = compare ? 52 : 12;
  const plotW = W - PAD_L - padR;
  const plotH = H - PAD_T - PAD_B;
  const slot = plotW / 12;
  const xCenter = (i: number) => PAD_L + slot * (i + 0.5);
  const baseline = PAD_T + plotH;

  const series = metrics.map((metric, index) => {
    const values = stats.months.map((t) => metric.value(t));
    const { lo, hi, ticks } = domainFor(metric, values);
    const y = (v: number) => PAD_T + plotH * (1 - (v - lo) / (hi - lo));
    // Only the main series of a sum is drawn as bars; the comparison is
    // always a line so it never hides the bars.
    const asBars = index === 0 && metric.kind === "sum";
    return { metric, values, ticks, y, asBars, color: SERIES_COLORS[index] };
  });
  const main = series[0];
  const second = series[1];
  if (!main) return null;

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="h-auto w-full"
      role="img"
      aria-label={metrics.map((m) => m.label).join(" et ") + " par mois"}
    >
      {/* Grid and left axis follow the main series. */}
      {main.ticks.map((t) => (
        <g key={t}>
          <line
            x1={PAD_L}
            x2={W - padR}
            y1={main.y(t)}
            y2={main.y(t)}
            stroke={GRID}
            strokeDasharray={t === 0 ? undefined : "3 3"}
          />
          <text
            x={PAD_L - 8}
            y={main.y(t)}
            textAnchor="end"
            dominantBaseline="middle"
            fontSize={11}
            fill={compare ? main.color : MUTED_INK}
          >
            {main.metric.short(t)}
          </text>
        </g>
      ))}
      {second?.ticks.map((t) => (
        <text
          key={t}
          x={W - padR + 8}
          y={second.y(t)}
          dominantBaseline="middle"
          fontSize={11}
          fill={second.color}
        >
          {second.metric.short(t)}
        </text>
      ))}
      <line
        x1={PAD_L}
        x2={W - padR}
        y1={baseline}
        y2={baseline}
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

      {series.map(({ metric, values, y, asBars, color }) => {
        // Value labels only when a single series is shown: with two, the
        // table on the left already gives the figures.
        const showLabels = !compare;

        if (asBars) {
          const barW = slot * 0.6;
          return (
            <g key={metric.key}>
              {values.map((v, i) => {
                if (v === null || v <= 0) return null;
                const top = y(v);
                return (
                  <g key={i}>
                    <rect
                      x={xCenter(i) - barW / 2}
                      y={top}
                      width={barW}
                      height={baseline - top}
                      rx={3}
                      fill={color}
                      opacity={compare ? 0.85 : 1}
                    >
                      <title>{`${MONTH_LABELS[i]} : ${metric.format(v)}`}</title>
                    </rect>
                    {showLabels && (
                      <text
                        x={xCenter(i)}
                        y={top - 5}
                        textAnchor="middle"
                        fontSize={10.5}
                        fill="#3f3f46"
                      >
                        {metric.short(v)}
                      </text>
                    )}
                  </g>
                );
              })}
            </g>
          );
        }

        // Line, broken where a month has no data.
        let path = "";
        let penDown = false;
        values.forEach((v, i) => {
          if (v === null) {
            penDown = false;
            return;
          }
          path += `${penDown ? "L" : "M"}${xCenter(i)},${y(v)} `;
          penDown = true;
        });

        return (
          <g key={metric.key}>
            <path d={path} fill="none" stroke={color} strokeWidth={2} />
            {values.map((v, i) => {
              if (v === null) return null;
              // A label above a valley point would sit on the line climbing
              // away from it: put it underneath instead.
              const neighbours = [values[i - 1], values[i + 1]].filter(
                (n): n is number => n !== null && n !== undefined,
              );
              const isValley =
                neighbours.length > 0 && neighbours.every((n) => y(n) < y(v));
              return (
                <g key={i}>
                  <circle
                    cx={xCenter(i)}
                    cy={y(v)}
                    r={4}
                    fill={color}
                    stroke="#ffffff"
                    strokeWidth={1.5}
                  >
                    <title>{`${MONTH_LABELS[i]} : ${metric.format(v)}`}</title>
                  </circle>
                  {showLabels && (
                    <text
                      x={xCenter(i)}
                      y={isValley ? y(v) + 18 : y(v) - 10}
                      textAnchor="middle"
                      fontSize={10.5}
                      fill="#3f3f46"
                    >
                      {metric.short(v)}
                    </text>
                  )}
                </g>
              );
            })}
          </g>
        );
      })}
    </svg>
  );
}
