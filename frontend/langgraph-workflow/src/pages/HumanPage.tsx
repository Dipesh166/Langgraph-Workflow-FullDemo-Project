import {
  ArrowRight,
  Check,
  Loader2,
  RotateCcw,
  Send,
  ThumbsDown,
  ThumbsUp,
  X,
} from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { CodeBlock } from "@/components/workflow/CodeBlock";
import { ErrorAlert } from "@/components/workflow/ErrorAlert";
import { PageIntro } from "@/components/workflow/PageIntro";
import { RunStepper } from "@/components/workflow/RunStepper";
import { api, toApiError, type ApiError } from "@/lib/api";
import { pushRecentRun } from "@/lib/history";
import { cn } from "@/lib/utils";
import { workflowMeta } from "@/lib/workflows";
import { useRunPolling } from "@/hooks/useRunPolling";
import type { InterruptPayload } from "@/types/api";

const meta = workflowMeta("human");
const MAX_ATTEMPTS = 3;

interface TimelineEntry {
  attempt: number;
  draft: string;
  feedback: string;
  verdict: "approved" | "rejected";
}

/** Seconds counter for the blocking (~40-60s) GPU calls. */
function useElapsed(startedAt: number | null, active: boolean) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!active || startedAt === null) return;
    const id = window.setInterval(() => setNow(Date.now()), 1_000);
    return () => window.clearInterval(id);
  }, [active, startedAt]);

  if (startedAt === null || !active) return 0;
  return Math.max(0, Math.floor((now - startedAt) / 1_000));
}

