import { Check, Copy } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface Props {
  title?: string;
  content: string;
  className?: string;
  maxHeight?: string;
}

/** Monospace output block with a copy button. */
export function CodeBlock({ title, content, className, maxHeight }: Props) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(content);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1_500);
    } catch {
      // clipboard blocked — silent, the text is still selectable
    }
  };

  return (
    <div
      className={cn(
        "overflow-hidden rounded-xl border border-white/10 bg-black/30",
        className,
      )}
    >
      <div className="flex items-center justify-between border-b border-white/10 bg-white/[0.03] px-3 py-1.5">
        <span className="text-[11px] font-medium tracking-wide text-white/50 uppercase">
          {title ?? "Output"}
        </span>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={copy}
          className="h-6 gap-1 px-2 text-xs text-white/60 hover:text-white"
        >
          {copied ? <Check className="size-3" /> : <Copy className="size-3" />}
          {copied ? "Copied" : "Copy"}
        </Button>
      </div>
      <pre
        className={cn(
          "overflow-auto px-4 py-3 font-mono text-[13px] leading-relaxed whitespace-pre-wrap text-white/85",
          maxHeight ?? "max-h-80",
        )}
      >
        {content}
      </pre>
    </div>
  );
}
