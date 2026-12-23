import { ArrowLeft, ExternalLink } from "lucide-react";
import { Link, useParams } from "react-router-dom";

import { RunPanel } from "@/components/workflow/RunPanel";
import { RunStatusBadge } from "@/components/workflow/RunStatusBadge";
import { useRunPolling } from "@/hooks/useRunPolling";
import { workflowMeta } from "@/lib/workflows";

/** Generic run inspector: GET /runs/{id} for any workflow. */
export function RunPage() {
  const { runId } = useParams<{ runId: string }>();
  const { run, error } = useRunPolling(runId ?? null);

  const meta = run ? workflowMeta(run.workflow) : null;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <Link
          to="/"
          className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-white/60 transition hover:border-white/25 hover:text-white"
        >
          <ArrowLeft className="size-3.5" />
          Dashboard
        </Link>

        {run && meta && (
          <>
            <Link
              to={meta.path}
              className="flex items-center gap-1.5 text-sm text-white/60 transition hover:text-white"
            >
              <meta.icon className="size-4 text-indigo-300" />
              {meta.title}
              <ExternalLink className="size-3 text-white/30" />
            </Link>
            <div className="ml-auto">
              <RunStatusBadge status={run.status} />
            </div>
          </>
        )}
      </div>

      <div>
        <h1 className="text-xl font-semibold tracking-tight text-white">
          Run detail
        </h1>
        <p className="font-mono text-xs text-white/40">{runId ?? "missing run id"}</p>
      </div>

      <RunPanel run={run} error={error} />
    </div>
  );
}
