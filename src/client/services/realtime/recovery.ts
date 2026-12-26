
import {
  getMatch,
  getBalls
} from "@/services/match.api";

import {
  useMatchStore
} from "@/stores/match.store";

import {
  REALTIME_CONFIG
} from "./realtime.config";

export async function recoverMissedDeliveries(
  matchId: string,
  signal: AbortSignal
): Promise<void> {
  const target = await getMatch(
    matchId,
    signal
  );

  if (signal.aborted) return;

  const initial =
    useMatchStore.getState().match;

  if (!initial) {
    throw new Error(
      "Recovery requires a match snapshot"
    );
  }

  if (target.sequence < initial.sequence) {
    throw new Error(
      "Server sequence is behind local state"
    );
  }

  useMatchStore.getState()
    .setConnection("replaying");

  while (!signal.aborted) {
    const current =
      useMatchStore.getState().match;

    if (!current) {
      throw new Error(
        "Match state unavailable"
      );
    }

    const remaining =
      target.sequence - current.sequence;

    if (remaining <= 0) break;

    const limit = Math.min(
      remaining,
      REALTIME_CONFIG.replayPageSize
    );

    const deliveries = await getBalls(
      matchId,
      current.sequence,
      limit,
      signal
    );

    if (signal.aborted) return;

    if (deliveries.length === 0) {
      throw new Error(
        "Replay returned no missing deliveries"
      );
    }

    for (const delivery of deliveries) {
      if (signal.aborted) return;

      if (
        delivery.seq >
        target.sequence
      ) {
        break;
      }

      useMatchStore.getState()
        .applyDelivery(delivery);
    }

    const updated =
      useMatchStore.getState().match;

    if (
      !updated ||
      updated.sequence <= current.sequence
    ) {
      throw new Error(
        "Replay made no sequence progress"
      );
    }
  }

  if (signal.aborted) return;

  useMatchStore.getState()
    .setSnapshot(target);

  // Refresh recent commentary because AI updates
  // may have completed while disconnected.

  const historySize = 40;

  const history = await getBalls(
    matchId,
    Math.max(
      0,
      target.sequence - historySize
    ),
    historySize,
    signal
  );

  if (signal.aborted) return;

  useMatchStore.getState()
    .mergeBalls(
      history.filter(
        (ball) =>
          ball.seq <= target.sequence
      )
    );
}
