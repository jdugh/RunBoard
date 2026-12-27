import { buildCalendarGrid } from "@/lib/date";
import { getSessionsForRange } from "@/server/sessions";
import { aggregate, aggregateForMonth } from "@/lib/stats";
import type { UserDTO } from "@/server/users";

import { CalendarHeader } from "./CalendarHeader";
import { CalendarGrid } from "./CalendarGrid";

interface CalendarViewProps {
  monthKey: string;
  currentUser: UserDTO;
  users: UserDTO[];
}

export async function CalendarView({
  monthKey,
  currentUser,
  users,
}: CalendarViewProps) {
  const grid = buildCalendarGrid(monthKey);
  const sessions = await getSessionsForRange(
    currentUser.id,
    grid.rangeStartKey,
    grid.rangeEndKey,
  );
  const monthTotals = aggregateForMonth(sessions, grid.year, grid.month);

  // December closes the year: also show the totals of the whole calendar year
  // (1 Jan - 31 Dec), which the grid range alone does not cover.
  const yearTotals =
    grid.month === 12
      ? aggregate(
          await getSessionsForRange(
            currentUser.id,
            `${grid.year}-01-01`,
            `${grid.year}-12-31`,
          ),
        )
      : null;

  return (
    <div className="flex flex-col gap-4">
      <CalendarHeader
        monthKey={grid.monthKey}
        monthTotals={monthTotals}
        yearTotals={yearTotals}
        currentUser={currentUser}
        users={users}
      />
      <CalendarGrid grid={grid} sessions={sessions} />
    </div>
  );
}
