import { WEEKDAY_LABELS, type CalendarGridModel } from "@/lib/date";
import type { SessionDTO } from "@/server/sessions";
import type { StrengthSessionDTO } from "@/server/strength";
import { aggregateForWeek, aggregateStrength } from "@/lib/stats";

import { CalendarDayCell } from "./CalendarDayCell";
import { WeekStatsCell } from "./WeekStatsCell";

interface CalendarGridProps {
  grid: CalendarGridModel;
  sessions: SessionDTO[];
  strengthSessions: StrengthSessionDTO[];
}

// Groups items by dayKey once for O(1) lookup per cell.
function groupByDay<T extends { dayKey: string }>(items: T[]): Map<string, T[]> {
  const byDay = new Map<string, T[]>();
  for (const item of items) {
    const arr = byDay.get(item.dayKey);
    if (arr) arr.push(item);
    else byDay.set(item.dayKey, [item]);
  }
  return byDay;
}

export function CalendarGrid({
  grid,
  sessions,
  strengthSessions,
}: CalendarGridProps) {
  const byDay = groupByDay(sessions);
  const strengthByDay = groupByDay(strengthSessions);

  // Grid layout: [week#][Mon][Tue][Wed][Thu][Fri][Sat][Sun][stats]  → 9 columns
  return (
    <div className="rounded-lg border bg-card overflow-hidden">
      <div
        className="grid grid-cols-[2.5rem_repeat(7,minmax(0,1fr))_8.5rem] border-b text-xs font-medium"
        aria-label="En-tête du calendrier"
      >
        <div className="border-r px-2 py-1 text-center text-muted-foreground">
          Sem.
        </div>
        {WEEKDAY_LABELS.map((label) => (
          <div
            key={label}
            className="border-r px-2 py-1 text-center text-muted-foreground"
          >
            {label}
          </div>
        ))}
        <div className="px-2 py-1 text-center text-muted-foreground">
          Total semaine
        </div>
      </div>

      {grid.weeks.map((week, weekIdx) => {
        const dayKeys = week.days.map((d) => d.dayKey);
        const totals = aggregateForWeek(sessions, dayKeys);
        // Kept apart from the running totals on purpose.
        const strength = aggregateStrength(
          dayKeys.flatMap((k) => strengthByDay.get(k) ?? []),
        );
        return (
          <div
            key={weekIdx}
            className="grid grid-cols-[2.5rem_repeat(7,minmax(0,1fr))_8.5rem]"
          >
            <div className="border-r border-b p-1 flex items-center justify-center text-xs font-medium text-muted-foreground tabular-nums bg-muted/30">
              {week.isoWeek}
            </div>
            {week.days.map((day) => (
              <CalendarDayCell
                key={day.dayKey}
                day={day}
                sessions={byDay.get(day.dayKey) ?? []}
                strengthSessions={strengthByDay.get(day.dayKey) ?? []}
              />
            ))}
            <WeekStatsCell totals={totals} strength={strength} />
          </div>
        );
      })}
    </div>
  );
}
