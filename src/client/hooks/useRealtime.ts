
import { useEffect } from "react";

import {
  RealtimeClient
} from "@/services/realtime/realtime.client";

import {
  recoverMissedDeliveries
} from "@/services/realtime/recovery";

import {
  useMatchStore
} from "@/stores/match.store";

import {
  useChatStore
} from "@/stores/chat.store";

export function useRealtime(
  matchId: string | undefined,
  enabled: boolean
): void {
  useEffect(() => {
    if (!matchId || !enabled) {
      return;
    }

    const client = new RealtimeClient({
      matchId,

      callbacks: {
        getSequence: () =>
          useMatchStore.getState()
            .match?.sequence ?? 0,

        onStatusChange: (status) => {
          const store =
            useMatchStore.getState();

          store.setConnection(status);

          if (status === "live") {
            store.setError(null);
          }
        },

        onRecoveryRequired: (signal) =>
          recoverMissedDeliveries(
            matchId,
            signal
          ),

        onError: (error) => {
          console.warn(
            "[Realtime]",
            error.message
          );

          useMatchStore.getState()
            .setError(
              "Live connection interrupted. Recovering match data."
            );
        },

        onMessage: (message) => {
          const store =
            useMatchStore.getState();

          switch (message.type) {
            case "connected":
              if (
                message.matchId !== matchId
              ) {
                throw new Error(
                  "Unexpected match connection"
                );
              }

              break;

            case "ball":
              store.applyDelivery(message);
              break;

            case "commentary":
              if (
                message.matchId === matchId
              ) {
                store.applyCommentary(
                  message.entries
                );
              }

              break;

            case "replay_complete":
              if (
                message.matchId !== matchId ||
                store.match?.sequence !==
                  message.latestSequence
              ) {
                throw new Error(
                  "Replay sequence mismatch"
                );
              }

              break;

            case "pong":
              break;

            case "chat":
  if (message.matchId === matchId) {
    useChatStore.getState()
      .addMessage(message.message);
  }
  break;

case "leaderboard_updated":
case "innings_summary":
              window.dispatchEvent(
                new CustomEvent(
                  "krikbuzz:realtime",
                  { detail: message }
                )
              );

              break;

            default:
              break;
          }
        }
      }
    });

    client.start();

    return () => client.stop();
  }, [matchId, enabled]);
}
