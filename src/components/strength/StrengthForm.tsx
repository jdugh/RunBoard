"use client";

import { useEffect, useState, useTransition } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";

import {
  createStrengthSession,
  updateStrengthSession,
} from "@/app/strength-actions";
import { formatDayLong } from "@/lib/date";
import {
  formatDurationFromMinutes,
  isValidTime,
  sessionDurationMinutes,
} from "@/lib/duration";
import { STRENGTH_FOCUS_LABELS } from "@/lib/format";
import { cn } from "@/lib/utils";
import {
  STRENGTH_FOCUSES,
  strengthInputSchema,
  type StrengthFocus,
} from "@/server/validation";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export interface StrengthInitialValues {
  id?: string;
  date: string;
  startTime?: string;
  endTime?: string;
  focuses?: StrengthFocus[];
  customFocus?: string | null;
  rpe?: number | null;
  comment?: string | null;
}

interface StrengthFormProps {
  initial: StrengthInitialValues;
  mode: "create" | "edit";
  onSuccess: () => void;
  onCancel: () => void;
}

type FormValues = {
  date: string;
  startTime: string;
  endTime: string;
  focuses: StrengthFocus[];
  customFocus: string;
  rpe: string;
  comment: string;
};

function toFormDefaults(initial: StrengthInitialValues): FormValues {
  return {
    date: initial.date,
    startTime: initial.startTime ?? "",
    endTime: initial.endTime ?? "",
    focuses: initial.focuses ?? [],
    customFocus: initial.customFocus ?? "",
    rpe: initial.rpe == null ? "" : String(initial.rpe),
    comment: initial.comment ?? "",
  };
}

const RPE_VALUES = Array.from({ length: 10 }, (_, i) => i + 1);

export function StrengthForm({
  initial,
  mode,
  onSuccess,
  onCancel,
}: StrengthFormProps) {
  const [isPending, startTransition] = useTransition();
  const [submitError, setSubmitError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    control,
    watch,
    setError,
    reset,
    formState: { errors },
  } = useForm<FormValues>({
    defaultValues: toFormDefaults(initial),
    resolver: zodResolver(strengthInputSchema),
  });

  useEffect(() => {
    reset(toFormDefaults(initial));
  }, [initial, reset]);

  const focuses = watch("focuses");
  const startTime = watch("startTime");
  const endTime = watch("endTime");
  const duration =
    isValidTime(startTime) && isValidTime(endTime) && startTime !== endTime
      ? sessionDurationMinutes(startTime, endTime)
      : null;

  const onSubmit = handleSubmit((values) => {
    setSubmitError(null);
    startTransition(async () => {
      const result =
        mode === "edit" && initial.id
          ? await updateStrengthSession(initial.id, values)
          : await createStrengthSession(values);

      if (result.ok) {
        toast.success(
          mode === "edit" ? "Séance modifiée" : "Séance de renfo ajoutée",
        );
        onSuccess();
        return;
      }
      if (result.fieldErrors) {
        for (const [path, message] of Object.entries(result.fieldErrors)) {
          setError(path as keyof FormValues, { type: "server", message });
        }
      }
      setSubmitError(result.error ?? "Veuillez corriger les erreurs.");
    });
  });

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="space-y-1.5">
        <Label>Date de la séance</Label>
        <p className="text-sm capitalize text-muted-foreground">
          {formatDayLong(initial.date)}
        </p>
        <input type="hidden" {...register("date")} />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Field label="Heure de début" error={errors.startTime?.message}>
          <Input type="time" {...register("startTime")} />
        </Field>
        <Field label="Heure de fin" error={errors.endTime?.message}>
          <Input type="time" {...register("endTime")} />
        </Field>
      </div>
      {duration !== null && (
        <p className="-mt-2 text-xs text-muted-foreground">
          Durée : {formatDurationFromMinutes(duration)}
        </p>
      )}

      <Field
        label="Zones travaillées (une ou plusieurs)"
        error={errors.focuses?.message}
      >
        <Controller
          control={control}
          name="focuses"
          render={({ field }) => (
            <div role="group" className="flex flex-wrap gap-1.5">
              {STRENGTH_FOCUSES.map((f) => {
                const isOn = field.value.includes(f);
                return (
                  <button
                    key={f}
                    type="button"
                    aria-pressed={isOn}
                    onClick={() =>
                      field.onChange(
                        isOn
                          ? field.value.filter((v) => v !== f)
                          : [...field.value, f],
                      )
                    }
                    className={cn(
                      "rounded-full border px-3 py-1 text-sm transition-colors",
                      isOn
                        ? "border-violet-600 bg-violet-600 text-white"
                        : "hover:bg-accent",
                    )}
                  >
                    {STRENGTH_FOCUS_LABELS[f]}
                  </button>
                );
              })}
            </div>
          )}
        />
      </Field>

      {focuses.includes("AUTRE") && (
        <Field label="Autre zone travaillée" error={errors.customFocus?.message}>
          <Input {...register("customFocus")} />
        </Field>
      )}

      <Field
        label="Intensité ressentie (facultatif)"
        error={errors.rpe?.message}
      >
        <Controller
          control={control}
          name="rpe"
          render={({ field }) => (
            <div className="flex flex-col gap-1">
              <div
                role="radiogroup"
                aria-label="Intensité ressentie de 1 à 10"
                className="grid grid-cols-10 gap-1"
              >
                {RPE_VALUES.map((v) => {
                  const isOn = field.value === String(v);
                  return (
                    <button
                      key={v}
                      type="button"
                      role="radio"
                      aria-checked={isOn}
                      // Clicking the selected value again clears it.
                      onClick={() => field.onChange(isOn ? "" : String(v))}
                      className={cn(
                        "h-8 rounded border text-sm tabular-nums transition-colors",
                        isOn
                          ? "border-violet-600 bg-violet-600 text-white"
                          : "hover:bg-accent",
                      )}
                    >
                      {v}
                    </button>
                  );
                })}
              </div>
              <div className="flex justify-between text-[11px] text-muted-foreground">
                <span>Très facile</span>
                <span>Maximal</span>
              </div>
            </div>
          )}
        />
      </Field>

      <Field label="Commentaire (facultatif)" error={errors.comment?.message}>
        <Textarea
          rows={4}
          placeholder={"Ex. : 3 × 12 squats 20 kg, 4 × 45 s gainage…"}
          {...register("comment")}
        />
      </Field>

      {submitError && <p className="text-sm text-destructive">{submitError}</p>}

      <div className="flex justify-end gap-2 pt-2">
        <Button
          type="button"
          variant="outline"
          onClick={onCancel}
          disabled={isPending}
        >
          Annuler
        </Button>
        <Button type="submit" disabled={isPending}>
          {isPending ? "Enregistrement…" : "Enregistrer"}
        </Button>
      </div>
    </form>
  );
}

function Field({
  label,
  error,
  children,
}: {
  label: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      {children}
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}
