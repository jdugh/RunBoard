"use server";

import { z } from "zod";

import { aggregateByMonth, type YearBreakdown } from "@/lib/stats";
import { getCurrentUser } from "@/server/current-user";
import { getSessionsForRange } from "@/server/sessions";

export type YearStatsResult =
  | { ok: true; year: number; stats: YearBreakdown }
  | { ok: false; error: string };

const yearSchema = z.number().int().min(1970).max(2200);

export async function getYearStats(input: unknown): Promise<YearStatsResult> {
  const parsed = yearSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Année invalide" };
  const year = parsed.data;

  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "Aucun utilisateur sélectionné" };

  try {
    const sessions = await getSessionsForRange(
      user.id,
      `${year}-01-01`,
      `${year}-12-31`,
    );
    return { ok: true, year, stats: aggregateByMonth(sessions, year) };
  } catch {
    return { ok: false, error: "Impossible de charger les statistiques" };
  }
}
