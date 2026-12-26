
import {
  useEffect,
  useRef,
  useState
} from "react";

import type { FormEvent } from "react";

import {
  MessagesSquare,
  Send,
  ShieldCheck,
  RefreshCw
} from "lucide-react";

import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { AuthPanel } from "@/components/auth/AuthPanel";

import { useAuthStore } from "@/stores/auth.store";
import { useChatStore } from "@/stores/chat.store";
import { useMatchStore } from "@/stores/match.store";

import {
  getChatHistory,
  sendChatMessage
} from "@/services/engagement.api";

import {
  getEngagementError
} from "@/services/engagement.errors";

import { getErrorMessage } from "@/services/api";

export function ChatPanel({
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

  const messages = useChatStore(
    (state) => state.messages
  );

  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(true);

  const [error, setError] =
    useState<string | null>(null);

  const [historyError, setHistoryError] =
    useState<string | null>(null);

  const [revision, setRevision] = useState(0);

  const listRef = useRef<HTMLDivElement>(null);
  const followLatest = useRef(true);
  const submitting = useRef(false);

  const visibleMessages = messages.filter(
    (message) => message.matchId === matchId
  );

  useEffect(() => {
    const controller = new AbortController();

    async function load() {
      setLoading(true);
      setHistoryError(null);

      try {
        const history = await getChatHistory(
          matchId,
          controller.signal
        );

        if (!controller.signal.aborted) {
          useChatStore.getState()
            .mergeMessages(history);
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          setHistoryError(getErrorMessage(error));
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    if (connection !== "offline") {
      void load();
    } else {
      setLoading(false);
    }

    return () => controller.abort();
  }, [matchId, connection, revision]);

  useEffect(() => {
    const list = listRef.current;

    if (list && followLatest.current) {
      list.scrollTop = list.scrollHeight;
    }
  }, [messages]);

  async function submit(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    const message = text.trim();

    if (
      !token ||
      !message ||
      message.length > 280 ||
      submitting.current ||
      connection !== "live"
    ) return;

    submitting.current = true;
    setSending(true);
    setError(null);

    try {
      const accepted = await sendChatMessage(
        matchId,
        message,
        token
      );

      followLatest.current = true;

      useChatStore.getState()
        .addMessage(accepted);

      setText("");
    } catch (error) {
      setError(
        getEngagementError(error, token)
      );
    } finally {
      submitting.current = false;
      setSending(false);
    }
  }

  return (
    <div className="space-y-4">
      <Card className="space-y-4">
        <div className="flex flex-wrap
          items-center justify-between gap-3">

          <div className="flex items-center gap-3">
            <MessagesSquare
              className="size-6 text-accent"
            />

            <div>
              <h2 className="text-lg font-bold">
                Fan chat
              </h2>

              <p className="text-xs text-muted">
                Live conversation with fellow fans
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="flex items-center
              gap-1 text-xs text-accent">
              <ShieldCheck className="size-4" />
              AI moderated
            </span>

            <Button
              variant="ghost"
              loading={loading}
              aria-label="Refresh chat history"
              onClick={() =>
                setRevision((value) => value + 1)
              }
            >
              <RefreshCw className="size-4" />
            </Button>
          </div>
        </div>

        {historyError && (
          <p role="alert"
            className="text-sm text-warning">
            {historyError}
          </p>
        )}

        <div
          ref={listRef}
          role="log"
          aria-label="Fan messages"
          aria-live="polite"
          className="h-80 space-y-4 overflow-y-auto
            rounded-xl border border-border
            bg-canvas p-4"
          onScroll={(event) => {
            const list = event.currentTarget;

            followLatest.current =
              list.scrollHeight -
              list.scrollTop -
              list.clientHeight < 80;
          }}
        >
          {visibleMessages.length === 0 && (
            <p className="py-10 text-center
              text-sm text-muted">
              {loading
                ? "Loading conversation..."
                : "No messages yet. Start the conversation!"}
            </p>
          )}

          {visibleMessages.map((message) => {
            const own = message.userId === user?.id;

            return (
              <div
                key={message.id}
                className={`flex gap-3 ${
                  own ? "flex-row-reverse" : ""
                }`}
              >
                <div className="flex size-9
                  shrink-0 items-center justify-center
                  rounded-full bg-accent-soft
                  font-bold text-accent">
                  {message.name.charAt(0).toUpperCase()}
                </div>

                <div className={`min-w-0 max-w-[85%]
                  ${own ? "text-right" : ""}`}>

                  <div className="mb-1 flex flex-wrap
                    items-center gap-2 text-xs">

                    <span className="font-semibold">
                      {own ? "You" : message.name}
                    </span>

                    {message.role === "admin" && (
                      <span className="text-accent">
                        Admin
                      </span>
                    )}

                    <time
                      className="text-muted"
                      dateTime={new Date(
                        message.timestamp
                      ).toISOString()}
                    >
                      {new Date(
                        message.timestamp
                      ).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit"
                      })}
                    </time>
                  </div>

                  <p className={`whitespace-pre-wrap
                    break-words rounded-xl p-3 text-sm
                    ${own
                      ? "bg-accent-soft"
                      : "bg-elevated"}`}>
                    {message.text}
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        {user && token ? (
          <form
            onSubmit={submit}
            className="space-y-2"
          >
            <label
              htmlFor="fan-message"
              className="sr-only"
            >
              Chat message
            </label>

            <div className="flex items-end gap-2">
              <textarea
                id="fan-message"
                rows={2}
                value={text}
                maxLength={280}
                disabled={sending}
                onChange={(event) =>
                  setText(event.target.value)
                }
                placeholder="Share your thoughts..."
                className="min-w-0 flex-1 resize-none
                  rounded-lg border border-border
                  bg-canvas p-3 text-sm"
              />

              <Button
                type="submit"
                loading={sending}
                disabled={
                  !text.trim() ||
                  connection !== "live"
                }
                aria-label="Send chat message"
              >
                <Send className="size-4" />
              </Button>
            </div>

            <div className="flex justify-between
              gap-2 text-xs text-muted">
              <span>Respect fellow fans</span>
              <span>{text.length}/280</span>
            </div>

            {sending && (
              <p role="status"
                className="text-xs text-muted">
                Checking message with AI moderation...
              </p>
            )}

            {connection !== "live" && (
              <p role="status"
                className="text-sm text-warning">
                Sending is paused until reconnection.
              </p>
            )}
          </form>
        ) : (
          <p className="text-sm text-muted">
            Sign in to participate in the conversation.
          </p>
        )}

        {error && (
          <p role="alert"
            className="text-sm text-danger">
            {error}
          </p>
        )}
      </Card>

      {!user && <AuthPanel />}
    </div>
  );
}
