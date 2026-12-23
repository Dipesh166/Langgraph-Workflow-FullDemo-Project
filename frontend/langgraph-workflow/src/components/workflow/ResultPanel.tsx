import { GitBranch, ShieldCheck } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { CodeBlock } from "@/components/workflow/CodeBlock";
import { cn } from "@/lib/utils";
import type {
  ConditionalState,
  HumanState,
  IterativeState,
  ParallelState,
  RunView,
  SequentialState,
} from "@/types/api";

const SCORE_LABELS: Record<string, string> = {
  toxicity: "Toxicity",
  copyright_risk: "Copyright risk",
  cultural_sensitivity: "Cultural sensitivity",
};

function scoreTone(score: number): string {
  if (score < 30) return "bg-emerald-400";
  if (score < 60) return "bg-amber-400";
  return "bg-red-400";
}

function Section({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <p className="text-[11px] font-medium tracking-wide text-white/45 uppercase">
        {label}
      </p>
      {children}
    </div>
  );
}

function MetaChip({ label, value }: { label: string; value: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-xs text-white/70">
      <span className="text-white/40">{label}</span>
      <span className="font-medium text-white">{value}</span>
    </span>
  );
}

function ScoreBars({ scores }: { scores: Record<string, number> }) {
  return (
    <div className="space-y-3 rounded-xl border border-white/10 bg-white/[0.02] p-4">
      <div className="flex items-center gap-2 text-xs font-medium text-white/60">
        <ShieldCheck className="size-3.5 text-emerald-300" />
        Safety scores — lower is safer
      </div>
      {Object.entries(scores).map(([key, value]) => (
        <div key={key} className="space-y-1">
          <div className="flex items-center justify-between text-xs">
            <span className="text-white/70">{SCORE_LABELS[key] ?? key}</span>
            <span className="font-mono font-semibold text-white">
              {value}
              <span className="text-white/40">/100</span>
            </span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-white/10">
            <div
              className={cn("h-full rounded-full transition-all", scoreTone(value))}
              style={{ width: `${Math.max(2, Math.min(100, value))}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

function PrettyJson({ value }: { value: unknown }) {
  return (
    <details className="group">
      <summary className="cursor-pointer list-none text-xs text-white/40 transition hover:text-white/70">
        ▸ Raw state JSON
      </summary>
      <pre className="mt-2 max-h-64 overflow-auto rounded-xl border border-white/10 bg-black/30 p-3 font-mono text-[12px] text-white/70">
        {JSON.stringify(value, null, 2)}
      </pre>
    </details>
  );
}

/** Renders a completed run's state, tailored per workflow. */
export function ResultPanel({ run }: { run: RunView }) {
  if (run.status !== "completed") return null;

  const state = run.state;

  let body: React.ReactNode = null;

  if (run.workflow === "sequential") {
    const s = state as SequentialState;
    body = (
      <div className="space-y-4">
        {s.edited_text && (
          <Section label="Edited text">
            <CodeBlock content={s.edited_text} title="edit" />
          </Section>
        )}
        {s.script_txt && (
          <Section label="Narration script">
            <CodeBlock content={s.script_txt} title="script" />
          </Section>
        )}
      </div>
    );
  } else if (run.workflow === "parallel") {
    const s = state as ParallelState;
    body = (
      <div className="space-y-4">
        {s.safety_score && <ScoreBars scores={s.safety_score} />}
        {s.raw_text && (
          <Section label="Analysed text">
            <CodeBlock content={s.raw_text} title="input" maxHeight="max-h-40" />
          </Section>
        )}
      </div>
    );
  } else if (run.workflow === "conditional") {
    const s = state as ConditionalState;
    body = (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <Badge
            variant="outline"
            className="gap-1.5 border-violet-400/30 bg-violet-400/10 text-violet-200"
          >
            <GitBranch className="size-3" />
            {s.branch ?? "unknown branch"}
          </Badge>
          {s.query_type && <MetaChip label="classified as" value={s.query_type} />}
          {s.programme && <MetaChip label="programme" value={s.programme} />}
        </div>
        {s.answer && (
          <Section label="Answer">
            <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4 text-sm leading-relaxed whitespace-pre-wrap text-white/85">
              {s.answer}
            </div>
          </Section>
        )}
        {s.retrieved_context ? (
          <details className="group">
            <summary className="cursor-pointer list-none text-xs text-white/40 transition hover:text-white/70">
              ▸ Retrieved context ({s.retrieved_context.length} chars)
            </summary>
            <pre className="mt-2 max-h-56 overflow-auto rounded-xl border border-white/10 bg-black/30 p-3 font-mono text-[12px] leading-relaxed whitespace-pre-wrap text-white/60">
              {s.retrieved_context}
            </pre>
          </details>
        ) : (
          <p className="text-xs text-white/35">
            No retrieval — answered directly from the model.
          </p>
        )}
      </div>
    );
  } else if (run.workflow === "iterative") {
    const s = state as IterativeState;
    body = (
      <div className="space-y-4">
        <div className="flex flex-wrap gap-2">
          <MetaChip label="attempts" value={String(s.attempt ?? "-")} />
          <MetaChip
            label="reviewer"
            value={s.is_approved ? "approved" : "rejected"}
          />
        </div>
        {s.review_feedback && (
          <Section label="Last review feedback">
            <div className="rounded-xl border border-amber-400/20 bg-amber-400/5 p-3 text-sm text-amber-100/90">
              {s.review_feedback}
            </div>
          </Section>
        )}
        {(s.final_post || s.draft) && (
          <Section label={s.final_post ? "Final post" : "Draft"}>
            <CodeBlock content={s.final_post ?? s.draft ?? ""} title="post" />
          </Section>
        )}
      </div>
    );
  } else if (run.workflow === "human") {
    const s = state as HumanState;
    body = (
      <div className="space-y-4">
        <div className="flex flex-wrap gap-2">
          <MetaChip label="verdict" value={s.verdict ?? "-"} />
          <MetaChip label="attempt" value={String(s.attempt ?? "-")} />
        </div>
        {s.review_feedback && (
          <Section label="Your feedback">
            <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3 text-sm text-white/75">
              {s.review_feedback}
            </div>
          </Section>
        )}
        {(s.final_post || s.draft) && (
          <Section label={s.final_post ? "Approved post" : "Draft"}>
            <CodeBlock content={s.final_post ?? s.draft ?? ""} title="post" />
          </Section>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {body}
      <PrettyJson value={state} />
    </div>
  );
}
