
export interface SpeechRecognitionResultEvent
  extends Event {
  resultIndex: number;

  results: ArrayLike<{
    isFinal: boolean;

    [index: number]: {
      transcript: string;
      confidence: number;
    };
  }>;
}

export interface SpeechRecognitionErrorEvent
  extends Event {
  error: string;
  message?: string;
}

export interface BrowserSpeechRecognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;

  onstart: (() => void) | null;
  onend: (() => void) | null;

  onresult:
    | ((event: SpeechRecognitionResultEvent) => void)
    | null;

  onerror:
    | ((event: SpeechRecognitionErrorEvent) => void)
    | null;

  start(): void;
  stop(): void;
  abort(): void;
}

export type SpeechRecognitionConstructor =
  new () => BrowserSpeechRecognition;

export function getSpeechRecognition():
  SpeechRecognitionConstructor | null {

  const browser = window as Window & {
    SpeechRecognition?:
      SpeechRecognitionConstructor;

    webkitSpeechRecognition?:
      SpeechRecognitionConstructor;
  };

  return browser.SpeechRecognition ??
    browser.webkitSpeechRecognition ??
    null;
}
