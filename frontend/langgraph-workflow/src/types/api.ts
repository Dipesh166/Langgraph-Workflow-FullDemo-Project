/** DTOs mirroring backend/app/schemas (runs.py, common.py). */

export type RunStatus =
  | "queued"
  | "running"
  | "waiting_for_human"
  | "completed"
  | "failed";

export type WorkflowName =
  | "sequential"
  | "parallel"
  | "conditional"
  | "iterative"
  | "human";

/** { error: { code, message, request_id } } — backend error envelope. */
export interface ErrorEnvelope {
  error: {
    code: string;
    message: string;
    request_id: string;
  };
}

export interface Health {
  status: string;
  model_loaded: boolean;
}

/** 202 body for the four plain workflows. */
export interface RunQueued {
  run_id: string;
  workflow: WorkflowName;
  status: RunStatus;
}

export interface InterruptPayload {
  draft: string;
  attempt: number;
}

/** 202 body for create-human-run and submit-review. */
export interface HumanRunAccepted extends RunQueued {
  interrupt: InterruptPayload | null;
}

/** GET /api/v1/runs/{run_id} */
export interface RunView {
  run_id: string;
  workflow: WorkflowName;
  status: RunStatus;
  state: Record<string, unknown>;
  error: string | null;
}

/* ---- graph state shapes (workflows/*.py) ---- */

export interface SequentialState {
  raw_input?: string;
  edited_text?: string;
  script_txt?: string;
}

export interface ParallelState {
  raw_text?: string;
  safety_score?: Record<string, number>;
}

export interface ConditionalState {
  programme?: string;
  query_type?: string;
  retrieved_context?: string;
  answer?: string;
  branch?: string;
}

export interface IterativeState {
  topic?: string;
  draft?: string;
  review_feedback?: string;
  is_approved?: boolean;
  attempt?: number;
  final_post?: string;
}

export interface HumanState {
  topic?: string;
  draft?: string;
  attempt?: number;
  verdict?: string;
  review_feedback?: string;
  final_post?: string;
}
