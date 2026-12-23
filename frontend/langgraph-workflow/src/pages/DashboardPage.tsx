import { ArrowRight, Clock, History, Sparkles } from "lucide-react";
import { Link } from "react-router-dom";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { WorkflowCard } from "@/components/workflow/WorkflowCard";
import { useHealth } from "@/hooks/useHealth";
import { listRecentRuns } from "@/lib/history";
import { WORKFLOWS, workflowMeta } from "@/lib/workflows";

function timeAgo(timestamp: number): string {
  const seconds = Math.max(1, Math.round((Date.now() - timestamp) / 1000));
  if (seconds < 60) return `${seconds}s ago`;
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  return `${Math.round(minutes / 60)}h ago`;
}

export function DashboardPage() {
  const { health, error } = useHealth();
  const recent = listRecentRuns();

  const statusLabel = !health
    ? error
      ? "Backend offline"
      : "Connecting…"
    : health.model_loaded
      ? "Model ready"
      : "Model loading…";

  return (
    <div className="space-y-8">
      {/* hero */}
      <section className="relative overflow-hidden rounded-3xl border border-white/10 bg-white/[0.02] px-6 py-10 sm:px-10">
        <div className="pointer-events-none absolute -top-24 -right-16 size-72 rounded-full bg-indigo-600/25 blur-[100px]" />
        <div className="pointer-events-none absolute -bottom-24 -left-16 size-72 rounded-full bg-fuchsia-600/15 blur-[100px]" />

        <div className="relative max-w-3xl space-y-4">
          <Badge
            variant="outline"
            className="border-indigo-400/30 bg-indigo-400/10 text-indigo-200"
          >
            <Sparkles className="size-3" />
            LangGraph 1.2.25 · Qwen2.5-1.5B · FastAPI
          </Badge>
          <h1 className="text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
            Five graphs. One{" "}
            <span className="text-gradient">run engine</span>. Zero blocking
            endpoints.
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-white/50 sm:text-base">
            Every workflow is a background job: POST returns{" "}
            <code className="rounded bg-white/10 px-1 py-0.5 font-mono text-[13px] text-indigo-200">
              202
            </code>{" "}
            and the UI polls{" "}
            <code className="rounded bg-white/10 px-1 py-0.5 font-mono text-[13px] text-indigo-200">
              /runs/&#123;id&#125;
            </code>{" "}
            until the GPU worker finishes — with a true interrupt for human
            review.
          </p>

          <div className="flex flex-wrap gap-2 pt-1">
            <span className="flex items-center gap-1.5 rounded-full border border-white/10 bg-black/30 px-3 py-1 text-xs text-white/60">
              <span
                className={`size-1.5 rounded-full ${
                  error ? "bg-red-400" : health?.model_loaded ? "bg-emerald-400" : "bg-amber-400 animate-pulse"
                }`}
              />
              {statusLabel}
            </span>
            <span className="flex items-center gap-1.5 rounded-full border border-white/10 bg-black/30 px-3 py-1 text-xs text-white/60">
              <Clock className="size-3 text-white/40" />
              writer runs ≈ 40–60s · RAG ≈ 12s
            </span>
          </div>
        </div>
      </section>

      {/* workflow grid */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold tracking-widest text-white/40 uppercase">
            Choose a workflow
          </h2>
          <span className="text-xs text-white/30">{WORKFLOWS.length} graphs</span>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {WORKFLOWS.map((meta) => (
            <WorkflowCard key={meta.name} meta={meta} />
          ))}
        </div>
      </section>

      {/* recent runs */}
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <History className="size-3.5 text-white/40" />
          <h2 className="text-sm font-semibold tracking-widest text-white/40 uppercase">
            Recent runs
          </h2>
        </div>

        {recent.length === 0 ? (
          <Card className="border-dashed border-white/15 bg-white/[0.015]">
            <CardContent className="flex flex-col items-center gap-2 py-8 text-center">
              <p className="text-sm text-white/45">No runs yet from this browser.</p>
              <p className="text-xs text-white/30">
                Launch any workflow above — history is kept locally.
              </p>
            </CardContent>
          </Card>
        ) : (
          <ul className="space-y-2">
            {recent.map((entry) => {
              const meta = workflowMeta(entry.workflow);
              const Icon = meta.icon;
              return (
                <li key={entry.runId}>
                  <Link
                    to={`/runs/${entry.runId}`}
                    className="group flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.02] px-4 py-3 transition hover:border-white/25 hover:bg-white/[0.05]"
                  >
                    <span
                      className={`flex size-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br text-white ${meta.gradient}`}
                    >
                      <Icon className="size-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-white">
                        {entry.label || meta.title}
                      </p>
                      <p className="truncate font-mono text-[11px] text-white/35">
                        {meta.title} · {entry.runId.slice(0, 16)}…
                      </p>
                    </div>
                    <span className="text-xs text-white/30">
                      {timeAgo(entry.createdAt)}
                    </span>
                    <ArrowRight className="size-4 text-white/25 transition group-hover:translate-x-1 group-hover:text-white/70" />
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
