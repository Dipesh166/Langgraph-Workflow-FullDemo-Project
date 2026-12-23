import { CircleAlert } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { cn } from "@/lib/utils";
import type { ApiError } from "@/lib/api";

interface Props {
  error: ApiError | Error | null;
  title?: string;
  className?: string;
}

/**
 * Renders a backend error envelope: message + code + request_id,
 * so a failure is always traceable in the server logs.
 */
export function ErrorAlert({ error, title, className }: Props) {
  if (!error) return null;

  const apiError = error as Partial<ApiError> & { message: string };

  return (
    <Alert
      variant="destructive"
      className={cn(
        "border-red-400/30 bg-red-500/10 text-red-100 [&>svg]:text-red-300",
        className,
      )}
    >
      <CircleAlert className="size-4" />
      <AlertTitle>{title ?? "Request failed"}</AlertTitle>
      <AlertDescription className="text-red-200/90">
        <p>{error.message}</p>
        {apiError.code && (
          <p className="mt-1.5 font-mono text-[11px] text-red-300/70">
            code: {apiError.code}
            {apiError.requestId && apiError.requestId !== "-" && (
              <> · request_id: {apiError.requestId}</>
            )}
          </p>
        )}
      </AlertDescription>
    </Alert>
  );
}
