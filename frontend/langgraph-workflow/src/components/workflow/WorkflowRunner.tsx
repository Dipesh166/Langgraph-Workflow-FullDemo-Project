import { Loader2, Play, Sparkles } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ErrorAlert } from "@/components/workflow/ErrorAlert";
import { RunPanel } from "@/components/workflow/RunPanel";
import { toApiError, type ApiError } from "@/lib/api";
import { pushRecentRun } from "@/lib/history";
import { cn } from "@/lib/utils";
import type { WorkflowMeta } from "@/lib/workflows";
import { useRunPolling } from "@/hooks/useRunPolling";
import type { RunQueued } from "@/types/api";

export interface FieldSpec {
  name: string;
  label: string;
  placeholder: string;
  kind: "input" | "textarea";
  maxLength: number;
  rows?: number;
  hint?: string;
}

interface Props {
  meta: WorkflowMeta;
  fields: FieldSpec[];
  submit: (values: Record<string, string>) => Promise<RunQueued>;
  /** Extra controls rendered above the submit button (e.g. suggestion chips). */
  beforeSubmit?: (ctx: {
    values: Record<string, string>;
    setValue: (name: string, value: string) => void;
  }) => ReactNode;
  initialValues?: Record<string, string>;
  submitLabel?: string;
}

/**
 * Shared shape of the four plain workflows:
 * form -> 202 accepted -> poll GET /runs/{id} -> result panel.
 */
export function WorkflowRunner({
  meta,
  fields,
  submit,
  beforeSubmit,
  initialValues,
  submitLabel = "Run workflow",
}: Props) {
  const [values, setValues] = useState<Record<string, string>>(() => {
    const base = Object.fromEntries(
      fields.map((field) => [field.name, initialValues?.[field.name] ?? ""]),
    );
    return base;
  });
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<ApiError | null>(null);
  const [runId, setRunId] = useState<string | null>(null);
  const { run, error: pollError } = useRunPolling(runId);
  const handledRef = useRef("");

  // one toast per terminal transition
  useEffect(() => {
    if (!run) return;
    const key = `${run.run_id}:${run.status}`;
    if (handledRef.current === key) return;
    if (run.status === "completed") {
      handledRef.current = key;
      toast.success(`${meta.title} completed`, {
        description: "Results are ready in the panel.",
      });
    } else if (run.status === "failed") {
      handledRef.current = key;
      toast.error(`${meta.title} failed`, {
        description: run.error ?? "See the run panel for details.",
      });
    }
  }, [run, meta.title]);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setFormError(null);

    for (const field of fields) {
      const value = (values[field.name] ?? "").trim();
      if (!value) {
        setFormError(
          toApiError(new Error(`${field.label} is required.`)),
        );
        return;
      }
      if (value.length > field.maxLength) {
        setFormError(
          toApiError(
            new Error(
              `${field.label} must be at most ${field.maxLength} characters.`,
            ),
          ),
        );
        return;
      }
    }

    setSubmitting(true);
    try {
      const accepted = await submit(
        Object.fromEntries(
          Object.entries(values).map(([key, value]) => [key, value.trim()]),
        ),
      );
      handledRef.current = "";
      setRunId(accepted.run_id);
      pushRecentRun({
        runId: accepted.run_id,
        workflow: accepted.workflow,
        label:
          (values[fields[0].name] ?? "").trim().slice(0, 60) ||
          meta.title,
        createdAt: Date.now(),
      });
    } catch (err) {
      setFormError(toApiError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const icon = <meta.icon className="size-4" />;

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,420px)_minmax(0,1fr)]">
      {/* input */}
      <form onSubmit={handleSubmit} className="space-y-5 self-start">
        <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-5 space-y-4">
          <div className="flex items-center gap-3">
            <span
              className={cn(
                "flex size-9 items-center justify-center rounded-lg bg-gradient-to-br text-white",
                meta.gradient,
              )}
            >
              {icon}
            </span>
            <div>
              <h2 className="text-sm font-semibold text-white">Input</h2>
              <p className="text-xs text-white/40">{meta.endpoint}</p>
            </div>
          </div>

          {fields.map((field) => (
            <div key={field.name} className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor={field.name} className="text-white/70">
                  {field.label}
                </Label>
                <span className="font-mono text-[10px] text-white/30">
                  {(values[field.name] ?? "").length}/{field.maxLength}
                </span>
              </div>
              {field.kind === "textarea" ? (
                <Textarea
                  id={field.name}
                  rows={field.rows ?? 8}
                  maxLength={field.maxLength}
                  placeholder={field.placeholder}
                  value={values[field.name] ?? ""}
                  onChange={(event) =>
                    setValues((prev) => ({
                      ...prev,
                      [field.name]: event.target.value,
                    }))
                  }
                  className="resize-y bg-black/25 text-sm leading-relaxed placeholder:text-white/25"
                />
              ) : (
                <Input
                  id={field.name}
                  maxLength={field.maxLength}
                  placeholder={field.placeholder}
                  value={values[field.name] ?? ""}
                  onChange={(event) =>
                    setValues((prev) => ({
                      ...prev,
                      [field.name]: event.target.value,
                    }))
                  }
                  className="bg-black/25 placeholder:text-white/25"
                />
              )}
              {field.hint && (
                <p className="text-[11px] text-white/35">{field.hint}</p>
              )}
            </div>
          ))}

          {beforeSubmit?.({
            values,
            setValue: (name, value) =>
              setValues((prev) => ({ ...prev, [name]: value })),
          })}

          <ErrorAlert error={formError} title="Check your input" />

          <Button
            type="submit"
            disabled={submitting}
            className="w-full gap-2"
            size="lg"
          >
            {submitting ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Play className="size-4" />
            )}
            {submitting ? "Queueing…" : submitLabel}
          </Button>

          <p className="flex items-center gap-1.5 text-[11px] text-white/35">
            <Sparkles className="size-3 text-indigo-300/70" />
            Returns 202 immediately — the run executes on the GPU worker.
          </p>
        </div>
      </form>

      {/* output */}
      <div className="min-w-0">
        <RunPanel run={run} error={pollError} />
      </div>
    </div>
  );
}
