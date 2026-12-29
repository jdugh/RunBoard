import "server-only";
import { prisma } from "@/lib/prisma";
import { dayKeyFromDate, dayKeyToDate } from "@/lib/date";

// Zones are stored as a comma-separated string (SQLite has no arrays).
export function parseFocuses(raw: string): string[] {
  return raw
    .split(",")
    .map((f) => f.trim())
    .filter(Boolean);
}

export interface StrengthSessionDTO {
  id: string;
  dayKey: string;
  startTime: string;
  endTime: string;
  focuses: string[];
  customFocus: string | null;
  rpe: number | null;
  comment: string | null;
}

// Strength sessions of a user whose date falls in [rangeStartKey, rangeEndKey]
// inclusive, for the calendar grid. Never mixed into the running stats.
export async function getStrengthSessionsForRange(
  userId: string,
  rangeStartKey: string,
  rangeEndKey: string,
): Promise<StrengthSessionDTO[]> {
  const rows = await prisma.strengthSession.findMany({
    where: {
      userId,
      date: {
        gte: dayKeyToDate(rangeStartKey),
        lte: dayKeyToDate(rangeEndKey),
      },
    },
    orderBy: [{ date: "asc" }, { startTime: "asc" }],
  });

  return rows.map((row) => ({
    id: row.id,
    dayKey: dayKeyFromDate(row.date),
    startTime: row.startTime,
    endTime: row.endTime,
    focuses: parseFocuses(row.focuses),
    customFocus: row.customFocus,
    rpe: row.rpe,
    comment: row.comment,
  }));
}
