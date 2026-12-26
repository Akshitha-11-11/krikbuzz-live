
import type {
  StoredBallEvent
} from "@/types/cricket";

export interface AwaySummary {
  deliveries: number;
  legalBalls: number;
  runs: number;
  wickets: number;
  fours: number;
  sixes: number;
  completedInnings: number;
  completedMatches: number;
  fromSequence: number;
  toSequence: number;
  truncated: boolean;
}

export function summarizeMissedDeliveries(
  balls: StoredBallEvent[],
  fromSequence: number,
  toSequence: number
): AwaySummary {
  const unique = new Map<
    number,
    StoredBallEvent
  >();

  for (const ball of balls) {
    if (
      ball.seq > fromSequence &&
      ball.seq <= toSequence
    ) {
      unique.set(ball.seq, ball);
    }
  }

  const events = [...unique.values()];

  return {
    deliveries: events.length,

    legalBalls: events.filter(
      (ball) => ball.isLegal
    ).length,

    runs: events.reduce(
      (sum, ball) => sum + ball.totalRuns,
      0
    ),

    wickets: events.filter(
      (ball) => ball.outcome.wicket !== null
    ).length,

    fours: events.filter(
      (ball) => ball.outcome.batterRuns === 4
    ).length,

    sixes: events.filter(
      (ball) => ball.outcome.batterRuns === 6
    ).length,

    completedInnings: events.filter(
      (ball) => ball.inningsCompleted
    ).length,

    completedMatches: events.filter(
      (ball) => ball.matchCompleted
    ).length,

    fromSequence,
    toSequence,

    truncated:
      events.length <
      Math.max(0, toSequence - fromSequence)
  };
}
