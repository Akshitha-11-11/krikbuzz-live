import { useState } from "react";

import {
  Volume2,
  VolumeX
} from "lucide-react";

import {
  usePreferencesStore
} from "@/stores/preferences.store";

import {
  isSpeechSupported,
  isAudioActivated,
  activateAudio,
  deactivateAudio
} from "@/services/speech/synthesis";

import { Button } from "@/components/ui/Button";

export function AudioCommentaryControl() {
  const enabled = usePreferencesStore(
    state => state.audioCommentary
  );

  const setEnabled = usePreferencesStore(
    state => state.setAudioCommentary
  );

  const liteMode = usePreferencesStore(
    state => state.liteMode
  );

  const [activated, setActivated] =
    useState(isAudioActivated);

  const [message, setMessage] =
    useState("");

  const supported = isSpeechSupported();

  const playing =
    enabled && activated && !liteMode;

  function toggle() {
    setMessage("");

    if (playing) {
      deactivateAudio();

      setActivated(false);
      setEnabled(false);

      return;
    }

    // Start speech directly from the user's click.

    const playback = activateAudio();

    setActivated(true);
    setEnabled(true);

    void playback.then(success => {
      if (
        !success &&
        isAudioActivated()
      ) {
        setMessage(
          "Audio playback could not start. Check browser sound settings and try again."
        );
      }
    });
  }

  return (
    <div className="space-y-2">
      <Button
        type="button"
        variant="secondary"
        aria-pressed={playing}
        disabled={!supported || liteMode}
        onClick={toggle}
      >
        {playing ? (
          <Volume2 className="size-4 text-accent" />
        ) : (
          <VolumeX className="size-4" />
        )}

        {playing
          ? "Audio on"
          : enabled
            ? "Resume audio"
            : "Audio off"}
      </Button>

      {!supported && (
        <p className="text-xs text-muted">
          Audio commentary is unavailable
          in this browser.
        </p>
      )}

      {liteMode && (
        <p className="text-xs text-muted">
          Audio is paused in Lite Mode.
        </p>
      )}

      {message && (
        <p
          role="status"
          className="text-xs text-warning"
        >
          {message}
        </p>
      )}
    </div>
  );
}