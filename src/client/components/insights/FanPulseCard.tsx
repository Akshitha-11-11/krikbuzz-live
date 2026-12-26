
import { Activity } from "lucide-react";

import { Card } from "@/components/ui/Card";

import {
  calculateFanPulse
} from "@/services/cricket/fan-pulse";

import {
  usePreferencesStore
} from "@/stores/preferences.store";

import type {
  MatchState,
  StoredBallEvent
} from "@/types/cricket";

interface Props {
  match: MatchState;
  balls: StoredBallEvent[];
}

export function FanPulseCard({
  match,
  balls
}: Props) {
  const pulse = calculateFanPulse(match, balls);

  const liteMode = usePreferencesStore(
    (state) => state.liteMode
  );

  const points = pulse.trend.map(
    (value, index) => {
      const x = pulse.trend.length === 1
        ? 150
        : index * 300 /
          (pulse.trend.length - 1);

      return `${x},${100 - value}`;
    }
  ).join(" ");

  return (
    <Card className="space-y-4">
      <div className="flex items-center
        justify-between gap-2">

        <h3 className="flex items-center
          gap-2 font-bold">
          <Activity className="size-5 text-accent" />
          Fan Pulse
        </h3>

        <span className="rounded-full
          bg-accent-soft px-3 py-1
          text-xs font-semibold text-accent">
          {pulse.intensity}
        </span>
      </div>

      <p className="text-xs text-muted">
        Match excitement index
      </p>

      <div className="flex items-baseline gap-1">
        <span className="text-4xl font-bold
          tabular-nums text-accent">
          {pulse.score}
        </span>

        <span className="text-muted">/100</span>
      </div>

      <div
        role="progressbar"
        aria-label="Match excitement"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pulse.score}
        className="h-2 overflow-hidden
          rounded-full bg-elevated"
      >
        <div
          className="h-full rounded-full
            bg-accent"
          style={{ width: `${pulse.score}%` }}
        />
      </div>

      {!liteMode && pulse.trend.length > 1 && (
        <svg
          viewBox="0 -5 300 110"
          role="img"
          aria-label="Recent delivery excitement trend"
          className="h-20 w-full text-accent"
        >
          <polyline
            points={points}
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      )}

      <div className="grid grid-cols-3
        gap-2 text-center">

        {[
          ["Runs", pulse.runs],
          ["Boundaries", pulse.boundaries],
          ["Wickets", pulse.wickets]
        ].map(([label, value]) => (
          <div
            key={label}
            className="rounded-lg
              bg-elevated p-2"
          >
            <p className="font-bold
              tabular-nums">
              {value}
            </p>

            <p className="text-xs text-muted">
              {label}
            </p>
          </div>
        ))}
      </div>

      <p className="text-xs text-muted">
        Based on the latest {pulse.deliveries}
        {" "}deliveries in this innings.
        Not a measure of audience sentiment.
      </p>
    </Card>
  );
}
