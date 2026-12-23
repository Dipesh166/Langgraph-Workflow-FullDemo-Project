import { useEffect, useRef, useState } from "react";

import { api, ApiError, toApiError } from "@/lib/api";
import type { RunView } from "@/types/api";

const TERMINAL: RunView["status"][] = ["completed", "failed"];

interface Options {
  intervalMs?: number;
  /** Stop polling entirely (e.g. run id cleared). */
  enabled?: boolean;
}

/** Internal record — keyed by run id so the effect never resets state itself. */
interface PollState {
  runId: string | null;
  run: RunView | null;
  error: ApiError | null;
}

/**
 * Polls GET /api/v1/runs/{id} until the run reaches a terminal status.
 * Retries transient failures slowly; stops on 4xx (unknown run).
 */
export function useRunPolling(runId: string | null, options: Options = {}) {
  const { intervalMs = 1_500, enabled = true } = options;
  const [state, setState] = useState<PollState>({
    runId: null,
    run: null,
    error: null,
  });
  const failuresRef = useRef(0);

  useEffect(() => {
    if (!runId || !enabled) return;

    let alive = true;
    let timer: number | undefined;
    failuresRef.current = 0;

    const schedule = (ms: number) => {
      timer = window.setTimeout(tick, ms);
    };

    const tick = async () => {
      try {
        const next = await api.getRun(runId);
        if (!alive) return;
        failuresRef.current = 0;
        setState({ runId, run: next, error: null });
        if (!TERMINAL.includes(next.status)) schedule(intervalMs);
      } catch (err) {
        if (!alive) return;
        failuresRef.current += 1;
        const apiErr = toApiError(err);
        setState({ runId, run: null, error: apiErr });
        // 4xx means the run will never exist — stop hammering the API
        const fatal = apiErr.status >= 400 && apiErr.status < 500;
        if (!fatal && failuresRef.current <= 5) schedule(intervalMs * 2);
      }
    };

    void tick();
    return () => {
      alive = false;
      if (timer) window.clearTimeout(timer);
    };
  }, [runId, enabled, intervalMs]);

  // derive freshness from the run id instead of resetting in the effect
  const fresh = state.runId === runId;
  return {
    run: enabled && fresh ? state.run : null,
    error: enabled && fresh ? state.error : null,
  };
}
