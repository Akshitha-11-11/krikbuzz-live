
import { useState } from "react";

import {
  Target,
  Lock,
  CheckCircle2
} from "lucide-react";

import {
  PredictionHistory
} from "./PredictionHistory";

import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { AuthPanel } from "@/components/auth/AuthPanel";

import { useAuthStore } from "@/stores/auth.store";
import { useMatchStore } from "@/stores/match.store";
import { usePredictionStore } from "@/stores/prediction.store";

import {
  getPredictionWindows
} from "@/services/cricket/prediction.utils";

import {
  submitPrediction
} from "@/services/prediction.api";

import {
  ApiError,
  getErrorMessage
} from "@/services/api";

import {
  PREDICTION_BUCKETS
} from "@/types/prediction";

import type {
  PredictionBucket
} from "@/types/prediction";

import type {
  MatchState,
  StoredBallEvent
} from "@/types/cricket";

const bucketLabels: Record<
  PredictionBucket,
  string
> = {
  "0-5": "Quiet over",
  "6-10": "Balanced over",
  "11+": "Big over"
};

export function PredictionPanel({
  match,
  balls
}: {
  match: MatchState;
  balls: StoredBallEvent[];
}) {
  const user = useAuthStore(
    (state) => state.user
  );

  const token = useAuthStore(
    (state) => state.token
  );

  const connection = useMatchStore(
    (state) => state.connection
  );

  const predictions = usePredictionStore(
    (state) => state.predictions
  );

  const addPrediction = usePredictionStore(
    (state) => state.addPrediction
  );

  const [bucket, setBucket] =
    useState<PredictionBucket | null>(null);

  const [selectedOver, setSelectedOver] =
    useState<number | null>(null);

  const [loading, setLoading] =
    useState(false);

  const [error, setError] =
    useState<string | null>(null);

  const [success, setSuccess] =
    useState<string | null>(null);

  const windows =
    getPredictionWindows(match, balls);

  const available = windows.filter(
    (item) => item.available
  );

  const selected =
    windows.find(
      (item) => item.over === selectedOver
    ) ?? available[0];

  const existing = predictions.find(
    (item) =>
      item.userId === user?.id &&
      item.matchId === match.id &&
      item.cycle === match.cycle &&
      item.innings === selected?.innings &&
      item.over === selected?.over
  );

  const canSubmit =
    Boolean(
      token &&
      user?.role === "fan" &&
      selected?.available &&
      bucket &&
      !existing
    ) &&
    connection === "live" &&
    !loading;

  async function submit() {
    if (
      !canSubmit ||
      !token ||
      !selected ||
      !bucket
    ) return;

    setLoading(true);
    setError(null);
    setSuccess(null);

    try {
      const latest =
        useMatchStore.getState();

      if (
        latest.match?.cycle !== match.cycle ||
        latest.match.currentInnings !==
          selected.innings
      ) {
        throw new Error(
          "The match has advanced. Select another over."
        );
      }

      const prediction =
        await submitPrediction(
          match.id,
          {
            innings: selected.innings,
            over: selected.over,
            bucket
          },
          token
        );

      addPrediction(prediction);
      window.dispatchEvent(
  new CustomEvent(
    "krikbuzz:prediction-submitted",
    {
      detail: {
        matchId: match.id
      }
    }
  )
);

      setSuccess(
        `Prediction accepted for innings ${
          prediction.innings
        }, over ${prediction.over}.`
      );
    } catch (error) {
      if (
        error instanceof ApiError &&
        error.status === 401
      ) {
        if (
          useAuthStore.getState().token === token
        ) {
          useAuthStore.getState().logout();
        }
      }

      setError(
        error instanceof Error &&
        !(error instanceof ApiError)
          ? error.message
          : getErrorMessage(error)
      );
    } finally {
      setLoading(false);
    }
  }

  if (!user || !token) {
    return (
      <div className="space-y-4">
        <Card>
          <h2 className="text-lg font-bold">
            Join the prediction challenge
          </h2>

          <p className="mt-2 text-sm text-muted">
            Sign in to predict upcoming overs,
            earn points and compete with fans.
          </p>
        </Card>

        <AuthPanel />
      </div>
    );
  }

  if (user.role !== "fan") {
    return (
      <Card>
        <h2 className="font-bold">
          Fan predictions
        </h2>

        <p className="mt-2 text-sm text-muted">
          Predictions are available to fan
          accounts only.
        </p>
      </Card>
    );
  }

  return (
    <Card className="space-y-5">
      <div className="flex items-center gap-3">
        <Target className="size-6 text-accent" />

        <div>
          <h2 className="text-lg font-bold">
            Predict the over
          </h2>

          <p className="text-sm text-muted">
            Match #{match.cycle} · Innings{" "}
            {match.currentInnings}
          </p>
        </div>
      </div>

      {connection !== "live" && (
        <p role="status" className="text-sm text-warning">
          Predictions are paused until the
          live connection is restored.
        </p>
      )}

      {selected ? (
        <>
          <label className="block space-y-2">
            <span className="text-sm font-medium">
              Select an over
            </span>

            <select
              className="w-full rounded-lg border
                border-border bg-canvas p-3"
              value={selected.over}
              disabled={loading}
              onChange={(e) => {
                setSelectedOver(
                  Number(e.target.value)
                );

                setError(null);
                setSuccess(null);
                setBucket(null);
              }}
            >
              {windows.map((item) => (
                <option
                  key={item.over}
                  value={item.over}
                  disabled={!item.available}
                >
                  Over {item.over}
                  {!item.available
                    ? " — Locked"
                    : ""}
                </option>
              ))}
            </select>
          </label>

          <fieldset disabled={loading}>
            <legend className="mb-3 font-medium">
              How many runs will be scored?
            </legend>

            <div className="grid grid-cols-3 gap-2">
              {PREDICTION_BUCKETS.map(
                (item) => (
                  <button
                    key={item}
                    type="button"
                    aria-pressed={bucket === item}
                    disabled={
                      !selected.available ||
                      Boolean(existing)
                    }
                    onClick={() => setBucket(item)}
                    className={[
                      "rounded-xl border p-3",
                      "text-center transition-colors",
                      "disabled:opacity-50",
                      bucket === item
                        ? "border-accent bg-accent-soft"
                        : "border-border bg-canvas"
                    ].join(" ")}
                  >
                    <span className="block text-xl font-bold">
                      {item}
                    </span>

                    <span className="block text-xs text-muted">
                      runs
                    </span>

                    <span className="mt-2 block text-xs">
                      {bucketLabels[item]}
                    </span>
                  </button>
                )
              )}
            </div>
          </fieldset>

          {existing ? (
            <div className="flex items-center gap-2
              rounded-lg bg-accent-soft p-3 text-sm text-accent">
              <CheckCircle2 className="size-5" />

              Prediction recorded:{" "}
              {existing.bucket} runs.
            </div>
          ) : (
            <Button
              className="w-full"
              loading={loading}
              disabled={!canSubmit}
              onClick={submit}
            >
              {!selected.available ? (
                <>
                  <Lock className="size-4" />
                  Prediction locked
                </>
              ) : (
                "Submit prediction"
              )}
            </Button>
          )}
        </>
      ) : (
        <p className="text-sm text-muted">
          No upcoming overs are available.
          Wait for the next innings or match.
        </p>
      )}

      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}

      {success && (
        <p role="status" className="text-sm text-accent">
          {success}
        </p>
      )}

      <div className="grid grid-cols-3 gap-2
        border-t border-border pt-4 text-center">

        {[
          ["Correct", "+10"],
          ["Adjacent", "+3"],
          ["Incorrect", "0"]
        ].map(([label, points]) => (
          <div key={label}>
            <p className="text-xl font-bold text-accent">
              {points}
            </p>

            <p className="text-xs text-muted">
              {label}
            </p>
          </div>
        ))}
      </div>

      <p className="text-xs text-muted">
        One prediction per fan per over.
        Predictions lock when the first
        delivery is bowled.
        Extras count towards total runs.
      </p>
      <PredictionHistory match={match} />
    </Card>
  );
}
