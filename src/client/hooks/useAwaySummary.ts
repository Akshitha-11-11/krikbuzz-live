
import { useEffect, useState } from "react";

import { useMatchStore } from "@/stores/match.store";

import { getBalls } from "@/services/match.api";

import {
  getLastVisit,
  saveLastVisit
} from "@/services/offline/visit.repository";

import {
  summarizeMissedDeliveries
} from "@/services/cricket/away.utils";

import type {
  AwaySummary
} from "@/services/cricket/away.utils";

const MAX_AWAY_DELIVERIES = 300;
const MIN_AWAY_DELIVERIES = 6;

export function useAwaySummary(
  matchId: string | undefined
) {
  const [summary, setSummary] =
    useState<AwaySummary | null>(null);

  useEffect(() => {
    if (!matchId) return;

    const controller = new AbortController();

    let checking = false;
    let initialized = false;

    async function saveProgress() {
      const { match, connection } =
        useMatchStore.getState();

      if (
        !initialized ||
        !match ||
        match.id !== matchId ||
        connection !== "live" ||
        document.visibilityState !== "visible"
      ) return;

      try {
        await saveLastVisit({
          matchId: match.id,
          sequence: match.sequence,
          cycle: match.cycle,
          visitedAt: Date.now()
        });
      } catch (error) {
        console.warn("[Visit]", error);
      }
    }

    async function checkMissed() {
      if (
        checking ||
        controller.signal.aborted ||
        document.visibilityState !== "visible"
      ) return;

      const { match, connection } =
        useMatchStore.getState();

      if (
        !match ||
        match.id !== matchId ||
        connection !== "live"
      ) return;

      checking = true;
      initialized = false;

      try {
        const visit = await getLastVisit(match.id);

        if (controller.signal.aborted) return;

        const gap = visit
          ? match.sequence - visit.sequence
          : 0;

        if (
          visit &&
          gap >= MIN_AWAY_DELIVERIES
        ) {
          const since = Math.max(
            visit.sequence,
            match.sequence - MAX_AWAY_DELIVERIES
          );

          const balls = await getBalls(
            match.id,
            since,
            MAX_AWAY_DELIVERIES,
            controller.signal
          );

          if (controller.signal.aborted) return;

          setSummary(
            summarizeMissedDeliveries(
              balls,
              visit.sequence,
              match.sequence
            )
          );
        }

        initialized = true;
        await saveProgress();

      } catch (error) {
        if (!controller.signal.aborted) {
          console.warn("[Away summary]", error);
        }
      } finally {
        checking = false;
      }
    }

    const unsubscribe =
      useMatchStore.subscribe(
        (state, previous) => {
          if (
            state.connection === "live" &&
            previous.connection !== "live"
          ) {
            void checkMissed();
          }
        }
      );

    function handleVisibility() {
      if (document.visibilityState === "visible") {
        void checkMissed();
      }
    }

    document.addEventListener(
      "visibilitychange",
      handleVisibility
    );

    const timer = window.setInterval(
      () => void saveProgress(),
      5000
    );

    void checkMissed();

    return () => {
      controller.abort();
      unsubscribe();

      window.clearInterval(timer);

      document.removeEventListener(
        "visibilitychange",
        handleVisibility
      );
    };
  }, [matchId]);

  return {
    summary,
    dismiss: () => setSummary(null)
  };
}
