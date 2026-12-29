"use client";

import { MONTH_LABELS, type Metric } from "./metrics";

const GRID = "#e1e0d9";
const AXIS = "#c3c2b7";
const MUTED_INK = "#898781";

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
function domainFor<T>(metric: Metric<T>, values: (number | null)[]) {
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

export interface ChartSeries<T> {
  metric: Metric<T>;
  color: string;
}

// Monthly chart of one or two indicators. The first series sets the grid and
// the left axis; a second one gets its own axis on the right and is always
// drawn as a line so it never hides the bars.
export function YearChart<T>({
  months,
  series: input,
}: {
  months: T[];
  series: ChartSeries<T>[];
}) {
  const compare = input.length > 1;
  const padR = compare ? 52 : 12;
  const plotW = W - PAD_L - padR;
  const plotH = H - PAD_T - PAD_B;
  const slot = plotW / 12;
  const xCenter = (i: number) => PAD_L + slot * (i + 0.5);
  const baseline = PAD_T + plotH;

  const series = input.map(({ metric, color }, index) => {
    const values = months.map((t) => metric.value(t));
    const { lo, hi, ticks } = domainFor(metric, values);
    const y = (v: number) => PAD_T + plotH * (1 - (v - lo) / (hi - lo));
    const asBars = index === 0 && metric.kind === "sum";
    return { metric, values, ticks, y, asBars, color };
  });
  const main = series[0];
  const second = series[1];
  if (!main) return null;

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="h-auto w-full"
      role="img"
      aria-label={series.map((s) => s.metric.label).join(" et ") + " par mois"}
    >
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
        // table already gives the figures.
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
