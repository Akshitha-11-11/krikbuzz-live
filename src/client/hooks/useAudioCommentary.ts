import { useEffect } from "react";

import {
  useMatchStore
} from "@/stores/match.store";

import {
  usePreferencesStore
} from "@/stores/preferences.store";

import {
  isSpeechSupported,
  isAudioActivated,
  speakCommentary,
  stopSpeaking
} from "@/services/speech/synthesis";

const MAX_AUDIO_QUEUE = 4;

export function useAudioCommentary(): void {
  const enabled = usePreferencesStore(
    state => state.audioCommentary
  );

  const liteMode = usePreferencesStore(
    state => state.liteMode
  );

  useEffect(() => {
    if (
      !enabled ||
      liteMode ||
      !isSpeechSupported()
    ) return;

    let disposed = false;
    let speaking = false;

    let baseline =
      useMatchStore.getState()
        .match?.sequence ?? 0;

    const seen = new Set<number>();

    let queue: {
      seq: number;
      text: string;
    }[] = [];

    async function drain() {
      if (speaking || disposed) return;

      speaking = true;

      try {
        while (
          !disposed &&
          isAudioActivated() &&
          queue.length > 0
        ) {
          const next = queue.shift();

          if (next) {
            await speakCommentary(
              next.text
            );
          }
        }
      } finally {
        speaking = false;
      }
    }

    const unsubscribe =
      useMatchStore.subscribe(
        (state, previous) => {
          if (disposed) return;

          const latest =
            state.match?.sequence ?? baseline;

          if (
            !isAudioActivated() ||
            state.connection !== "live"
          ) {
            queue = [];

            seen.clear();

            baseline = latest;

            if (
              previous.connection === "live" &&
              state.connection !== "live"
            ) {
              stopSpeaking();
            }

            return;
          }

          if (
            previous.connection !== "live"
          ) {
            baseline = latest;

            seen.clear();

            return;
          }

          const recent = state.balls
            .filter(
              ball =>
                ball.seq > baseline &&
                ball.seq <= latest &&
                !seen.has(ball.seq)
            )
            .sort(
              (a, b) => a.seq - b.seq
            );

          for (const ball of recent) {
            // Do not let a pending commentary
            // entry block newer ready entries.

            if (
              ball.commentaryStatus ===
                "pending" ||
              !ball.commentary
            ) {
              continue;
            }

            seen.add(ball.seq);

            queue.push({
              seq: ball.seq,
              text: ball.commentary
            });
          }

          // Bound the duplicate tracking memory.

          const cutoff = Math.max(
            baseline,
            latest - 300
          );

          for (const sequence of seen) {
            if (sequence <= cutoff) {
              seen.delete(sequence);
            }
          }

          baseline = cutoff;

          queue = queue.slice(
            -MAX_AUDIO_QUEUE
          );

          void drain();
        }
      );

    return () => {
      disposed = true;

      queue = [];

      seen.clear();

      unsubscribe();

      stopSpeaking();
    };

  }, [enabled, liteMode]);
}