
import { useEffect, useState } from "react";

import {
  Trophy,
  RefreshCw
} from "lucide-react";

import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";

import {
  getLeaderboard
} from "@/services/prediction.api";

import {
  getErrorMessage
} from "@/services/api";

import { useAuthStore } from "@/stores/auth.store";
import { useMatchStore } from "@/stores/match.store";

import type {
  LeaderboardEntry
} from "@/types/prediction";

import type {
  ServerMessage
} from "../../../server/types/realtime";

export function Leaderboard({
  matchId
}: {
  matchId: string;
}) {
  const [entries, setEntries] =
    useState<LeaderboardEntry[]>([]);

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState<string | null>(null);

  const [revision, setRevision] =
    useState(0);

  const user = useAuthStore(
    (state) => state.user
  );

  const connection = useMatchStore(
    (state) => state.connection
  );

  useEffect(() => {
    const controller =
      new AbortController();

    async function load() {
      setLoading(true);
      setError(null);

      try {
        const data = await getLeaderboard(
          matchId,
          controller.signal
        );

        if (!controller.signal.aborted) {
          setEntries(data);
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          setError(getErrorMessage(error));
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    void load();

    return () => controller.abort();
  }, [matchId, revision, connection]);

  useEffect(() => {
    function handleRealtime(event: Event) {
      const message =
        (event as CustomEvent<ServerMessage>)
          .detail;

      if (
        message?.type === "leaderboard_updated" &&
        message.matchId === matchId
      ) {
        setRevision((value) => value + 1);
      }
    }

    window.addEventListener(
      "krikbuzz:realtime",
      handleRealtime
    );

    return () =>
      window.removeEventListener(
        "krikbuzz:realtime",
        handleRealtime
      );
  }, [matchId]);

  return (
    <Card className="space-y-4">
      <div className="flex items-center
        justify-between gap-3">

        <div className="flex items-center gap-3">
          <Trophy className="size-6 text-warning" />

          <div>
            <h2 className="text-lg font-bold">
              Fan leaderboard
            </h2>

            <p className="text-xs text-muted">
              Rankings across demo matches
            </p>
          </div>
        </div>

        <Button
          variant="ghost"
          aria-label="Refresh leaderboard"
          loading={loading}
          onClick={() =>
            setRevision((value) => value + 1)
          }
        >
          <RefreshCw className="size-4" />
        </Button>
      </div>

      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}

      {loading && entries.length === 0 ? (
        <p role="status" className="text-sm text-muted">
          Loading leaderboard...
        </p>
      ) : entries.length === 0 ? (
        <div className="py-8 text-center">
          <Trophy className="mx-auto mb-3 size-10 text-muted" />

          <p className="font-medium">
            No settled predictions yet
          </p>

          <p className="mt-1 text-sm text-muted">
            Rankings appear after predictions
            are settled.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-muted">
              <tr className="border-b border-border">
                <th scope="col" className="p-3">
                  Rank
                </th>

                <th scope="col" className="p-3">
                  Fan
                </th>

                <th scope="col" className="p-3">
                  Predictions
                </th>

                <th scope="col" className="p-3">
                  Accuracy
                </th>

                <th scope="col" className="p-3 text-right">
                  Points
                </th>
              </tr>
            </thead>

            <tbody>
              {entries.map((entry) => {
                const isCurrentUser =
                  entry.userId === user?.id;

                const accuracy =
                  entry.totalPredictions > 0
                    ? Math.round(
                        entry.correctPredictions /
                        entry.totalPredictions * 100
                      )
                    : 0;

                return (
                  <tr
                    key={entry.userId}
                    className={[
                      "border-b border-border",
                      isCurrentUser
                        ? "bg-accent-soft"
                        : ""
                    ].join(" ")}
                  >
                    <td className="p-3 font-bold">
                      {entry.rank === 1
                        ? "🥇"
                        : entry.rank === 2
                          ? "🥈"
                          : entry.rank === 3
                            ? "🥉"
                            : `#${entry.rank}`}
                    </td>

                    <td className="p-3 font-medium">
                      {entry.name}

                      {isCurrentUser && (
                        <span className="ml-2 text-xs text-accent">
                          You
                        </span>
                      )}
                    </td>

                    <td className="p-3 tabular-nums">
                      {entry.totalPredictions}
                    </td>

                    <td className="p-3 tabular-nums">
                      {accuracy}%
                    </td>

                    <td className="p-3 text-right
                      font-bold tabular-nums text-accent">
                      {entry.points}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <p className="text-xs text-muted">
        Rankings update when an over is settled.
        Accuracy measures exact predictions.
      </p>
    </Card>
  );
}
