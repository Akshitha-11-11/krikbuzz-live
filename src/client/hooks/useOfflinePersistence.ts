
import { useEffect } from "react";

import { useMatchStore } from "@/stores/match.store";
import { usePreferencesStore } from "@/stores/preferences.store";

import {
  saveOfflineSnapshot
} from "@/services/offline/snapshot.repository";

export function useOfflinePersistence(): void {
  useEffect(() => {
    let saving = false;
    let lastSequence = -1;
    let lastBalls: unknown = null;

    async function persist() {
      if (saving) return;

      const {
        match,
        balls,
        connection
      } = useMatchStore.getState();

      if (
        !match ||
        connection !== "live" ||
        (
          match.sequence === lastSequence &&
          balls === lastBalls
        )
      ) return;

      saving = true;

      try {
        await saveOfflineSnapshot(
          match,
          balls,
          usePreferencesStore.getState()
            .liteMode
        );

        lastSequence = match.sequence;
        lastBalls = balls;
      } catch (error) {
        console.warn(
          "[Offline] Snapshot save failed",
          error
        );
      } finally {
        saving = false;
      }
    }

    const unsubscribe =
      useMatchStore.subscribe(
        (state, previous) => {
          if (
            state.connection === "live" &&
            previous.connection !== "live"
          ) {
            void persist();
          }
        }
      );

    const timer = window.setInterval(
      () => void persist(),
      10000
    );

    function handleVisibility() {
      if (document.visibilityState === "hidden") {
        void persist();
      }
    }

    document.addEventListener(
      "visibilitychange",
      handleVisibility
    );

    void persist();

    return () => {
      unsubscribe();
      window.clearInterval(timer);

      document.removeEventListener(
        "visibilitychange",
        handleVisibility
      );
    };
  }, []);
}
