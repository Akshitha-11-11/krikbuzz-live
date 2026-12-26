
import { AlertCircle, RefreshCw } from "lucide-react";
import { Button } from "./Button";

interface ErrorStateProps {
  title?: string;
  message: string;
  onRetry?: () => void;
}

export function ErrorState({
  title = "Something went wrong",
  message,
  onRetry
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center
        gap-3 rounded-xl border border-border
        bg-surface p-6 text-center"
    >
      <AlertCircle
        className="size-8 text-danger"
        aria-hidden="true"
      />

      <h2 className="font-semibold">
        {title}
      </h2>

      <p className="text-sm text-muted">
        {message}
      </p>

      {onRetry && (
        <Button
          variant="secondary"
          onClick={onRetry}
        >
          <RefreshCw className="size-4" />
          Try again
        </Button>
      )}
    </div>
  );
}
