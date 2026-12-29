"use client";

import { useEffect, useState } from "react";
import {
  BarChart3,
  ChevronLeft,
  ChevronRight,
  Dumbbell,
  Footprints,
  Loader2,
} from "lucide-react";

import { getYearStats } from "@/app/stats-actions";
import { todayMonthKey } from "@/lib/date";
import type { StrengthYearBreakdown, YearBreakdown } from "@/lib/stats";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { FocusBreakdown } from "@/components/year-stats/FocusBreakdown";
import {
  RUNNING_METRICS,
  STRENGTH_METRICS,
} from "@/components/year-stats/metrics";
import {
  RUNNING_THEME,
  STRENGTH_THEME,
  StatsPanel,
} from "@/components/year-stats/StatsPanel";

interface YearStatsButtonProps {
  // Year of the month currently displayed, used as the default.
  year: number;
}

interface YearData {
  running: YearBreakdown;
  strength: StrengthYearBreakdown;
}

type TabKey = "running" | "strength";

export function YearStatsButton({ year: initialYear }: YearStatsButtonProps) {
  const [open, setOpen] = useState(false);
  const [year, setYear] = useState(initialYear);
  const [tab, setTab] = useState<TabKey>("running");
  const [cache, setCache] = useState<Record<number, YearData>>({});
  const [error, setError] = useState<string | null>(null);

  const data = cache[year];

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (cache[year]) return;
    let cancelled = false;
    getYearStats(year).then((result) => {
      if (cancelled) return;
      if (result.ok) {
        setCache((prev) => ({
          ...prev,
          [result.year]: { running: result.stats, strength: result.strength },
        }));
      } else {
        setError(result.error);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [open, year, cache]);

  const [currentYear, currentMonth] = todayMonthKey().split("-").map(Number);
  const highlightMonth = year === currentYear ? currentMonth - 1 : -1;

  return (
    <>
      <Button
        variant="outline"
        size="sm"
        onClick={() => {
          // Data may have changed since the last opening (new or edited
          // sessions): always reload when the modal opens.
          setCache({});
          setYear(initialYear);
          setOpen(true);
        }}
        title="Voir les statistiques mois par mois de l'année"
        className="bg-emerald-50 text-emerald-900 border-emerald-200 hover:bg-emerald-100 hover:text-emerald-900"
      >
        <BarChart3 className="h-4 w-4" />
        Stats annuelles
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-6xl">
          <DialogHeader>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="icon"
                className="h-8 w-8"
                aria-label="Année précédente"
                onClick={() => setYear((y) => y - 1)}
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <DialogTitle className="tabular-nums">
                Statistiques {year}
              </DialogTitle>
              <Button
                variant="outline"
                size="icon"
                className="h-8 w-8"
                aria-label="Année suivante"
                onClick={() => setYear((y) => y + 1)}
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
            <DialogDescription>
              Totaux et moyennes de chaque mois, et cumul sur l&apos;année.
            </DialogDescription>
          </DialogHeader>

          <Tabs
            className="min-w-0"
            value={tab}
            onValueChange={(v) => setTab(v as TabKey)}
          >
            <TabsList>
              <TabsTrigger value="running" className="gap-1.5">
                <Footprints className="h-4 w-4" />
                Course à pied
              </TabsTrigger>
              <TabsTrigger value="strength" className="gap-1.5">
                <Dumbbell className="h-4 w-4" />
                Renforcement
              </TabsTrigger>
            </TabsList>

            {error ? (
              <p className="pt-4 text-sm text-destructive" role="alert">
                {error}
              </p>
            ) : !data ? (
              <div className="flex h-40 items-center justify-center text-muted-foreground">
                <Loader2 className="h-5 w-5 animate-spin" />
              </div>
            ) : (
              <>
                <TabsContent value="running">
                  {data.running.total.sessionCount === 0 ? (
                    <Empty>Aucune sortie course en {year}.</Empty>
                  ) : (
                    <StatsPanel
                      months={data.running.months}
                      total={data.running.total}
                      metrics={RUNNING_METRICS}
                      theme={RUNNING_THEME}
                      highlightMonth={highlightMonth}
                    />
                  )}
                </TabsContent>
                <TabsContent value="strength">
                  {data.strength.total.sessionCount === 0 ? (
                    <Empty>Aucune séance de renforcement en {year}.</Empty>
                  ) : (
                    <StatsPanel
                      months={data.strength.months}
                      total={data.strength.total}
                      metrics={STRENGTH_METRICS}
                      theme={STRENGTH_THEME}
                      highlightMonth={highlightMonth}
                      below={<FocusBreakdown total={data.strength.total} />}
                    />
                  )}
                </TabsContent>
              </>
            )}
          </Tabs>
        </DialogContent>
      </Dialog>
    </>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return (
    <p className="py-10 text-center text-sm italic text-muted-foreground">
      {children}
    </p>
  );
}
