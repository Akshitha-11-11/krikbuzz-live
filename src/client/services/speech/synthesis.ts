const activeUtterances = new Map<
  SpeechSynthesisUtterance,
  (success: boolean) => void
>();

let audioActivated = false;

export function isSpeechSupported(): boolean {
  return (
    "speechSynthesis" in window &&
    "SpeechSynthesisUtterance" in window
  );
}

export function isAudioActivated(): boolean {
  return audioActivated;
}

export function stopSpeaking(): void {
  if (!isSpeechSupported()) return;

  for (const finish of [
    ...activeUtterances.values()
  ]) {
    finish(false);
  }

  window.speechSynthesis.cancel();
}

export function activateAudio(): Promise<boolean> {
  audioActivated = true;

  return speakCommentary(
    "Audio commentary enabled."
  );
}

export function deactivateAudio(): void {
  audioActivated = false;
  stopSpeaking();
}

export function speakCommentary(
  text: string
): Promise<boolean> {
  return new Promise((resolve) => {
    if (
      !isSpeechSupported() ||
      !text.trim()
    ) {
      resolve(false);
      return;
    }

    const synth = window.speechSynthesis;

    const utterance =
      new SpeechSynthesisUtterance(
        text.slice(0, 280)
      );

    const voices = synth.getVoices();

    const preferredVoice =
      voices.find(
        voice =>
          voice.localService &&
          voice.lang === "en-IN"
      ) ??
      voices.find(
        voice =>
          voice.localService &&
          voice.lang.startsWith("en")
      ) ??
      voices.find(
        voice =>
          voice.lang.startsWith("en")
      );

    if (preferredVoice) {
      utterance.voice = preferredVoice;
      utterance.lang = preferredVoice.lang;
    } else {
      utterance.lang = "en-IN";
    }

    utterance.rate = 1.1;
    utterance.pitch = 1;
    utterance.volume = 1;

    let finished = false;
    let timeout = 0;

    function finish(success: boolean) {
      if (finished) return;

      finished = true;

      window.clearTimeout(timeout);

      activeUtterances.delete(utterance);

      resolve(success);
    }

    activeUtterances.set(
      utterance,
      finish
    );

    utterance.onend = () => finish(true);

    utterance.onerror = (event) => {
      if (!finished) {
        console.warn(
          "[Audio commentary]",
          event.error
        );
      }

      finish(false);
    };

    timeout = window.setTimeout(() => {
      console.warn(
        "[Audio commentary] Playback timed out"
      );

      stopSpeaking();
    }, 18000);

    try {
      if (synth.paused) {
        synth.resume();
      }

      synth.speak(utterance);
    } catch (error) {
      console.warn(
        "[Audio commentary]",
        error
      );

      finish(false);
    }
  });
}
