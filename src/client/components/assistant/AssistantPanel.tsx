
import {
  useRef,
  useState
} from "react";

import type { FormEvent } from "react";

import {
  Sparkles,
  Send,
  ShieldCheck,
  Trash2
} from "lucide-react";

import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { AuthPanel } from "@/components/auth/AuthPanel";

import { useAuthStore } from "@/stores/auth.store";
import { useMatchStore } from "@/stores/match.store";

import {
  askQuestion
} from "@/services/engagement.api";

import {
  getEngagementError
} from "@/services/engagement.errors";

import type {
  AskResponse
} from "@/types/engagement";

import {
  VoiceInput
} from "@/components/speech/VoiceInput";

interface ConversationEntry {
  id: string;
  question: string;
  response: AskResponse;
}

const suggestions = [
  "What is the current score?",
  "Who is the highest scorer?",
  "Who has taken the most wickets?",
  "How many balls are remaining?",
  "What happened on the last ball?",
  "Which teams are playing?"
];

export function AssistantPanel({
  matchId
}: {
  matchId: string;
}) {
  const user = useAuthStore(
    (state) => state.user
  );

  const token = useAuthStore(
    (state) => state.token
  );

  const connection = useMatchStore(
    (state) => state.connection
  );

  const [question, setQuestion] = useState("");

  const [conversation, setConversation] =
    useState<ConversationEntry[]>([]);

  const [loading, setLoading] = useState(false);

  const [pendingQuestion, setPendingQuestion] =
    useState<string | null>(null);

  const [error, setError] =
    useState<string | null>(null);

  const submitting = useRef(false);

  async function ask(value: string) {
    const input = value.trim();

    if (
      !token ||
      input.length < 3 ||
      input.length > 300 ||
      submitting.current ||
      connection !== "live"
    ) return;

    submitting.current = true;

    setLoading(true);
    setError(null);
    setPendingQuestion(input);

    try {
      const response = await askQuestion(
        matchId,
        input,
        token
      );

      if (
        useAuthStore.getState().token !== token
      ) return;

      setConversation((previous) => [
        ...previous,
        {
          id: crypto.randomUUID(),
          question: input,
          response
        }
      ].slice(-20));

      setQuestion("");
    } catch (error) {
      setError(
        getEngagementError(error, token)
      );
    } finally {
      submitting.current = false;
      setLoading(false);
      setPendingQuestion(null);
    }
  }

  function submit(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();
    void ask(question);
  }

  if (!user || !token) {
    return (
      <div className="space-y-4">
        <Card>
          <Sparkles
            className="mb-3 size-7 text-accent"
          />

          <h2 className="text-lg font-bold">
            AI cricket assistant
          </h2>

          <p className="mt-2 text-sm text-muted">
            Sign in to explore live scores,
            player statistics and match insights.
          </p>
        </Card>

        <AuthPanel />
      </div>
    );
  }

  return (
    <Card className="space-y-5">
      <div className="flex items-center
        justify-between gap-3">

        <div className="flex items-center gap-3">
          <Sparkles className="size-6 text-accent" />

          <div>
            <h2 className="text-lg font-bold">
              AI cricket assistant
            </h2>

            <p className="text-xs text-muted">
              Grounded in stored match data
            </p>
          </div>
        </div>

        <Button
          variant="ghost"
          disabled={loading}
          aria-label="Clear conversation"
          onClick={() => {
            setConversation([]);
            setError(null);
          }}
        >
          <Trash2 className="size-4" />
        </Button>
      </div>

      <div className="flex items-center gap-2
        rounded-lg bg-accent-soft p-3
        text-sm text-accent">

        <ShieldCheck className="size-5 shrink-0" />

        Answers are restricted to available
        match information.
      </div>

      {conversation.length === 0 && !loading && (
        <div className="space-y-3">
          <h3 className="text-sm font-semibold">
            Try asking
          </h3>

          <div className="grid gap-2 sm:grid-cols-2">
            {suggestions.map((item) => (
              <button
                key={item}
                type="button"
                disabled={connection !== "live"}
                onClick={() => {
                  setQuestion(item);
                  void ask(item);
                }}
                className="rounded-lg border
                  border-border bg-canvas p-3
                  text-left text-sm
                  hover:border-accent
                  disabled:opacity-50"
              >
                {item}
              </button>
            ))}
          </div>
        </div>
      )}

      <div
        role="log"
        aria-label="Assistant conversation"
        aria-live="polite"
        className="max-h-[480px] space-y-4
          overflow-y-auto"
      >
        {conversation.map((entry) => (
          <div key={entry.id}
            className="space-y-3">

            <div className="ml-auto w-fit
              max-w-[90%] rounded-xl
              bg-accent-soft p-3 text-sm">
              {entry.question}
            </div>

            <div className="rounded-xl
              border border-border
              bg-canvas p-4">

              <div className="mb-2 flex
                items-center gap-2
                text-xs font-semibold text-accent">

                <Sparkles className="size-4" />

                {entry.response.source === "ai"
                  ? "AI match insight"
                  : "Data-based fallback"}
              </div>

              <p className="whitespace-pre-wrap
                break-words text-sm leading-relaxed">
                {entry.response.answer}
              </p>

              <p className="mt-3 text-xs text-muted">
                {entry.response.grounded
                  ? "Grounded answer"
                  : "Answer unavailable or unsupported"}
                {" · Match #"}
                {entry.response.cycle}
                {" · Sequence "}
                {entry.response.asOfSequence}
              </p>
            </div>
          </div>
        ))}

        {loading && (
          <div className="space-y-3">
            <p className="ml-auto w-fit
              max-w-[90%] rounded-xl
              bg-accent-soft p-3 text-sm">
              {pendingQuestion}
            </p>

            <p role="status"
              className="text-sm text-muted">
              Analysing available match data...
            </p>
          </div>
        )}
      </div>

      <form onSubmit={submit}
        className="space-y-2">

        <label htmlFor="assistant-question"
          className="sr-only">
          Ask a cricket question
        </label>

        <div className="flex items-end gap-2">
          <textarea
            id="assistant-question"
            rows={2}
            value={question}
            maxLength={300}
            disabled={loading}
            onChange={(event) =>
              setQuestion(event.target.value)
            }
            placeholder="Ask about the match..."
            className="min-w-0 flex-1 resize-none
              rounded-lg border border-border
              bg-canvas p-3 text-sm"
          />

          <VoiceInput
  onTranscript={setQuestion}
  disabled={
    loading || connection !== "live"
  }
/>

          <Button
            type="submit"
            loading={loading}
            disabled={
              question.trim().length < 3 ||
              connection !== "live"
            }
            aria-label="Ask assistant"
          >
            <Send className="size-4" />
          </Button>
        </div>

        <p className="text-right text-xs text-muted">
          {question.length}/300
        </p>
      </form>

      {connection !== "live" && (
        <p role="status"
          className="text-sm text-warning">
          Reconnect to ask new questions.
        </p>
      )}

      {error && (
        <p role="alert"
          className="text-sm text-danger">
          {error}
        </p>
      )}
    </Card>
  );
}
