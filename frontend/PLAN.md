# Frontend Plan — LangGraph Workflow Studio

> React 19 · Vite 8 · TypeScript 6 · Tailwind CSS v4 · shadcn/ui (Radix)
> Lives in `frontend/langgraph-workflow/`. Backend contract: `backend/app/schemas`.

## Goal

A modern, dark, production-style UI for the 5 LangGraph workflows with:

- every run treated as a **background job** (202 → poll → result), never a blocking page
- a true **human-in-the-loop** review experience (interrupt / resume)
- a **typed API client** that surfaces the backend error envelope
  (`{error:{code,message,request_id}}`) in the UI

---

## Phases

### F1 — Foundation fix ✅
- **Bug found:** `src/index.css` was 0 bytes → Tailwind never loaded (the
  `@tailwindcss/vite` plugin in `vite.config.ts` was correct all along).
- Wrote the real entry CSS (`@import "tailwindcss"` + shadcn theme vars).
- Added `@/*` path alias (`tsconfig.json`, `tsconfig.app.json`, `vite.config.ts`).
  - TS 6 deprecated `baseUrl` → `paths` only (TS5101 fix).
- Removed the default Vite template (`App.css`, `src/assets/*`).

### F2 — shadcn/ui ✅
- `shadcn init` (Radix + `nova` preset + CSS variables), then 18 components:
  button, badge, card, input, label, textarea, select, tabs, alert, skeleton,
  progress, separator, switch, dialog, tooltip, table, sonner, dropdown-menu.
- CLI notes for CI: needs `-y -f -p nova -b radix --no-monorepo --css-variables --no-reinstall`.

### F3 — Structure (industry standard) ✅

```
src/
├── main.tsx               providers: Router + TooltipProvider + Toaster
├── App.tsx                route table only
├── pages/                 one file per route
├── components/
│   ├── ui/                shadcn primitives (generated — never hand-edited)
│   ├── layout/            AppShell (sidebar, header, health pill, mobile nav)
│   └── workflow/          feature components (runner, stepper, results…)
├── hooks/                 useRunPolling, useHealth
├── lib/                   api (typed client), workflows (metadata), history, utils
└── types/                 DTOs mirroring backend/app/schemas
```

### F4 — Backend integration ✅
- Vite dev proxy: `/api` → `http://127.0.0.1:8000` (no CORS needed in dev;
  backend also ships CORS for production builds served from another origin).
- Typed client for all 8 routes; `ApiError` carries `code` + `request_id`.
- `useRunPolling` — 1.5s polling, backs off on transient errors, stops on 4xx,
  stops automatically on `completed` / `failed`.

### F5 — Design ✅
- Dark-first studio theme: indigo brand primary, gradient headline, masked
  engineering grid, ambient glows, glassy cards, custom scrollbars.
- Dashboard: hero + 5 workflow cards + recent runs (localStorage).
- Per-workflow result views: code blocks with copy, RAG branch badges,
  collapsible retrieved context, safety score bars, reviewer feedback cards.
- Human page: attempt timeline, approve/reject, **live 50-word counter**
  (mirrors the backend 422), elapsed-time counter for the blocking GPU calls.
- Toasts (sonner) on every terminal run transition.

### F6 — Verification ✅
| Check | Result |
|---|---|
| `tsc -b` | ✅ 0 errors |
| `vite build` | ✅ 391 kB JS / 94 kB CSS (gzip 122 / 15 kB) |
| Tailwind emits utilities | ✅ `.bg-grid`, `.text-gradient`, brand `--primary` present in `dist` |
| `eslint .` | ✅ 0 errors (shadcn `ui/` exempted from `react-refresh`) |
| Live proxy → backend (`localhost:5173`) | ✅ `/health`, 422 envelope, **all 5 workflows**: conditional 12s (RAG answer), parallel 6s, iterative 49s, sequential 64s, human create→reject(attempt 2)→approve→completed |

### F7 — Docs ✅
- `README.md` at repo root (both apps, run steps, API table).
- This file: `frontend/PLAN.md`.

---

## Conventions

- **Type-only imports** everywhere (`verbatimModuleSyntax`), no unused locals
  (`noUnusedLocals`) — `tsc -b` runs in `npm run build`.
- Pages stay thin: a page = intro + `WorkflowRunner` config (mirrors the
  backend's thin-route → controller layering). The human page is bespoke
  because the flow is bespoke.
- New workflow? Add a route, a `WorkflowMeta` entry, an API method and a
  `ResultPanel` branch — nothing else changes.
