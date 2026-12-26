
import { create } from "zustand";

import type {
  MatchState,
  StoredBallEvent,
  CommentaryEntry,
  ConnectionStatus
} from "@/types/cricket";
import {
  applyLiveDelivery
} from "@/services/cricket/live-match.reducer";


export const MAX_RECENT_DELIVERIES = 300;

interface MatchStore {
  match: MatchState | null;
  balls: StoredBallEvent[];

  loading: boolean;
  error: string | null;
  connection: ConnectionStatus;

  setSnapshot: (match: MatchState) => void;
  applyDelivery: (
  delivery: StoredBallEvent
) => void;


  mergeBalls: (
    balls: StoredBallEvent[]
  ) => void;

  applyCommentary: (
    entries: CommentaryEntry[]
  ) => void;
  

  setLoading: (loading: boolean) => void;

  setError: (error: string | null) => void;

  setConnection: (
    connection: ConnectionStatus
  ) => void;

  reset: () => void;
}

export function mergeDeliveryHistory(
  existing: StoredBallEvent[],
  incoming: StoredBallEvent[]
): StoredBallEvent[] {
  const deliveries =
    new Map<number, StoredBallEvent>();

  for (const event of existing) {
    deliveries.set(event.seq, event);
  }

  for (const event of incoming) {
    const previous = deliveries.get(
      event.seq
    );

    if (
      previous &&
      previous.commentaryStatus !== "pending" &&
      event.commentaryStatus === "pending"
    ) {
      continue;
    }

    deliveries.set(event.seq, event);
  }

  return [...deliveries.values()]
    .sort((a, b) => a.seq - b.seq)
    .slice(-MAX_RECENT_DELIVERIES);
}

export const useMatchStore =
  create<MatchStore>((set) => ({
    match: null,
    balls: [],

    loading: true,
    error: null,
    connection: "idle",

    setSnapshot: (match) =>
      set((state) => {
        if (
          state.match &&
          state.match.id === match.id &&
          state.match.sequence >
            match.sequence
        ) {
          return state;
        }

        return {
          match,
          loading: false,
          error: null
        };
      }),

      applyDelivery: (delivery) =>
  set((state) => {
    if (!state.match) {
      throw new Error(
        "Match snapshot is unavailable"
      );
    }

    const result = applyLiveDelivery(
      state.match,
      delivery
    );

    if (result.status === "duplicate") {
      return {
        balls: mergeDeliveryHistory(
          state.balls,
          [delivery]
        )
      };
    }

    if (result.status === "gap") {
      throw new Error(
        `Delivery gap: expected ${
          result.expectedSequence
        }, received ${
          result.receivedSequence
        }`
      );
    }

    if (result.status === "invalid") {
      throw new Error(result.reason);
    }

    return {
      match: result.match,

      balls: mergeDeliveryHistory(
        state.balls,
        [delivery]
      ),

      error: null
    };
  }),

    mergeBalls: (incoming) =>
      set((state) => ({
        balls: mergeDeliveryHistory(
          state.balls,
          incoming
        )
      })),

    applyCommentary: (entries) =>
      set((state) => {
        const updates = new Map(
          entries.map((entry) => [
            entry.seq,
            entry
          ])
        );

        return {
          balls: state.balls.map((ball) => {
            const entry = updates.get(
              ball.seq
            );

            return entry
              ? {
                  ...ball,
                  commentary: entry.text,
                  commentaryStatus: entry.status
                }
              : ball;
          })
        };
      }),

    setLoading: (loading) =>
      set({ loading }),

    setError: (error) =>
      set({
        error,
        loading: false
      }),

    setConnection: (connection) =>
      set({ connection }),

    reset: () =>
      set({
        match: null,
        balls: [],
        loading: true,
        error: null,
        connection: "idle"
      })
  }));
