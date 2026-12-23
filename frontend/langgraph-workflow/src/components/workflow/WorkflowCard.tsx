import { ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";

import { cn } from "@/lib/utils";
import type { WorkflowMeta } from "@/lib/workflows";

/** Dashboard navigation card for one workflow. */
export function WorkflowCard({ meta }: { meta: WorkflowMeta }) {
  const Icon = meta.icon;

  return (
    <Link
      to={meta.path}
      className={cn(
        "group relative flex flex-col gap-3 overflow-hidden rounded-2xl border border-white/10 bg-white/[0.02] p-5",
        "transition-all duration-300 hover:-translate-y-1 hover:border-white/25 hover:bg-white/[0.05]",
        "hover:shadow-[0_18px_40px_-18px_rgba(0,0,0,0.8)] focus-visible:ring-2 focus-visible:ring-indigo-400/60 focus-visible:outline-none",
      )}
    >
      <span
        className={cn(
          "pointer-events-none absolute -top-16 -right-16 size-40 rounded-full bg-gradient-to-br opacity-0 blur-2xl transition-opacity duration-500 group-hover:opacity-30",
          meta.gradient,
        )}
      />
      <div className="flex items-start justify-between">
        <span
          className={cn(
            "flex size-11 items-center justify-center rounded-xl bg-gradient-to-br text-white shadow-lg",
            meta.gradient,
          )}
        >
          <Icon className="size-5" />
        </span>
        <ArrowRight className="size-4 text-white/25 transition-all duration-300 group-hover:translate-x-1 group-hover:text-white/80" />
      </div>
      <div className="space-y-1">
        <h3 className="text-base font-semibold tracking-tight text-white">
          {meta.title}
        </h3>
        <p className="text-sm text-indigo-200/70">{meta.tagline}</p>
      </div>
      <p className="text-[13px] leading-relaxed text-white/45">
        {meta.description}
      </p>
      <code className="mt-auto self-start rounded-md bg-black/30 px-2 py-1 font-mono text-[10px] text-white/40 transition group-hover:text-white/60">
        {meta.endpoint}
      </code>
    </Link>
  );
}
