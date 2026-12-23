import type {
  ErrorEnvelope,
  Health,
  HumanRunAccepted,
  RunQueued,
  RunView,
} from "@/types/api";

/** Error carrying the backend envelope (code + request_id) for display. */
export class ApiError extends Error {
  readonly code: string;
  readonly requestId: string;
  readonly status: number;

  constructor(message: string, code: string, requestId: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.code = code;
    this.requestId = requestId;
    this.status = status;
  }
}

/**
 * Same-origin in dev (vite proxy). For a deployed frontend set
 * VITE_API_BASE=https://api.example.com (backend CORS already allows it).
 */
const API_BASE = import.meta.env.VITE_API_BASE ?? "";
const V1 = `${API_BASE}/api/v1`;
const HEALTH_PATH = `${API_BASE}/health`;

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(path, {
    ...init,
    headers: { "Content-Type": "application/json", ...(init.headers ?? {}) },
  });

  const text = await res.text();
  let body: unknown = null;
  if (text) {
    try {
      body = JSON.parse(text);
    } catch {
      body = null;
    }
  }

  if (!res.ok) {
    const envelope = body as ErrorEnvelope | null;
    const detail = envelope?.error;
    throw new ApiError(
      detail?.message ?? `Request failed with status ${res.status}`,
      detail?.code ?? `http_${res.status}`,
      detail?.request_id ?? "-",
      res.status,
    );
  }

  return body as T;
}

function post(payload: unknown): RequestInit {
  return { method: "POST", body: JSON.stringify(payload) };
}

export const api = {
  /** Liveness probe — lives at /health (no /api/v1 prefix). */
  health: () => request<Health>(HEALTH_PATH),

  getRun: (runId: string) => request<RunView>(`${V1}/runs/${runId}`),

  sequential: (rawText: string) =>
    request<RunQueued>(
      `${V1}/sequential/runs`,
      post({ raw_text: rawText }),
    ),

  parallel: (rawText: string) =>
    request<RunQueued>(
      `${V1}/parallel/runs`,
      post({ raw_text: rawText }),
    ),

  conditional: (query: string, programme: string) =>
    request<RunQueued>(
      `${V1}/conditional/query`,
      post({ query, programme }),
    ),

  iterative: (topic: string) =>
    request<RunQueued>(`${V1}/iterative/runs`, post({ topic })),

  /** Blocks until the graph hits its first interrupt (~40-60s on GPU). */
  humanCreate: (topic: string) =>
    request<HumanRunAccepted>(`${V1}/human/runs`, post({ topic })),

  /** Blocks until the next interrupt or completion (~40-60s on GPU). */
  humanReview: (runId: string, approved: boolean, feedback: string) =>
    request<HumanRunAccepted>(
      `${V1}/human/runs/${runId}/review`,
      post({ approved, feedback }),
    ),
};

/** Normalises any thrown value into an ApiError for UI display. */
export function toApiError(err: unknown): ApiError {
  if (err instanceof ApiError) return err;
  if (err instanceof TypeError) {
    return new ApiError(
      "Cannot reach the backend — is it running on port 8000?",
      "network_error",
      "-",
      0,
    );
  }
  return new ApiError(
    err instanceof Error ? err.message : "Unexpected error",
    "client_error",
    "-",
    0,
  );
}
