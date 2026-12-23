import { ErrorAlert } from "@/components/workflow/ErrorAlert";
import { ResultPanel } from "@/components/workflow/ResultPanel";
import { RunStatusBadge } from "@/components/workflow/RunStatusBadge";
import { RunStepper } from "@/components/workflow/RunStepper";
import type { ApiError } from "@/lib/api";
import type { RunView } from "@/types/api";

interface Props {
  run: RunView | null;
  error?: ApiError | null;
}

/** Status header + stepper + error + result — the right-hand panel of every run. */
export function RunPanel({ run, error }: Props) {
  if (!run) {
    if (error) return <ErrorAlert error={error} title="Could not load run" />;
    return (
      <div className="flex min-h-48 flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-white/15 bg-white/[0.015] p-8 text-center">
        <div className="flex size-12 items-center justify-center rounded-full bg-white/5 text-2xl">
          🧪
        </div>
        <p className="text-sm text-white/50">
          Results will appear here once the graph finishes.
        </p>
        <p className="text-xs text-white/30">
          Runs are background jobs — this panel polls GET /runs/&#123;id&#125; every
          1.5s.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5 rounded-2xl border border-white/10 bg-white/[0.02] p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="text-xs font-medium text-white/50">Run</span>
          <code className="rounded bg-white/5 px-1.5 py-0.5 font-mono text-[11px] text-white/70">
            {run.run_id.slice(0, 12)}…
          </code>
          <button
            type="button"
            title="Copy run id"
            onClick={() => void navigator.clipboard?.writeText(run.run_id)}
            className="text-[11px] text-white/35 transition hover:text-white/70"
          >
            copy
          </button>
        </div>
        <RunStatusBadge status={run.status} />
      </div>

      <RunStepper status={run.status} workflow={run.workflow} />

      {run.error && (
        <ErrorAlert
          error={new Error(run.error)}
          title="The workflow reported an error"
        />
      )}
      {error && <ErrorAlert error={error} title="Polling error" />}

      <ResultPanel run={run} />
    </div>
  );
}
