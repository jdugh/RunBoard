import { formatPace, secondsToPace } from "./pace";

const distanceFormatter = new Intl.NumberFormat("fr-FR", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 2,
});

const distanceFormatterTotal = new Intl.NumberFormat("fr-FR", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

export function formatDistanceKm(km: number): string {
  return `${distanceFormatter.format(km)} km`;
}

export function formatDistanceTotal(km: number): string {
  return `${distanceFormatterTotal.format(km)} km`;
}

export function formatHeartRate(bpm: number): string {
  return `${Math.round(bpm)} bpm`;
}

// Allure stored as "mm:ss" per km, rendered with its unit.
export function formatPaceKm(pace: string): string {
  return `${formatPace(pace)}/km`;
}

export function formatPaceFromSeconds(secondsPerKm: number): string {
  return `${secondsToPace(secondsPerKm)}/km`;
}

export const RUN_TYPE_LABELS: Record<string, string> = {
  EF: "EF",
  FRACTIONNE: "Fractionné",
  SORTIE_LONGUE: "Sortie longue",
  EVOLUTIVE: "Évolutive",
  AUTRE: "Autre",
};

export function runTypeLabel(runType: string, customRunType?: string | null): string {
  if (runType === "AUTRE" && customRunType && customRunType.trim()) {
    return customRunType.trim();
  }
  return RUN_TYPE_LABELS[runType] ?? runType;
}

export const STRENGTH_FOCUS_LABELS: Record<string, string> = {
  UPPER_BODY: "Haut du corps",
  LOWER_BODY: "Bas du corps",
  CORE: "Gainage / abdos",
  FULL_BODY: "Full body",
  MOBILITY: "Mobilité / étirements",
  AUTRE: "Autre",
};

// Compact labels for the calendar pill, where space is tight.
export const STRENGTH_FOCUS_SHORT_LABELS: Record<string, string> = {
  UPPER_BODY: "Haut",
  LOWER_BODY: "Bas",
  CORE: "Gainage",
  FULL_BODY: "Full body",
  MOBILITY: "Mobilité",
  AUTRE: "Autre",
};

export function strengthFocusLabel(
  focus: string,
  customFocus?: string | null,
  short = false,
): string {
  if (focus === "AUTRE" && customFocus && customFocus.trim()) {
    return customFocus.trim();
  }
  const labels = short ? STRENGTH_FOCUS_SHORT_LABELS : STRENGTH_FOCUS_LABELS;
  return labels[focus] ?? focus;
}

// "Haut du corps + Gainage / abdos" (or "Haut · Gainage" in short form).
export function strengthFocusesLabel(
  focuses: string[],
  customFocus?: string | null,
  short = false,
): string {
  return focuses
    .map((f) => strengthFocusLabel(f, customFocus, short))
    .join(short ? " · " : " + ");
}
