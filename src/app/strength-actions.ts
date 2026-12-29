"use server";

import { revalidatePath } from "next/cache";

import { dayKeyToDate } from "@/lib/date";
import { prisma } from "@/lib/prisma";
import { requireCurrentUserId } from "@/server/current-user";
import {
  STRENGTH_FOCUSES,
  strengthInputSchema,
  type StrengthInput,
} from "@/server/validation";

import type { ActionResult } from "./actions";

function fieldErrorsOf(issues: { path: (string | number)[]; message: string }[]) {
  const fieldErrors: Record<string, string> = {};
  for (const issue of issues) {
    const path = issue.path.join(".") || "_";
    if (!fieldErrors[path]) fieldErrors[path] = issue.message;
  }
  return fieldErrors;
}

function toRow(data: StrengthInput) {
  return {
    date: dayKeyToDate(data.date),
    startTime: data.startTime,
    endTime: data.endTime,
    // Deduplicated and kept in the canonical order for stable display.
    focuses: STRENGTH_FOCUSES.filter((f) => data.focuses.includes(f)).join(","),
    customFocus: data.focuses.includes("AUTRE")
      ? data.customFocus?.trim() || null
      : null,
    rpe: data.rpe ?? null,
    comment: data.comment?.trim() || null,
  };
}

export async function createStrengthSession(
  input: unknown,
): Promise<ActionResult> {
  const parsed = strengthInputSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, fieldErrors: fieldErrorsOf(parsed.error.issues) };
  }
  let userId: string;
  try {
    userId = await requireCurrentUserId();
  } catch {
    return { ok: false, error: "Aucun utilisateur sélectionné" };
  }
  try {
    await prisma.strengthSession.create({
      data: { userId, ...toRow(parsed.data) },
    });
  } catch {
    return { ok: false, error: "Échec de l'enregistrement" };
  }
  revalidatePath("/");
  return { ok: true };
}

export async function updateStrengthSession(
  id: string,
  input: unknown,
): Promise<ActionResult> {
  if (!id) return { ok: false, error: "Identifiant manquant" };
  const parsed = strengthInputSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, fieldErrors: fieldErrorsOf(parsed.error.issues) };
  }
  let userId: string;
  try {
    userId = await requireCurrentUserId();
  } catch {
    return { ok: false, error: "Aucun utilisateur sélectionné" };
  }
  try {
    // Scoped to the current user: another profile's session matches nothing.
    const result = await prisma.strengthSession.updateMany({
      where: { id, userId },
      data: toRow(parsed.data),
    });
    if (result.count === 0) return { ok: false, error: "Séance introuvable" };
  } catch {
    return { ok: false, error: "Échec de la modification" };
  }
  revalidatePath("/");
  return { ok: true };
}

export async function deleteStrengthSession(id: string): Promise<ActionResult> {
  if (!id) return { ok: false, error: "Identifiant manquant" };
  let userId: string;
  try {
    userId = await requireCurrentUserId();
  } catch {
    return { ok: false, error: "Aucun utilisateur sélectionné" };
  }
  try {
    const result = await prisma.strengthSession.deleteMany({
      where: { id, userId },
    });
    if (result.count === 0) return { ok: false, error: "Séance introuvable" };
  } catch {
    return { ok: false, error: "Échec de la suppression" };
  }
  revalidatePath("/");
  return { ok: true };
}
