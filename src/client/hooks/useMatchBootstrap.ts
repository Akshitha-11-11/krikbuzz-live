
import { useEffect, useState } from "react";

import {
  getMatch,
  getBalls,
  DEMO_MATCH_ID
} from "@/services/match.api";

import {
  getErrorMessage
} from "@/services/api";

import {
  useMatchStore
} from "@/stores/match.store";

import {
  usePreferencesStore
} from "@/stores/preferences.store";

import {
  loadOfflineSnapshot
} from "@/services/offline/snapshot.repository";

export function useMatchBootstrap() {
  const [attempt, setAttempt] = useState(0);

  function retry() {
    setAttempt((value) => value + 1);
  }

  useEffect(() => {
    const controller = new AbortController();

    async function load() {
      const store = useMatchStore.getState();

      store.setError(null);
      store.setLoading(true);
      store.setConnection("connecting");

      try {
        if (!navigator.onLine) {
          throw new Error("Device is offline");
        }

        const match = await getMatch(
          DEMO_MATCH_ID,
          controller.signal
        );

        const historySize =
          usePreferencesStore.getState()
            .liteMode ? 30 : 120;

        const balls = await getBalls(
          match.id,
          Math.max(
            0,
            match.sequence - historySize
          ),
          historySize,
          controller.signal
        );

        if (controller.signal.aborted) return;

        const current =
          useMatchStore.getState();

        current.mergeBalls(
          balls.filter(
            (ball) =>
              ball.seq <= match.sequence
          )
        );

        current.setSnapshot(match);
        current.setConnection("idle");
        current.setLoading(false);

      } catch (error) {
        if (controller.signal.aborted) return;

        let cached = null;

        try {
          cached = await loadOfflineSnapshot(
            DEMO_MATCH_ID
          );
        } catch (storageError) {
          console.warn(
            "[Offline] Unable to restore snapshot",
            storageError
          );
        }

        if (controller.signal.aborted) return;

        const current =
          useMatchStore.getState();

        if (cached) {
          current.mergeBalls(cached.balls);
          current.setSnapshot(cached.match);
          current.setLoading(false);

          current.setConnection(
            navigator.onLine
              ? "reconnecting"
              : "offline"
          );

          current.setError(null);
          return;
        }

        if (current.match) {
          current.setLoading(false);

          current.setConnection(
            navigator.onLine
              ? "reconnecting"
              : "offline"
          );

          current.setError(null);
          return;
        }

        current.setError(
          navigator.onLine
            ? getErrorMessage(error)
            : "No saved scorecard is available. Connect to the internet to load your first match."
        );

        current.setConnection(
          navigator.onLine
            ? "error"
            : "offline"
        );

        current.setLoading(false);
      }
    }

    function handleOnline() {
      if (!useMatchStore.getState().match) {
        retry();
      }
    }

    window.addEventListener(
      "online",
      handleOnline
    );

    void load();

    return () => {
      controller.abort();

      window.removeEventListener(
        "online",
        handleOnline
      );
    };
  }, [attempt]);

  return { retry };
}
