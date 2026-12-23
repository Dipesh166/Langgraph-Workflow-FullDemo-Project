# LangGraph Workflow Studio

Five LangGraph workflows behind **one** FastAPI run engine, with a modern React
front end and a true human-in-the-loop review loop.

```
React 19 + Vite + Tailwind v4 + shadcn/ui        FastAPI + LangGraph 1.2.25
┌──────────────────────────────────┐            ┌──────────────────────────────────┐
│  5 workflow pages + run inspector│  /api/v1    │  route → controller → service    │
│  202 → poll GET /runs/{id}       │ ─────────► │  → repository (in-memory)        │
│  human review (approve/reject)   │  proxy      │  single FIFO GPU worker thread   │
└──────────────────────────────────┘            │  5 graphs · MemorySaver for      │
                                                │  human interrupt/resume          │
                                                └──────────────────────────────────┘
```

## Repository layout

```
.
├── plan.txt                     master plan (phases 1-7, all DONE) + changelog
├── academics_handbook.pdf       RAG source (loaded from repo root)
├── fee_structure.pdf            RAG source (loaded from repo root)
├── backend/
│   ├── requirements.txt
│   ├── .env.example             documented env keys, no secrets
│   └── app/
│       ├── main.py              app factory, lifespan, CORS, middleware order
│       ├── api/v1/routes/       THIN: path + method + controller call
│       ├── controllers/         request/response mapping
│       ├── services/            run_service (registry) + worker (FIFO thread)
│       ├── repository/          in-memory run store (DB swap stays cheap)
│       ├── schemas/             pydantic DTOs (also the API contract)
│       ├── workflows/           the 5 graphs + shared llm.py
│       ├── core/                config · logging · error envelope + handlers
│       └── middleware/          X-Request-ID + timing access log
└── frontend/
    ├── PLAN.md                  frontend plan (phases F1-F7) + conventions
    └── langgraph-workflow/
        └── src/
            ├── pages/           one file per route
            ├── components/      ui (shadcn) · layout · workflow (features)
            ├── hooks/           useRunPolling · useHealth
            ├── lib/             typed api client · workflow metadata · history
            └── types/           DTOs mirroring backend/app/schemas
```

## Quick start

**Prerequisites:** Python 3.12, Node 20+, an NVIDIA GPU (or set
`MODEL_DEVICE=cpu` — much slower), the two PDFs at the repo root.

### 1. Backend (port 8000)

```powershell
cd backend
..\..\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

First start loads Qwen2.5-1.5B + builds both FAISS retrievers (**~70s**), then:

```powershell
curl http://127.0.0.1:8000/health      # {"status":"ok","model_loaded":true}
```

Stop with **Ctrl+C** — the queue drains, then GPU memory is freed.

### 2. Frontend (port 5173)

```powershell
cd frontend\langgraph-workflow
npm install          # first time only
npm run dev
```

Open **http://localhost:5173** — the dev server proxies `/api` to the backend.

```powershell
npm run build        # tsc -b + vite production build
npm run lint         # eslint
```

## API

All bodies are JSON; every error uses the envelope
`{"error":{"code":"…","message":"…","request_id":"…"}}` (request-id is echoed
in the `X-Request-ID` header and in the logs).

| Method | Path | Body | Response |
|---|---|---|---|
| GET | `/health` | — | `{status, model_loaded}` |
| POST | `/api/v1/sequential/runs` | `{raw_text}` (≤20 000) | 202 `RunQueued` |
| POST | `/api/v1/parallel/runs` | `{raw_text}` (≤20 000) | 202 `RunQueued` |
| POST | `/api/v1/conditional/query` | `{query, programme}` | 202 `RunQueued` |
| POST | `/api/v1/iterative/runs` | `{topic}` (≤500) | 202 `RunQueued` |
| POST | `/api/v1/human/runs` | `{topic}` (≤500) | 202 `HumanRunAccepted` — **blocks until the first interrupt** |
| POST | `/api/v1/human/runs/{id}/review` | `{approved, feedback?}` | 202 `HumanRunAccepted` — **blocks until next interrupt** |
| GET | `/api/v1/runs/{id}` | — | `RunView {run_id, workflow, status, state, error}` |

**Statuses:** `queued → running → waiting_for_human → completed | failed`.
`feedback` must be **≤ 50 words** (422 otherwise). One run executes at a time
(single FIFO GPU worker), so concurrent POSTs are safe and queue up.

### Workflows

| Workflow | Graph | Result state keys |
|---|---|---|
| Sequential | edit → script | `edited_text`, `script_txt` |
| Parallel | fan-out 3 checks + merged reducer | `safety_score {toxicity, copyright_risk, cultural_sensitivity}` |
| Conditional + RAG | classify → route → FAISS / direct | `branch`, `query_type`, `retrieved_context`, `answer` |
| Iterative | writer ↔ reviewer, auto (max 3) | `draft`, `review_feedback`, `is_approved`, `attempt`, `final_post` |
| Human-in-the-loop | writer → `interrupt()` → your verdict | `draft`, `attempt`, `verdict`, `review_feedback`, `final_post` |

## Configuration

Copy `backend/.env.example` → `backend/.env` (all values default sensibly):

| Key | Default | Purpose |
|---|---|---|
| `LOG_LEVEL` | `INFO` | logging via `core/logging.py` only |
| `MODEL_ID` | `Qwen/Qwen2.5-1.5B-Instruct` | HF model |
| `MODEL_DEVICE` | `cuda` | `cpu`/`cuda` |
| `MAX_ATTEMPTS` | `3` | review loop cap |
| `CORS_ORIGINS` | `*` | comma-separated, for a deployed frontend |

## Verification status

- **Phases 1–7 of `plan.txt` all `[DONE 2026-12-23]`** — every phase e2e-tested
  over real HTTP (202 → poll → completed, all 5 workflows, 409/422/404 paths,
  human reject×2 → approve, graceful shutdown).
- **Frontend F1–F7 all done** — `tsc -b` clean, `eslint` clean, production build
  clean, Tailwind utilities verified in the output CSS, live e2e through the
  Vite proxy covering **all 5 workflows** (sequential 64s, parallel 6s,
  conditional 12s, iterative 49s, human create→reject→approve) plus the 422
  envelope and `/health` (see `frontend/PLAN.md`).

## Notes

- Runs are in-memory: a backend restart clears history (demo scope, plan D5).
- The two PDFs must stay at the repo root — the retriever resolves them from
  `Path(__file__).parents[3]`.
- `programme` accepts any non-empty string (documented in the plan changelog).
