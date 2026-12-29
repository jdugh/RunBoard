"use client";

import { useMemo, useState } from "react";
import { Dumbbell, Footprints, Plus } from "lucide-react";

import { cn } from "@/lib/utils";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { SessionForm } from "@/components/session-form/SessionForm";
import { StrengthForm } from "@/components/strength/StrengthForm";

interface AddSessionButtonProps {
  dayKey: string;
}

type Kind = "run" | "strength";

const KINDS: { value: Kind; label: string; icon: typeof Plus }[] = [
  { value: "run", label: "Course à pied", icon: Footprints },
  { value: "strength", label: "Renforcement", icon: Dumbbell },
];

// "+" on a day cell: one entry point for both kinds of session, picked with a
// toggle at the top of the dialog (running by default).
export function AddSessionButton({ dayKey }: AddSessionButtonProps) {
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<Kind>("run");
  const close = () => setOpen(false);
  // Stable reference: the forms reset themselves whenever `initial` changes.
  const initial = useMemo(() => ({ date: dayKey }), [dayKey]);

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setKind("run");
          setOpen(true);
        }}
        className="inline-flex h-5 w-5 items-center justify-center rounded text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
        aria-label="Ajouter une séance"
      >
        <Plus className="h-3.5 w-3.5" />
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Ajouter une séance</DialogTitle>
          </DialogHeader>

          <div
            role="radiogroup"
            aria-label="Type de séance"
            className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1"
          >
            {KINDS.map(({ value, label, icon: Icon }) => {
              const isOn = kind === value;
              return (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={isOn}
                  onClick={() => setKind(value)}
                  className={cn(
                    "inline-flex items-center justify-center gap-2 rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
                    isOn
                      ? value === "strength"
                        ? "bg-white text-violet-800 shadow-sm"
                        : "bg-white text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  <Icon className="h-4 w-4" />
                  {label}
                </button>
              );
            })}
          </div>

          {kind === "run" ? (
            <SessionForm
              initial={initial}
              mode="create"
              onSuccess={close}
              onCancel={close}
            />
          ) : (
            <StrengthForm
              initial={initial}
              mode="create"
              onSuccess={close}
              onCancel={close}
            />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
