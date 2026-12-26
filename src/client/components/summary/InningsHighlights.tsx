
import {
  useEffect,
  useState
} from "react";

import {
  Sparkles,
  RefreshCw,
  Activity
} from "lucide-react";

import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";

import {
  getInningsSummaries
} from "@/services/engagement.api";

import {
  getErrorMessage
} from "@/services/api";

import { useMatchStore } from "@/stores/match.store";

import type {
  InningsSummary,
  ServerMessage
} from "@/types/engagement";

import type {
  MatchState
} from "@/types/cricket";

function mergeSummaries(
  existing: InningsSummary[],
  incoming: InningsSummary[]
): InningsSummary[] {
  const summaries = new Map<
    string,
    InningsSummary
  >();

  for (const item of [...existing, ...incoming]) {
    const key = `${item.cycle}:${item.innings}`;
    const previous = summaries.get(key);

    if (
      previous &&
      previous.status !== "pending" &&
      item.status === "pending"
    ) continue;

    summaries.set(key, item);
  }

  return [...summaries.values()]
    .sort((a, b) => a.innings - b.innings);
}

export function InningsHighlights({
  match
}: {
  match: MatchState;
}) {
  const [selectedCycle, setSelectedCycle] =
    useState<number | null>(null);

  const cycle = selectedCycle ?? match.cycle;

  const [summaries, setSummaries] =
    useState<InningsSummary[]>([]);

  const [loading, setLoading] = useState(true);

  const [error, setError] =
    useState<string | null>(null);

  const [revision, setRevision] = useState(0);

  const connection = useMatchStore(
    (state) => state.connection
  );

  const completedInnings = match.innings.filter(
    (innings) => innings.completed
  ).length;

  useEffect(() => {
    const controller = new AbortController();

    async function load() {
      setLoading(true);
      setError(null);

      try {
        const data = await getInningsSummaries(
          match.id,
          cycle,
          controller.signal
        );

        if (!controller.signal.aborted) {
          setSummaries((previous) =>
            mergeSummaries(
              previous.filter(
                (item) => item.cycle === cycle
              ),
              data
            )
          );
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          setError(getErrorMessage(error));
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
  }, [
    match.id,
    cycle,
    revision,
    connection,
    completedInnings
  ]);

  useEffect(() => {
    function handleRealtime(event: Event) {
      const message =
        (event as CustomEvent<ServerMessage>)
          .detail;

      if (
        message?.type === "innings_summary" &&
        message.matchId === match.id &&
        message.summary.cycle === cycle
      ) {
        setSummaries((previous) =>
          mergeSummaries(
            previous.filter(
              (item) => item.cycle === cycle
            ),
            [message.summary]
          )
        );
      }
    }

    window.addEventListener(
      "krikbuzz:realtime",
      handleRealtime
    );

    return () => window.removeEventListener(
      "krikbuzz:realtime",
      handleRealtime
    );
  }, [match.id, cycle]);

  const visible = summaries.filter(
    (item) => item.cycle === cycle
  );

  return (
    <Card className="space-y-4">
      <div className="flex items-center
        justify-between gap-3">

        <div className="flex items-center gap-2">
          <Sparkles className="size-5 text-accent" />

          <h2 className="font-bold">
            Innings highlights
          </h2>
        </div>

        <Button
          variant="ghost"
          loading={loading}
          aria-label="Refresh innings highlights"
          onClick={() =>
            setRevision((value) => value + 1)
          }
        >
          <RefreshCw className="size-4" />
        </Button>
      </div>

      <label className="block space-y-1">
        <span className="text-xs text-muted">
          Match cycle
        </span>

        <select
          className="w-full rounded-lg border
            border-border bg-canvas p-2 text-sm"
          value={selectedCycle ?? "current"}
          onChange={(event) =>
            setSelectedCycle(
              event.target.value === "current"
                ? null
                : Number(event.target.value)
            )
          }
        >
          <option value="current">
            Current match #{match.cycle}
          </option>

          {Array.from(
            { length: Math.min(10, match.cycle - 1) },
            (_, index) => match.cycle - index - 1
          ).map((item) => (
            <option key={item} value={item}>
              Match #{item}
            </option>
          ))}
        </select>
      </label>

      {error && (
        <p role="alert"
          className="text-sm text-danger">
          {error}
        </p>
      )}

      {visible.length === 0 && (
        <div className="py-6 text-center">
          <Activity className="mx-auto mb-2
            size-8 text-muted" />

          <p className="text-sm text-muted">
            {loading
              ? "Loading innings highlights..."
              : cycle === match.cycle
                ? "Highlights appear after an innings finishes."
                : "No stored highlights for this match."}
          </p>
        </div>
      )}

      {visible.map((summary) => (
        <div
          key={`${summary.cycle}:${summary.innings}`}
          className="space-y-3 rounded-xl
            border border-border bg-canvas p-4"
        >
          <p className="text-xs font-semibold
            uppercase text-muted">
            Innings {summary.innings}
          </p>

          <h3 className="font-semibold">
            {summary.facts.battingTeam}
          </h3>

          <p className="text-3xl font-bold
            tabular-nums">
            {summary.facts.runs}/
            {summary.facts.wickets}
          </p>

          <p className="text-xs text-muted">
            {summary.facts.overs} overs
            {" · Run rate "}
            {summary.facts.runRate.toFixed(2)}
          </p>

          {summary.status === "pending" ? (
            <p role="status"
              className="text-sm text-muted">
              Preparing innings highlights...
            </p>
          ) : (
            <>
              <ul className="space-y-3">
                {summary.highlights.map(
                  (highlight) => (
                    <li
                      key={highlight.category}
                      className="flex items-start gap-2"
                    >
                      <Sparkles className="mt-1
                        size-4 shrink-0 text-accent" />

                      <div>
                        <p className="text-xs
                          font-semibold capitalize
                          text-accent">
                          {highlight.category}
                        </p>

                        <p className="mt-1 text-sm">
                          {highlight.text}
                        </p>
                      </div>
                    </li>
                  )
                )}
              </ul>

              <p className="border-t border-border
                pt-3 text-xs text-muted">
                {summary.status === "ready"
                  ? "AI-selected highlights"
                  : "Data-based highlights"}
                {" · Sequence "}
                {summary.asOfSequence}
              </p>
            </>
          )}
        </div>
      ))}
    </Card>
  );
}
