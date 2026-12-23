import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { RunStatus } from "@/types/api";

const CONFIG: Record<
  RunStatus,
  { label: string; className: string; pulse?: boolean }
> = {
  queued: {
    label: "Queued",
    className: "border-amber-400/30 bg-amber-400/10 text-amber-300",
  },
  running: {
    label: "Running",
    className: "border-sky-400/30 bg-sky-400/10 text-sky-300",
    pulse: true,
  },
  waiting_for_human: {
    label: "Waiting for you",
    className: "border-violet-400/30 bg-violet-400/10 text-violet-300",
    pulse: true,
  },
  completed: {
    label: "Completed",
    className: "border-emerald-400/30 bg-emerald-400/10 text-emerald-300",
  },
  failed: {
    label: "Failed",
    className: "border-red-400/30 bg-red-400/10 text-red-300",
  },
};

export function RunStatusBadge({ status }: { status: RunStatus }) {
  const config = CONFIG[status];
  return (
    <Badge
      variant="outline"
      className={cn("gap-1.5 font-medium capitalize", config.className)}
    >
      <span
        className={cn(
          "size-1.5 rounded-full bg-current",
          config.pulse && "animate-ping",
        )}
      />
      {config.label}
    </Badge>
  );
}
