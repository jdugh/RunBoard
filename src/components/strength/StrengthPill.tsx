"use client";

import { useState, useTransition } from "react";
import { Dumbbell, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { deleteStrengthSession } from "@/app/strength-actions";
import { formatDurationCompact, sessionDurationMinutes } from "@/lib/duration";
import { strengthFocusesLabel } from "@/lib/format";
import type { StrengthSessionDTO } from "@/server/strength";
import type { StrengthFocus } from "@/server/validation";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { StrengthForm } from "./StrengthForm";

interface StrengthPillProps {
  session: StrengthSessionDTO;
}

export function StrengthPill({ session }: StrengthPillProps) {
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  const label = strengthFocusesLabel(
    session.focuses,
    session.customFocus,
    true,
  );
  const fullLabel = strengthFocusesLabel(session.focuses, session.customFocus);
  const duration = formatDurationCompact(
    sessionDurationMinutes(session.startTime, session.endTime),
  );

  const onDelete = () => {
    startTransition(async () => {
      const result = await deleteStrengthSession(session.id);
      if (result.ok) {
        toast.success("Séance supprimée");
        setDeleteOpen(false);
      } else {
        toast.error(result.error ?? "Échec de la suppression");
      }
    });
  };

  return (
    <>
      <div
        className="rounded border border-violet-200 bg-violet-100 px-1.5 py-1 text-[11px] leading-tight text-violet-900"
        title={[fullLabel, session.comment].filter(Boolean).join("\n")}
      >
        {/* Zones get the whole first line (they can be several); duration
            moves to the second line, next to the effort. */}
        <div className="flex items-start gap-1">
          <div className="flex min-w-0 flex-1 items-center gap-1 font-semibold">
            <Dumbbell className="h-3 w-3 shrink-0" aria-label="Renforcement" />
            <span className="truncate">{label}</span>
          </div>
          <div className="-mr-1 -mt-0.5 flex shrink-0 justify-end gap-0.5">
            <button
              type="button"
              onClick={() => setEditOpen(true)}
              className="rounded p-0.5 hover:bg-black/10"
              aria-label="Éditer"
            >
              <Pencil className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={() => setDeleteOpen(true)}
              className="rounded p-0.5 hover:bg-black/10"
              aria-label="Supprimer"
            >
              <Trash2 className="h-3 w-3" />
            </button>
          </div>
        </div>
        <div className="flex items-baseline justify-between gap-1 text-[10px] opacity-90">
          <span className="tabular-nums" title={`Durée : ${duration}`}>
            {duration}
          </span>
          {session.rpe !== null && (
            <span
              className="tabular-nums"
              title={`Intensité ressentie : ${session.rpe}/10`}
            >
              RPE {session.rpe}/10
            </span>
          )}
        </div>
      </div>

      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Modifier la séance de renfo</DialogTitle>
          </DialogHeader>
          <StrengthForm
            mode="edit"
            initial={{
              id: session.id,
              date: session.dayKey,
              startTime: session.startTime,
              endTime: session.endTime,
              focuses: session.focuses as StrengthFocus[],
              customFocus: session.customFocus,
              rpe: session.rpe,
              comment: session.comment,
            }}
            onSuccess={() => setEditOpen(false)}
            onCancel={() => setEditOpen(false)}
          />
        </DialogContent>
      </Dialog>

      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Supprimer cette séance de renfo ?</AlertDialogTitle>
            <AlertDialogDescription>
              Cette action est définitive et ne peut pas être annulée.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isPending}>Annuler</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                onDelete();
              }}
              disabled={isPending}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {isPending ? "Suppression…" : "Supprimer"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
