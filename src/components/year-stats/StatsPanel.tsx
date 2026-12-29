"use client";

import { useState } from "react";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

import { MONTH_LONG_LABELS, type Metric } from "./metrics";
import { YearChart } from "./YearChart";

// Colours of one tab. Indicator 1 follows the tab's accent; indicator 2 is
// always orange. Full class strings so Tailwind keeps them.
export interface PanelTheme {
  accent: string;
  chipOn: string;
  headTint: string;
  cellTint: string;
  totalTint: string;
  footerRow: string;
  footerHead: string;
  currentMonth: string;
}

export const RUNNING_THEME: PanelTheme = {
  accent: "#059669",
  chipOn:
    "border-emerald-600 bg-emerald-600 text-white hover:bg-emerald-700 hover:text-white",
  headTint: "bg-emerald-100/70 text-emerald-800",
  cellTint: "bg-emerald-50/60",
  totalTint: "bg-emerald-100/70",
  footerRow: "border-emerald-200 bg-emerald-50 text-emerald-950",
  footerHead: "bg-emerald-50 text-emerald-900",
  currentMonth: "text-emerald-700",
};

export const STRENGTH_THEME: PanelTheme = {
  accent: "#7c3aed",
  chipOn:
    "border-violet-600 bg-violet-600 text-white hover:bg-violet-700 hover:text-white",
  headTint: "bg-violet-100/70 text-violet-800",
  cellTint: "bg-violet-50/60",
  totalTint: "bg-violet-100/70",
  footerRow: "border-violet-200 bg-violet-50 text-violet-950",
  footerHead: "bg-violet-50 text-violet-900",
  currentMonth: "text-violet-700",
};

const COMPARE = {
  color: "#f97316",
  chipOn:
    "border-orange-500 bg-orange-500 text-white hover:bg-orange-600 hover:text-white",
  headTint: "bg-orange-100/70 text-orange-800",
  cellTint: "bg-orange-50/60",
  totalTint: "bg-orange-100/70",
};

interface StatsPanelProps<T> {
  months: T[];
  total: T;
  metrics: Metric<T>[];
  theme: PanelTheme;
  // Index of the current month when showing the current year, else -1.
  highlightMonth: number;
  // Extra content under the table (e.g. the strength zone breakdown).
  below?: React.ReactNode;
}

// Month-by-month table on the left, chart of one or two indicators on the
// right. Indicator 1 is always shown; indicator 2 is an optional overlay.
export function StatsPanel<T>({
  months,
  total,
  metrics,
  theme,
  highlightMonth,
  below,
}: StatsPanelProps<T>) {
  const [primary, setPrimary] = useState(metrics[0].key);
  const [secondary, setSecondary] = useState<string | null>(null);

  const choosePrimary = (key: string) => {
    setPrimary(key);
    // The same indicator twice would just draw the same line twice.
    if (secondary === key) setSecondary(null);
  };
  // Clicking the selected indicator 2 again hides it.
  const toggleSecondary = (key: string) =>
    setSecondary((current) => (current === key ? null : key));

  const role = (key: string) =>
    key === primary ? 0 : key === secondary ? 1 : -1;
  const tint = (key: string, kind: "headTint" | "cellTint" | "totalTint") => {
    const r = role(key);
    return r === 0 ? theme[kind] : r === 1 ? COMPARE[kind] : undefined;
  };

  const byKey = (key: string | null) => metrics.find((m) => m.key === key);
  const series = [
    { metric: byKey(primary), color: theme.accent },
    { metric: byKey(secondary), color: COMPARE.color },
  ].filter((s): s is { metric: Metric<T>; color: string } => !!s.metric);

  const rows = [
    {
      row: 0,
      label: "Indicateur 1",
      current: primary,
      onPick: choosePrimary,
      color: theme.accent,
      chipOn: theme.chipOn,
    },
    {
      row: 1,
      label: "Indicateur 2",
      current: secondary,
      onPick: toggleSecondary,
      color: COMPARE.color,
      chipOn: COMPARE.chipOn,
    },
  ];

  return (
    <div className="grid min-w-0 gap-6 lg:grid-cols-[auto_minmax(0,1fr)]">
      <div className="flex min-w-0 flex-col gap-4 self-start">
        <div className="overflow-x-auto rounded-md border">
          <table className="w-full border-collapse text-sm tabular-nums">
            <thead>
              <tr className="border-b bg-muted/50">
                <th className="sticky left-0 z-10 bg-muted px-3 py-2 text-left font-medium">
                  Mois
                </th>
                {metrics.map((m) => (
                  <th
                    key={m.key}
                    scope="col"
                    title="Afficher en indicateur 1"
                    className={cn(
                      "cursor-pointer whitespace-nowrap px-3 py-2 text-right font-medium hover:opacity-80",
                      tint(m.key, "headTint"),
                    )}
                    onClick={() => choosePrimary(m.key)}
                  >
                    {m.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {months.map((month, i) => (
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
                      i === highlightMonth && theme.currentMonth,
                    )}
                  >
                    {MONTH_LONG_LABELS[i]}
                  </th>
                  {metrics.map((m) => {
                    const v = m.value(month);
                    return (
                      <td
                        key={m.key}
                        className={cn(
                          "whitespace-nowrap px-3 py-1.5 text-right",
                          v === null && "text-muted-foreground/60",
                          tint(m.key, "cellTint"),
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
              <tr className={cn("border-t-2", theme.footerRow)}>
                <th
                  scope="row"
                  className={cn(
                    "sticky left-0 z-10 px-3 py-2 text-left font-semibold",
                    theme.footerHead,
                  )}
                >
                  Année
                </th>
                {metrics.map((m) => {
                  const v = m.value(total);
                  return (
                    <td
                      key={m.key}
                      className={cn(
                        "whitespace-nowrap px-3 py-2 text-right font-semibold",
                        tint(m.key, "totalTint"),
                      )}
                    >
                      {v === null ? "—" : m.format(v)}
                    </td>
                  );
                })}
              </tr>
            </tfoot>
          </table>
        </div>
        {below}
      </div>

      <section className="flex min-w-0 flex-col gap-2">
        <h3 className="text-sm font-medium">Évolution</h3>
        {rows.map(({ row, label, current, onPick, color, chipOn }) => (
          <div
            key={row}
            role="group"
            aria-label={label}
            className="flex flex-wrap items-center gap-1.5"
          >
            <span className="flex w-24 items-center gap-1.5 text-xs text-muted-foreground">
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: color }}
              />
              {label}
            </span>
            {metrics.map((m) => {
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
                  className={cn("h-7 px-2.5 text-xs", isOn && chipOn)}
                  onClick={() => onPick(m.key)}
                >
                  {m.label}
                </Button>
              );
            })}
          </div>
        ))}
        <YearChart months={months} series={series} />
      </section>
    </div>
  );
}