export function HumanPage() {
  const [topic, setTopic] = useState("");
  const [createBusy, setCreateBusy] = useState(false);
  const [createError, setCreateError] = useState<ApiError | null>(null);

  const [runId, setRunId] = useState<string | null>(null);
  const [interrupt, setInterrupt] = useState<InterruptPayload | null>(null);
  const [timeline, setTimeline] = useState<TimelineEntry[]>([]);

  const [reviewBusy, setReviewBusy] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [reviewError, setReviewError] = useState<ApiError | null>(null);
  const [startedAt, setStartedAt] = useState<number | null>(null);

  const { run, error: pollError } = useRunPolling(runId);
  const busy = createBusy || reviewBusy;
  const elapsed = useElapsed(startedAt, busy);
  const finalisedRef = useRef(false);

  const wordCount = feedback.trim()
    ? feedback.trim().split(/\s+/).filter(Boolean).length
    : 0;
  const overLimit = wordCount > 50;

  const status = run?.status;
  const stateDraft = typeof run?.state.draft === "string" ? run.state.draft : "";
  const stateAttempt =
    typeof run?.state.attempt === "number" ? run.state.attempt : 1;
  const draft = interrupt?.draft ?? stateDraft;
  const attempt = interrupt?.attempt ?? stateAttempt;
  const finalPost =
    typeof run?.state.final_post === "string" ? run.state.final_post : "";
  const verdict =
    typeof run?.state.verdict === "string" ? run.state.verdict : "";

  const handleCreate = async (event: FormEvent) => {
    event.preventDefault();
    setCreateError(null);
    if (!topic.trim()) {
      setCreateError(toApiError(new Error("Topic is required.")));
      return;
    }
    setCreateBusy(true);
    setStartedAt(Date.now());
    try {
      const accepted = await api.humanCreate(topic.trim());
      setRunId(accepted.run_id);
      setInterrupt(accepted.interrupt);
      setTimeline([]);
      finalisedRef.current = false;
      pushRecentRun({
        runId: accepted.run_id,
        workflow: "human",
        label: topic.trim().slice(0, 60),
        createdAt: Date.now(),
      });
    } catch (err) {
      setCreateError(toApiError(err));
    } finally {
      setCreateBusy(false);
    }
  };

  const submitReview = async (approved: boolean) => {
    if (!runId) return;
    setReviewError(null);
    setReviewBusy(true);
    setStartedAt(Date.now());
    try {
      const accepted = await api.humanReview(
        runId,
        approved,
        approved ? "" : feedback.trim(),
      );
      // archive the attempt we just decided on
      setTimeline((prev) => [
        ...prev,
        { attempt, draft, feedback: approved ? "" : feedback.trim(), verdict: approved ? "approved" : "rejected" },
      ]);
      setInterrupt(accepted.interrupt);
      setFeedback("");
      setRejecting(false);
      if (approved) {
        toast.success("Draft approved", { description: "Finalising the post…" });
      } else {
        toast.message("Changes requested", {
          description: "The model is rewriting with your feedback…",
        });
      }
    } catch (err) {
      setReviewError(toApiError(err));
    } finally {
      setReviewBusy(false);
    }
  };

  // success toast once the run flips to completed
  useEffect(() => {
    if (status === "completed" && !finalisedRef.current) {
      finalisedRef.current = true;
      toast.success("Post approved and finalised", {
        description: `${timeline.length} review cycle(s) · ${MAX_ATTEMPTS} attempts max`,
      });
    }
  }, [status, timeline.length]);

  const reset = () => {
    setRunId(null);
    setInterrupt(null);
    setTimeline([]);
    setTopic("");
    setFeedback("");
    setRejecting(false);
    setCreateError(null);
    setReviewError(null);
    finalisedRef.current = false;
  };

  /* ---------------- create form ---------------- */
  if (!runId) {
    return (
      <div>
        <PageIntro meta={meta} />
        <div className="grid gap-6 xl:grid-cols-[minmax(0,420px)_minmax(0,1fr)]">
          <form onSubmit={handleCreate} className="space-y-4 self-start rounded-2xl border border-white/10 bg-white/[0.02] p-5">
            <div className="space-y-1.5">
              <Label htmlFor="topic" className="text-white/70">
                {meta.inputLabel}
              </Label>
              <Input
                id="topic"
                maxLength={meta.maxLength}
                placeholder={meta.inputPlaceholder}
                value={topic}
                onChange={(event) => setTopic(event.target.value)}
                className="bg-black/25 placeholder:text-white/25"
              />
              <p className="text-[11px] text-white/35">
                The graph runs writer → reviewer, then interrupts with a draft
                for you.
              </p>
            </div>

            <ErrorAlert error={createError} title="Could not start the run" />

            <Button type="submit" size="lg" disabled={createBusy} className="w-full gap-2">
              {createBusy ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Send className="size-4" />
              )}
              {createBusy ? "Generating draft…" : "Generate first draft"}
            </Button>

            {createBusy && (
              <div className="space-y-2 rounded-xl border border-indigo-400/20 bg-indigo-400/5 p-3 text-xs text-indigo-100/80">
                <p className="flex items-center gap-2">
                  <Loader2 className="size-3.5 animate-spin" />
                  Running the model on the GPU worker — this call blocks until
                  the first interrupt.
                </p>
                <p className="font-mono text-indigo-200/60">
                  elapsed {elapsed}s · typically 40–60s
                </p>
              </div>
            )}
          </form>

          <div className="space-y-3 rounded-2xl border border-dashed border-white/15 bg-white/[0.015] p-6 text-sm text-white/45">
            <p className="font-medium text-white/70">How this loop works</p>
            <ol className="list-inside list-decimal space-y-1.5 text-[13px] leading-relaxed">
              <li>You give a topic → the graph writes a draft.</li>
              <li>
                LangGraph calls <code className="font-mono text-indigo-300">interrupt()</code> —
                the run pauses with status{" "}
                <code className="font-mono text-violet-300">waiting_for_human</code>.
              </li>
              <li>
                Approve, or reject with up to 50 words of feedback — the run
                resumes from its checkpoint.
              </li>
              <li>Max {MAX_ATTEMPTS} attempts, then it finalises anyway.</li>
            </ol>
            <p className="text-[11px] text-white/30">
              Checkpointed with MemorySaver · thread_id = run_id
            </p>
          </div>
        </div>
      </div>
    );
  }

  /* ---------------- completed ---------------- */
  if (status === "completed") {
    return (
      <div>
        <PageIntro meta={meta} />
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-3">
            <Badge className="gap-1.5 border-emerald-400/30 bg-emerald-400/10 text-emerald-300" variant="outline">
              <Check className="size-3" />
              {verdict || "approved"}
            </Badge>
            <span className="font-mono text-[11px] text-white/35">
              run {runId.slice(0, 16)}…
            </span>
            <Button variant="outline" size="sm" onClick={reset} className="ml-auto gap-1.5">
              <RotateCcw className="size-3.5" />
              New run
            </Button>
          </div>

          <CodeBlock
            title="approved post"
            content={finalPost || stateDraft || "No content captured."}
            maxHeight="max-h-[32rem]"
          />

          {timeline.length > 0 && (
            <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-4">
              <p className="mb-2 text-[11px] font-medium tracking-wide text-white/45 uppercase">
                Review history ({timeline.length})
              </p>
              <ul className="space-y-1.5 text-[13px]">
                {timeline.map((entry) => (
                  <li key={entry.attempt} className="flex items-start gap-2">
                    <span
                      className={cn(
                        "mt-0.5 rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase",
                        entry.verdict === "approved"
                          ? "bg-emerald-400/15 text-emerald-300"
                          : "bg-red-400/15 text-red-300",
                      )}
                    >
                      #{entry.attempt} {entry.verdict}
                    </span>
                    <span className="text-white/50">
                      {entry.feedback || "—"}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    );
  }

  /* ---------------- failed ---------------- */
  if (status === "failed") {
    return (
      <div>
        <PageIntro meta={meta} />
        <div className="space-y-4">
          <Alert variant="destructive" className="border-red-400/30 bg-red-500/10 [&>svg]:text-red-300">
            <AlertTitle>The run failed</AlertTitle>
            <AlertDescription>{run?.error ?? "Unknown error."}</AlertDescription>
          </Alert>
          <Button variant="outline" onClick={reset} className="gap-1.5">
            <RotateCcw className="size-3.5" />
            Start over
          </Button>
        </div>
      </div>
    );
  }

  /* ---------------- review (interrupted) ---------------- */
  const working = createBusy || reviewBusy || status === "queued" || status === "running";

  return (
    <div>
      <PageIntro meta={meta} />

      <div className="mb-5 flex flex-wrap items-center gap-4 rounded-2xl border border-white/10 bg-white/[0.02] px-5 py-4">
        <RunStepper status={status ?? "waiting_for_human"} workflow="human" />
        <span className="ml-auto text-xs text-white/45">
          Attempt{" "}
          <span className="font-semibold text-white">
            {Math.min(attempt, MAX_ATTEMPTS)}
          </span>
          <span className="text-white/30"> / {MAX_ATTEMPTS}</span>
        </span>
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,380px)]">
        {/* draft */}
        <div className="space-y-4">
          <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-5">
            <div className="mb-3 flex items-center justify-between">
              <p className="text-[11px] font-medium tracking-wide text-white/45 uppercase">
                Draft awaiting your review
              </p>
              <Badge variant="outline" className="border-violet-400/30 bg-violet-400/10 text-violet-200">
                interrupt · attempt {attempt}
              </Badge>
            </div>

            {working ? (
              <div className="space-y-3 py-6 text-center">
                <Loader2 className="mx-auto size-6 animate-spin text-indigo-300" />
                <p className="text-sm text-white/60">
                  {status === "queued"
                    ? "Waiting for the GPU worker…"
                    : status === "running"
                      ? "The graph is writing the next draft…"
                      : "Working…"}
                </p>
              </div>
            ) : (
              <div className="max-h-[28rem] overflow-auto rounded-xl border border-white/10 bg-black/25 p-4 text-sm leading-relaxed whitespace-pre-wrap text-white/85">
                {draft || "No draft captured."}
              </div>
            )}
          </div>

          {timeline.length > 0 && (
            <details className="rounded-2xl border border-white/10 bg-white/[0.02] p-4">
              <summary className="cursor-pointer text-sm text-white/55 transition hover:text-white">
                Previous attempts ({timeline.length})
              </summary>
              <ul className="mt-3 space-y-3">
                {timeline.map((entry) => (
                  <li
                    key={entry.attempt}
                    className="rounded-xl border border-white/10 bg-black/20 p-3"
                  >
                    <div className="mb-1.5 flex items-center gap-2">
                      <span
                        className={cn(
                          "rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase",
                          entry.verdict === "approved"
                            ? "bg-emerald-400/15 text-emerald-300"
                            : "bg-red-400/15 text-red-300",
                        )}
                      >
                        #{entry.attempt} {entry.verdict}
                      </span>
                      {entry.feedback && (
                        <span className="truncate text-[11px] text-white/40">
                          “{entry.feedback}”
                        </span>
                      )}
                    </div>
                    <p className="line-clamp-3 text-[12px] leading-relaxed text-white/45">
                      {entry.draft}
                    </p>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </div>

        {/* verdict panel */}
        <div className="space-y-4 self-start rounded-2xl border border-white/10 bg-white/[0.02] p-5">
          <Card className="border-none bg-transparent p-0 shadow-none">
            <CardHeader className="p-0 pb-1">
              <CardTitle className="text-sm text-white">Your verdict</CardTitle>
              <CardDescription className="text-xs text-white/40">
                Approve to finish, or reject with ≤ 50 words of feedback.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 p-0">
              <ErrorAlert error={reviewError} title="Review submission failed" />
              {pollError && (
                <ErrorAlert error={pollError} title="Lost contact with the run" />
              )}

              <div className="grid grid-cols-2 gap-2">
                <Button
                  size="lg"
                  disabled={reviewBusy || working}
                  onClick={() => void submitReview(true)}
                  className="gap-2 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25"
                  variant="outline"
                >
                  {reviewBusy ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <ThumbsUp className="size-4" />
                  )}
                  Approve
                </Button>
                <Button
                  size="lg"
                  variant="outline"
                  disabled={reviewBusy || working}
                  onClick={() => setRejecting((prev) => !prev)}
                  className="gap-2 border-red-400/30 bg-red-500/10 text-red-300 hover:bg-red-500/20"
                >
                  <ThumbsDown className="size-4" />
                  Reject
                </Button>
              </div>

              {rejecting && (
                <div className="space-y-2 rounded-xl border border-white/10 bg-black/25 p-3">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="feedback" className="text-xs text-white/60">
                      What should change?
                    </Label>
                    <span
                      className={cn(
                        "font-mono text-[10px]",
                        overLimit ? "text-red-400" : "text-white/35",
                      )}
                    >
                      {wordCount}/50 words
                    </span>
                  </div>
                  <Textarea
                    id="feedback"
                    rows={4}
                    maxLength={400}
                    placeholder="e.g. Add a stronger hook about exam week and cut it to two short paragraphs."
                    value={feedback}
                    onChange={(event) => setFeedback(event.target.value)}
                    className={cn(
                      "resize-none bg-black/30 text-[13px] placeholder:text-white/25",
                      overLimit && "border-red-400/50 focus-visible:border-red-400",
                    )}
                  />
                  {overLimit && (
                    <p className="text-[11px] text-red-400">
                      Backend rejects more than 50 words with a 422 — trim it
                      down.
                    </p>
                  )}
                  <Button
                    size="sm"
                    disabled={reviewBusy || overLimit}
                    onClick={() => void submitReview(false)}
                    className="w-full gap-1.5"
                  >
                    {reviewBusy ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <Send className="size-3.5" />
                    )}
                    Send feedback & rewrite
                  </Button>
                </div>
              )}

              {reviewBusy && (
                <p className="flex items-center gap-2 rounded-xl border border-indigo-400/20 bg-indigo-400/5 p-3 text-[11px] text-indigo-100/80">
                  <Loader2 className="size-3.5 animate-spin" />
                  Resuming from checkpoint — blocks until the next interrupt
                  (~40–60s). Elapsed {elapsed}s.
                </p>
              )}

              <div className="border-t border-white/10 pt-3 text-[11px] leading-relaxed text-white/35">
                POST{" "}
                <code className="font-mono text-indigo-300/80">
                  /human/runs/{runId.slice(0, 8)}…/review
                </code>{" "}
                → 202 with the next interrupt payload.
                <Link
                  to={`/runs/${runId}`}
                  className="mt-1.5 flex items-center gap-1 text-indigo-300/80 transition hover:text-indigo-200"
                >
                  Inspect raw run state
                  <ArrowRight className="size-3" />
                </Link>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      <div className="mt-4 flex justify-end">
        <Button variant="ghost" size="sm" onClick={reset} className="gap-1.5 text-white/45">
          <X className="size-3.5" />
          Abandon and start over
        </Button>
      </div>
    </div>
  );
}
