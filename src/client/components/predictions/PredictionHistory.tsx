import {
  useEffect,
  useState
} from "react";

import {
  History,
  RefreshCw
} from "lucide-react";

import { Button } from "@/components/ui/Button";

import {
  useAuthStore
} from "@/stores/auth.store";

import {
  useMatchStore
} from "@/stores/match.store";

import {
  usePredictionStore
} from "@/stores/prediction.store";

import {
  getPersonalPredictions
} from "@/services/prediction.api";

import {
  getErrorMessage
} from "@/services/api";

import type {
  MatchState
} from "@/types/cricket";

export function PredictionHistory({
  match
}: {
  match: MatchState;
}) {
  const token = useAuthStore(
    state => state.token
  );

  const userId = useAuthStore(
    state => state.user?.id
  );

  const connection = useMatchStore(
    state => state.connection
  );

  const predictions = usePredictionStore(
    state => state.predictions
  );

  const replaceHistory = usePredictionStore(
    state => state.replaceHistory
  );

  const [loading, setLoading] =
    useState(false);

  const [error, setError] =
    useState<string | null>(null);

  const [revision, setRevision] =
    useState(0);

  const [showAll, setShowAll] =
    useState(false);

  const matchId = match.id;
  const cycle = match.cycle;
  const innings = match.currentInnings;
  const status = match.status;

  useEffect(() => {
    if (
      !token ||
      !userId ||
      connection !== "live"
    ) {
      setLoading(false);
      return;
    }

    const controller = new AbortController();

    setLoading(true);
    setError(null);

    getPersonalPredictions(
      matchId,
      token,
      controller.signal
    )
      .then(history => {
        if (
          controller.signal.aborted ||
          useAuthStore.getState().token !== token
        ) {
          return;
        }

        replaceHistory(history);
      })
      .catch(error => {
        if (!controller.signal.aborted) {
          setError(getErrorMessage(error));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => controller.abort();

  }, [
    token,
    userId,
    matchId,
    cycle,
    innings,
    status,
    connection,
    revision,
    replaceHistory
  ]);

  useEffect(() => {
    function handleRealtime(event: Event) {
      const message =
        (event as CustomEvent).detail;

      if (
        message?.matchId !== matchId
      ) {
        return;
      }

      if (
        message.type === "leaderboard_updated" ||
        message.type === "innings_summary"
      ) {
        const pending =
          usePredictionStore.getState()
            .predictions.some(
              prediction =>
                prediction.userId === userId &&
                prediction.matchId === matchId &&
                prediction.status === "pending"
            );

        if (pending) {
          setRevision(value => value + 1);
        }
      }
    }

    function handleSubmission(event: Event) {
      const detail =
        (event as CustomEvent).detail;

      if (detail?.matchId === matchId) {
        setRevision(value => value + 1);
      }
    }

    window.addEventListener(
      "krikbuzz:realtime",
      handleRealtime
    );

    window.addEventListener(
      "krikbuzz:prediction-submitted",
      handleSubmission
    );

    return () => {
      window.removeEventListener(
        "krikbuzz:realtime",
        handleRealtime
      );

      window.removeEventListener(
        "krikbuzz:prediction-submitted",
        handleSubmission
      );
    };

  }, [matchId, userId]);

  const history = predictions
    .filter(
      prediction =>
        prediction.userId === userId &&
        prediction.matchId === matchId
    )
    .sort(
      (a, b) =>
        b.cycle - a.cycle ||
        b.innings - a.innings ||
        b.over - a.over
    )
    .slice(0, 50);

  const settled = history.filter(
    prediction =>
      prediction.status === "settled"
  );

  const correct = settled.filter(
    prediction => prediction.points === 10
  ).length;

  const points = settled.reduce(
    (total, prediction) =>
      total + (prediction.points ?? 0),
    0
  );

  const visibleHistory = showAll
    ? history
    : history.slice(0, 5);

  return (
    <section
      className="space-y-4 border-t
        border-border pt-5"
      aria-label="Personal prediction history"
    >
      <div className="flex items-center
        justify-between gap-3">

        <div className="flex items-center gap-2">
          <History className="size-5 text-accent" />

          <h3 className="font-bold">
            My predictions
          </h3>
        </div>

        <Button
          variant="secondary"
          disabled={
            loading || connection !== "live"
          }
          onClick={() =>
            setRevision(value => value + 1)
          }
          aria-label="Refresh prediction history"
        >
          <RefreshCw
            className={
              loading
                ? "size-4 animate-spin"
                : "size-4"
            }
          />
        </Button>
      </div>

      <div className="grid grid-cols-3 gap-2
        rounded-xl border border-border
        bg-canvas p-3 text-center">

        <div>
          <p className="text-xl font-bold">
            {history.length}
          </p>

          <p className="text-xs text-muted">
            Predictions
          </p>
        </div>

        <div>
          <p className="text-xl font-bold text-accent">
            {correct}
          </p>

          <p className="text-xs text-muted">
            Correct
          </p>
        </div>

        <div>
          <p className="text-xl font-bold text-accent">
            {points}
          </p>

          <p className="text-xs text-muted">
            Points
          </p>
        </div>
      </div>

      <p className="text-xs text-muted">
        Statistics from your latest 50 predictions.
      </p>

      {error && (
        <p role="alert"
          className="text-sm text-danger">
          {error}
        </p>
      )}

      {loading && history.length === 0 && (
        <p role="status"
          className="text-sm text-muted">
          Loading predictions...
        </p>
      )}

      {!loading &&
        !error &&
        history.length === 0 && (
          <div className="rounded-xl border
            border-dashed border-border
            p-5 text-center">

            <History className="mx-auto mb-2
              size-7 text-muted" />

            <p className="text-sm font-medium">
              No predictions yet
            </p>

            <p className="mt-1 text-xs text-muted">
              Submit your first prediction above.
            </p>
          </div>
        )}

      <div className="space-y-2">
        {visibleHistory.map(prediction => (
          <article
            key={prediction.id}
            className="space-y-2 rounded-xl
              border border-border
              bg-canvas p-3"
          >
            <div className="flex flex-wrap
              items-center justify-between gap-2">

              <span className="text-sm font-semibold">
                Over {prediction.over}
              </span>

              <span className={
                prediction.status === "settled"
                  ? prediction.points === 10
                    ? "text-sm font-bold text-accent"
                    : prediction.points === 3
                      ? "text-sm font-bold text-warning"
                      : "text-sm font-bold text-muted"
                  : "text-sm text-muted"
              }>
                {prediction.status === "pending"
                  ? "Pending"
                  : prediction.status === "void"
                    ? "Void"
                    : `+${prediction.points ?? 0} pts`}
              </span>
            </div>

            <p className="text-xs text-muted">
              Match #{prediction.cycle}
              {" · "}
              Innings {prediction.innings}
            </p>

            <div className="flex flex-wrap
              justify-between gap-2 text-sm">

              <span>
                Predicted:{" "}
                <strong>
                  {prediction.bucket} runs
                </strong>
              </span>

              {prediction.actualRuns !== null && (
                <span>
                  Actual:{" "}
                  <strong>
                    {prediction.actualRuns} runs
                  </strong>
                </span>
              )}
            </div>

            {prediction.status === "void" && (
              <p className="text-xs text-muted">
                The selected over was not played.
              </p>
            )}
          </article>
        ))}
      </div>

      {history.length > 5 && (
        <Button
          variant="secondary"
          className="w-full"
          onClick={() => setShowAll(value => !value)}
        >
          {showAll
            ? "Show less"
            : `View all ${history.length} predictions`}
        </Button>
      )}
    </section>
  );
}