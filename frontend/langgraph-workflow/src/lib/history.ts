import type { WorkflowName } from "@/types/api";

/** Lightweight "recent runs" history kept in localStorage (no list endpoint). */

export interface RecentRun {
  runId: string;
  workflow: WorkflowName;
  label: string;
  createdAt: number;
}

const STORAGE_KEY = "langgraph.recentRuns";
const MAX_ENTRIES = 8;

export function listRecentRuns(): RecentRun[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed as RecentRun[];
  } catch {
    return [];
  }
}

export function pushRecentRun(entry: RecentRun): RecentRun[] {
  const next = [
    entry,
    ...listRecentRuns().filter((run) => run.runId !== entry.runId),
  ].slice(0, MAX_ENTRIES);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // storage unavailable (private mode) — history is a nicety, never fatal
  }
  return next;
}
