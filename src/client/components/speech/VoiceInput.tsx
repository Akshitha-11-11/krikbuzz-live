
import {
  Mic,
  MicOff
} from "lucide-react";

import { Button } from "@/components/ui/Button";

import {
  useVoiceInput
} from "@/hooks/useVoiceInput";

interface Props {
  onTranscript: (text: string) => void;
  disabled?: boolean;
}

export function VoiceInput({
  onTranscript,
  disabled = false
}: Props) {
  const {
    supported,
    listening,
    error,
    start,
    stop
  } = useVoiceInput(onTranscript);

  if (!supported) {
    return (
      <p className="text-xs text-muted">
        Voice input is unavailable in this
        browser. You can still type questions.
      </p>
    );
  }

  return (
    <div className="space-y-2">
      <Button
        type="button"
        variant="secondary"
        disabled={disabled && !listening}
        aria-pressed={listening}
        onClick={listening ? stop : start}
      >
        {listening ? (
          <MicOff className="size-4 text-danger" />
        ) : (
          <Mic className="size-4" />
        )}

        {listening
          ? "Stop listening"
          : "Speak your question"}
      </Button>

      {listening && (
        <div
          role="status"
          className="flex items-center gap-2
            text-sm text-accent"
        >
          <span className="size-2 rounded-full
            bg-accent animate-pulse" />

          Listening to your question...
        </div>
      )}

      {error && (
        <p
          role="alert"
          className="text-xs text-danger"
        >
          {error}
        </p>
      )}

      <p className="text-xs text-muted">
        Microphone access is used only when
        you activate voice input. Your browser
        may process speech using an online service.
      </p>
    </div>
  );
}
