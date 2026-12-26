
import {
  WifiOff,
  RefreshCw,
  Clock
} from "lucide-react";

import { useMatchStore } from "@/stores/match.store";
import { Button } from "@/components/ui/Button";

export function OfflineBanner({
  onRetry
}: {
  onRetry: () => void;
}) {
  const connection = useMatchStore(
    (state) => state.connection
  );

  const match = useMatchStore(
    (state) => state.match
  );

  const loading = useMatchStore(
    (state) => state.loading
  );

  if (
    !match ||
    connection === "live"
  ) return null;

  const offline = connection === "offline";

  return (
    <div
      role="status"
      className="flex flex-wrap items-center
        justify-between gap-3 rounded-xl
        border border-warning bg-surface p-4"
    >
      <div className="flex items-start gap-3">
        {offline ? (
          <WifiOff
            className="size-5 shrink-0 text-warning"
          />
        ) : (
          <RefreshCw
            className="size-5 shrink-0 text-warning"
          />
        )}

        <div>
          <p className="font-semibold text-warning">
            {offline
              ? "Offline scorecard"
              : "Waiting for live updates"}
          </p>

          <p className="mt-1 text-sm text-muted">
            {offline
              ? "Showing the last available match data."
              : "Scores may be temporarily behind the live match."}
          </p>

          <p className="mt-2 flex items-center
            gap-1 text-xs text-muted">
            <Clock className="size-3" />

            Last match update:{" "}

            {new Date(
              match.updatedAt
            ).toLocaleString()}
          </p>
        </div>
      </div>

      <Button
        variant="secondary"
        loading={loading}
        disabled={offline}
        onClick={onRetry}
      >
        Reconnect
      </Button>
    </div>
  );
}
