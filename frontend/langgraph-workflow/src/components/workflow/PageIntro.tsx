import { cn } from "@/lib/utils";
import type { WorkflowMeta } from "@/lib/workflows";

/** Page heading: icon tile, title, description and endpoint chip. */
export function PageIntro({ meta }: { meta: WorkflowMeta }) {
  const Icon = meta.icon;
  return (
    <div className="mb-6 space-y-3">
      <div className="flex items-center gap-3">
        <span
          className={cn(
            "flex size-11 items-center justify-center rounded-xl bg-gradient-to-br text-white shadow-lg shadow-black/40",
            meta.gradient,
          )}
        >
          <Icon className="size-5" />
        </span>
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight text-white">
            {meta.title}
          </h1>
          <p className="text-sm text-white/50">{meta.tagline}</p>
        </div>
      </div>
      <p className="max-w-3xl text-sm leading-relaxed text-white/45">
        {meta.description}
      </p>
      <code className="inline-block rounded-md border border-white/10 bg-black/30 px-2 py-1 font-mono text-[11px] text-indigo-300/80">
        {meta.endpoint}
      </code>
    </div>
  );
}
