import { ArrowLeft, Compass } from "lucide-react";
import { Link } from "react-router-dom";

import { Button } from "@/components/ui/button";

export function NotFoundPage() {
  return (
    <div className="flex flex-col items-center justify-center gap-4 py-24 text-center">
      <div className="flex size-16 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500/25 to-fuchsia-500/25 text-3xl">
        <Compass className="size-8 text-indigo-300" />
      </div>
      <div className="space-y-1.5">
        <h1 className="text-2xl font-semibold tracking-tight text-white">
          404 — no graph routes here
        </h1>
        <p className="text-sm text-white/45">
          The path doesn’t match any workflow or run page.
        </p>
      </div>
      <Button asChild variant="outline" className="gap-2">
        <Link to="/">
          <ArrowLeft className="size-4" />
          Back to dashboard
        </Link>
      </Button>
    </div>
  );
}
