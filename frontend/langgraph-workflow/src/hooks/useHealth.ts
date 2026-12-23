import { useEffect, useState } from "react";

import { api, ApiError, toApiError } from "@/lib/api";
import type { Health } from "@/types/api";

/** Polls GET /health so the header can show backend + model state. */
export function useHealth(pollMs = 15_000) {
  const [health, setHealth] = useState<Health | null>(null);
  const [error, setError] = useState<ApiError | null>(null);

  useEffect(() => {
    let alive = true;

    const tick = async () => {
      try {
        const next = await api.health();
        if (alive) {
          setHealth(next);
          setError(null);
        }
      } catch (err) {
        if (alive) setError(toApiError(err));
      }
    };

    void tick();
    const id = window.setInterval(tick, pollMs);
    return () => {
      alive = false;
      window.clearInterval(id);
    };
  }, [pollMs]);

  return { health, error };
}
