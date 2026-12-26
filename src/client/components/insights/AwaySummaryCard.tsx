
import { History, X } from "lucide-react";

import { Card } from "@/components/ui/Card";

import type {
  AwaySummary
} from "@/services/cricket/away.utils";

interface Props {
  summary: AwaySummary;
  onDismiss: () => void;
}

export function AwaySummaryCard({
  summary,
  onDismiss
}: Props) {
  const metrics = [
    ["Deliveries", summary.deliveries],
    ["Runs scored", summary.runs],
    ["Wickets", summary.wickets],
    ["Fours", summary.fours],
    ["Sixes", summary.sixes],
    ["Matches completed", summary.completedMatches]
  ];

  return (
    <Card className="space-y-4">
      <div className="flex items-start
        justify-between gap-3">

        <div>
          <h3 className="flex items-center
            gap-2 font-bold">
            <History className="size-5 text-accent" />
            While you were away
          </h3>

          <p className="mt-1 text-sm text-muted">
            Here's what happened in your absence.
          </p>
        </div>

        <button
          type="button"
          aria-label="Dismiss catch-up summary"
          onClick={onDismiss}
          className="rounded-lg p-2
            text-muted hover:bg-elevated"
        >
          <X className="size-5" />
        </button>
      </div>

      <div className="grid grid-cols-2
        gap-3 sm:grid-cols-3">

        {metrics.map(([label, value]) => (
          <div
            key={label}
            className="rounded-lg
              bg-elevated p-3"
          >
            <p className="text-xs text-muted">
              {label}
            </p>

            <p className="mt-1 text-xl
              font-bold tabular-nums">
              {value}
            </p>
          </div>
        ))}
      </div>

      {summary.completedInnings > 0 && (
        <p className="text-sm text-accent">
          {summary.completedInnings} innings
          completed during this period.
        </p>
      )}

      {summary.truncated && (
        <p className="text-xs text-warning">
          Showing only the most recent available
          missed deliveries, not your entire absence.
        </p>
      )}

      <p className="text-xs text-muted">
        Calculated from recorded match events.
      </p>
    </Card>
  );
}
