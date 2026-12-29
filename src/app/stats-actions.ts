"use server";

import { z } from "zod";

import {
  aggregateByMonth,
  aggregateStrengthByMonth,
  type StrengthYearBreakdown,
  type YearBreakdown,
} from "@/lib/stats";
import { getCurrentUser } from "@/server/current-user";
import { getSessionsForRange } from "@/server/sessions";
import { getStrengthSessionsForRange } from "@/server/strength";

export type YearStatsResult =
  | {
      ok: true;
      year: number;
      stats: YearBreakdown;
      // Strength sessions, kept apart from the running stats.
      strength: StrengthYearBreakdown;
    }
  | { ok: false; error: string };

const yearSchema = z.number().int().min(1970).max(2200);

export async function getYearStats(input: unknown): Promise<YearStatsResult> {
  const parsed = yearSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Année invalide" };
  const year = parsed.data;

  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "Aucun utilisateur sélectionné" };

  try {
    const start = `${year}-01-01`;
    const end = `${year}-12-31`;
    const [sessions, strengthSessions] = await Promise.all([
      getSessionsForRange(user.id, start, end),
      getStrengthSessionsForRange(user.id, start, end),
    ]);
    return {
      ok: true,
      year,
      stats: aggregateByMonth(sessions, year),
      strength: aggregateStrengthByMonth(strengthSessions, year),
    };
  } catch {
    return { ok: false, error: "Impossible de charger les statistiques" };
  }
}
