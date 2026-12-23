import {
  GitFork,
  ListOrdered,
  Repeat2,
  Split,
  UserCheck,
  type LucideIcon,
} from "lucide-react";

import type { WorkflowName } from "@/types/api";

export interface WorkflowMeta {
  name: WorkflowName;
  path: string;
  title: string;
  tagline: string;
  description: string;
  icon: LucideIcon;
  /** Tailwind gradient for the icon tile. */
  gradient: string;
  endpoint: string;
  /** How the primary input should be rendered. */
  inputKind: "longtext" | "shorttext";
  inputLabel: string;
  inputPlaceholder: string;
  maxLength: number;
}

export const WORKFLOWS: WorkflowMeta[] = [
  {
    name: "sequential",
    path: "/workflows/sequential",
    title: "Sequential",
    tagline: "Raw text → edited copy → narration script",
    description:
      "A straight-line 2-node graph: one node polishes your text, the next rewrites it as a voice-over script.",
    icon: ListOrdered,
    gradient: "from-sky-500 to-indigo-500",
    endpoint: "POST /api/v1/sequential/runs",
    inputKind: "longtext",
    inputLabel: "Raw text",
    inputPlaceholder:
      "Paste the rough article, notes or blog draft you want turned into a script…",
    maxLength: 20_000,
  },
  {
    name: "parallel",
    path: "/workflows/parallel",
    title: "Parallel",
    tagline: "3-way safety fan-out with a merged score",
    description:
      "Three nodes score your text concurrently — toxicity, copyright risk and cultural sensitivity — then a reducer merges the results.",
    icon: GitFork,
    gradient: "from-emerald-500 to-teal-500",
    endpoint: "POST /api/v1/parallel/runs",
    inputKind: "longtext",
    inputLabel: "Text to analyse",
    inputPlaceholder: "Paste the copy you want safety-checked…",
    maxLength: 20_000,
  },
  {
    name: "conditional",
    path: "/workflows/conditional",
    title: "Conditional + RAG",
    tagline: "Classify → route → retrieve or answer",
    description:
      "A router sends academic and fee queries into FAISS-backed RAG over the college PDFs; everything else gets a direct model answer.",
    icon: Split,
    gradient: "from-violet-500 to-fuchsia-500",
    endpoint: "POST /api/v1/conditional/query",
    inputKind: "shorttext",
    inputLabel: "Question",
    inputPlaceholder: "e.g. What is the attendance requirement for BCA students?",
    maxLength: 2_000,
  },
  {
    name: "iterative",
    path: "/workflows/iterative",
    title: "Iterative",
    tagline: "Writer ↔ reviewer auto-refinement loop",
    description:
      "A writer drafts, a reviewer critiques, and the loop repeats until the reviewer approves or the attempt cap is hit.",
    icon: Repeat2,
    gradient: "from-amber-500 to-orange-500",
    endpoint: "POST /api/v1/iterative/runs",
    inputKind: "shorttext",
    inputLabel: "Topic",
    inputPlaceholder: "e.g. 5 study tips for exam week",
    maxLength: 500,
  },
  {
    name: "human",
    path: "/workflows/human",
    title: "Human-in-the-loop",
    tagline: "Draft → your verdict → rewrite",
    description:
      "The graph interrupts on every draft. Approve it, or reject it with up to 50 words of feedback and watch it rewrite — max 3 attempts.",
    icon: UserCheck,
    gradient: "from-rose-500 to-pink-500",
    endpoint: "POST /api/v1/human/runs",
    inputKind: "shorttext",
    inputLabel: "Topic",
    inputPlaceholder: "e.g. Announcement post about the annual tech fest",
    maxLength: 500,
  },
];

export function workflowMeta(name: WorkflowName): WorkflowMeta {
  return WORKFLOWS.find((workflow) => workflow.name === name) ?? WORKFLOWS[0];
}
