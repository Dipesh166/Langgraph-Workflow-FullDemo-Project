import { Check, Loader2 } from "lucide-react";

import { cn } from "@/lib/utils";
import type { RunStatus, WorkflowName } from "@/types/api";

interface Props {
  status: RunStatus;
  workflow: WorkflowName;
}

/** Queued → Running → (Waiting for you) → Completed, rendered as a stepper. */
export function RunStepper({ status, workflow }: Props) {
  if (status === "failed") {
    return (
      <div className="flex items-center gap-2 text-sm text-red-300">
        <span className="flex size-6 items-center justify-center rounded-full border border-red-400/40 bg-red-400/10 text-xs font-bold">
          !
        </span>
        Run failed — see the error below
      </div>
    );
  }

  const steps: { key: RunStatus; label: string }[] = [
    { key: "queued", label: "Queued" },
    { key: "running", label: "Running" },
  ];
  if (workflow === "human") {
    steps.push({ key: "waiting_for_human", label: "Your review" });
  }
  steps.push({ key: "completed", label: "Completed" });

  const currentIndex = steps.findIndex((step) => step.key === status);

  return (
    <ol className="flex flex-wrap items-center gap-x-1 gap-y-2">
      {steps.map((step, index) => {
        const done = index < currentIndex;
        const active = index === currentIndex;
        return (
          <li key={step.key} className="flex items-center gap-1.5">
            <span
              className={cn(
                "flex size-6 items-center justify-center rounded-full border text-[11px] font-semibold transition-colors",
                done &&
                  "border-emerald-400/40 bg-emerald-400/15 text-emerald-300",
                active &&
                  "border-sky-400/50 bg-sky-400/15 text-sky-300 shadow-[0_0_12px_rgba(56,189,248,0.35)]",
                !done &&
                  !active &&
                  "border-white/15 bg-white/5 text-white/40",
              )}
            >
              {done ? (
                <Check className="size-3.5" />
              ) : active ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                index + 1
              )}
            </span>
            <span
              className={cn(
                "text-xs font-medium",
                done && "text-emerald-300/90",
                active && "text-sky-300",
                !done && !active && "text-white/40",
              )}
            >
              {step.label}
            </span>
            {index < steps.length - 1 && (
              <span
                className={cn(
                  "mx-1 h-px w-6 sm:w-10",
                  done ? "bg-emerald-400/40" : "bg-white/10",
                )}
              />
            )}
          </li>
        );
      })}
    </ol>
  );
}
