
import { MessageSquare } from "lucide-react";

import { Card } from "@/components/ui/Card";

import {
  BallIndicator
} from "@/components/scoreboard/Scoreboard";

import type {
  MatchState,
  StoredBallEvent
} from "@/types/cricket";

import {
  getBallPosition,
  getDeliveryDescription
} from "@/utils/cricket";

export function CommentaryFeed({
  match,
  balls
}: {
  match: MatchState;
  balls: StoredBallEvent[];
}) {
  const deliveries = balls
    .filter(
      (ball) =>
        ball.cycle === match.cycle &&
        ball.seq <= match.sequence
    )
    .slice(-40)
    .reverse();

  return (
    <Card>
      <div className="mb-4 flex
        items-center justify-between gap-2">

        <div className="flex items-center gap-2">
          <MessageSquare
            className="size-5 text-accent"
          />

          <h2 className="font-semibold">
            Ball-by-ball commentary
          </h2>
        </div>

        <span className="text-xs text-muted">
          AI-assisted
        </span>
      </div>

      {deliveries.length === 0 ? (
        <p className="py-8 text-center
          text-sm text-muted">
          Waiting for the first delivery.
        </p>
      ) : (
        <ol className="max-h-[560px]
          divide-y divide-border
          overflow-y-auto pr-1">

          {deliveries.map((ball) => (
            <li
              key={ball.seq}
              className="flex gap-3 py-4"
            >
              <div className="flex w-12
                shrink-0 flex-col items-center
                gap-2">

                <span className="text-xs
                  font-semibold tabular-nums">
                  {getBallPosition(ball)}
                </span>

                <BallIndicator ball={ball} />
              </div>

              <div className="min-w-0 flex-1">
                <p className="text-sm
                  leading-relaxed">
                  {ball.commentary ??
                    getDeliveryDescription(
                      match,
                      ball
                    )}
                </p>

                <div className="mt-2 flex
                  flex-wrap items-center gap-2
                  text-xs text-muted">

                  <span>
                    {ball.score.runs}/
                    {ball.score.wickets}
                  </span>

                  <span>·</span>

                  <span>
                    Innings {ball.innings}
                  </span>

                  <span>·</span>

                  <span>
                    {ball.commentaryStatus === "ready"
                      ? "AI-assisted"
                      : ball.commentaryStatus === "pending"
                        ? "AI pending"
                        : "Match commentary"}
                  </span>
                </div>
              </div>
            </li>
          ))}
        </ol>
      )}
    </Card>
  );
}
