import { STRENGTH_FOCUS_LABELS } from "@/lib/format";
import type { StrengthPeriod } from "@/lib/stats";
import { STRENGTH_FOCUSES } from "@/server/validation";

// Yearly share of each worked zone. A session working two zones counts in
// both, so the percentages are "share of sessions", not parts of a whole.
export function FocusBreakdown({ total }: { total: StrengthPeriod }) {
  const rows = STRENGTH_FOCUSES.map((f) => ({
    focus: f,
    label: STRENGTH_FOCUS_LABELS[f],
    count: total.byFocus[f] ?? 0,
  }))
    .filter((r) => r.count > 0)
    .sort((a, b) => b.count - a.count);
  const max = Math.max(...rows.map((r) => r.count), 1);

  if (rows.length === 0) return null;

  return (
    <div className="flex flex-col gap-2 rounded-md border p-3">
      <h3 className="text-sm font-medium">Zones travaillées sur l&apos;année</h3>
      <ul className="flex flex-col gap-1.5">
        {rows.map((r) => {
          const pct = Math.round((r.count / total.sessionCount) * 100);
          return (
            <li
              key={r.focus}
              className="grid grid-cols-[9.5rem_minmax(0,1fr)_auto] items-center gap-2 text-sm"
            >
              <span className="truncate">{r.label}</span>
              <span className="h-2.5 rounded-full bg-muted">
                <span
                  className="block h-full rounded-full bg-violet-600"
                  style={{ width: `${(r.count / max) * 100}%` }}
                />
              </span>
              <span className="whitespace-nowrap text-right tabular-nums text-muted-foreground">
                {r.count} séance{r.count > 1 ? "s" : ""} · {pct} %
              </span>
            </li>
          );
        })}
      </ul>
      <p className="text-xs text-muted-foreground">
        Une séance qui travaille plusieurs zones compte dans chacune.
      </p>
    </div>
  );
}
