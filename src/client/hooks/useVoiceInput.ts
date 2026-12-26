
import {
  useEffect,
  useRef,
  useState
} from "react";

import {
  getSpeechRecognition
} from "@/services/speech/speech.types";

import type {
  BrowserSpeechRecognition
} from "@/services/speech/speech.types";

export function useVoiceInput(
  onTranscript: (text: string) => void
) {
  const recognitionRef =
    useRef<BrowserSpeechRecognition | null>(
      null
    );

  const callbackRef = useRef(onTranscript);

  const [listening, setListening] =
    useState(false);

  const [error, setError] =
    useState<string | null>(null);

  const supported =
    Boolean(getSpeechRecognition());

  useEffect(() => {
    callbackRef.current = onTranscript;
  }, [onTranscript]);

  useEffect(() => {
    return () => {
      const recognition =
        recognitionRef.current;

      if (recognition) {
        recognition.onstart = null;
        recognition.onend = null;
        recognition.onresult = null;
        recognition.onerror = null;

        recognition.abort();
      }

      recognitionRef.current = null;
    };
  }, []);

  function start() {
    if (recognitionRef.current) return;

    const Recognition =
      getSpeechRecognition();

    if (!Recognition) {
      setError(
        "Voice input is not supported in this browser."
      );

      return;
    }

    if (!navigator.onLine) {
      setError(
        "Connect to the internet to use voice input."
      );

      return;
    }

    setError(null);

    const recognition = new Recognition();

    recognition.lang = "en-IN";
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => {
      setListening(true);
    };

    recognition.onresult = (event) => {
      const transcripts: string[] = [];

      for (
        let i = event.resultIndex;
        i < event.results.length;
        i++
      ) {
        const result = event.results[i];

        if (result.isFinal) {
          transcripts.push(
            result[0].transcript
          );
        }
      }

      const transcript =
        transcripts.join(" ").trim();

      if (transcript) {
        callbackRef.current(
          transcript.slice(0, 300)
        );
      }
    };

    recognition.onerror = (event) => {
      const messages: Record<string, string> = {
        "not-allowed":
          "Microphone permission was denied.",

        "audio-capture":
          "No available microphone was found.",

        "no-speech":
          "No speech detected. Please try again.",

        "network":
          "Voice recognition requires a working connection.",

        "service-not-allowed":
          "Voice recognition is unavailable."
      };

      if (event.error !== "aborted") {
        setError(
          messages[event.error] ??
          "Voice recognition failed."
        );
      }

      setListening(false);
    };

    recognition.onend = () => {
      recognitionRef.current = null;
      setListening(false);
    };

    recognitionRef.current = recognition;

    try {
      recognition.start();
      setListening(true);
    } catch {
      recognitionRef.current = null;
      setListening(false);

      setError(
        "Unable to start voice recognition."
      );
    }
  }

  function stop() {
    recognitionRef.current?.stop();
  }

  return {
    supported,
    listening,
    error,
    start,
    stop
  };
}
