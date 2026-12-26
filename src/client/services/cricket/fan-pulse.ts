
import type {
  MatchState,
  StoredBallEvent
} from "@/types/cricket";

export interface FanPulse {
  score: number;

  intensity:
    | "Calm"
    | "Building"
    | "High"
    | "Electric";

  boundaries: number;
  wickets: number;
  runs: number;
  deliveries: number;
  trend: number[];
}

export function calculateFanPulse(
  match: MatchState,
  balls: StoredBallEvent[]
): FanPulse {
  const recent = balls
    .filter(
      (ball) =>
        ball.cycle === match.cycle &&
        ball.innings === match.currentInnings &&
        ball.seq <= match.sequence
    )
    .slice(-12);

  function eventIntensity(
    ball: StoredBallEvent
  ): number {
    if (ball.outcome.wicket) return 100;
    if (ball.outcome.batterRuns === 6) return 95;
    if (ball.outcome.batterRuns === 4) return 80;
    if (!ball.isLegal) return 55;

    return Math.min(
      65,
      20 + ball.totalRuns * 15
    );
  }

  const trend = recent.map(eventIntensity);

  const weightedTotal = trend.reduce(
    (sum, value, index) =>
      sum + value * (index + 1),
    0
  );

  const weight = trend.reduce(
    (sum, _, index) => sum + index + 1,
    0
  );

  const score = weight
    ? Math.round(weightedTotal / weight)
    : 0;

  const intensity =
    score >= 80 ? "Electric" :
    score >= 60 ? "High" :
    score >= 35 ? "Building" :
    "Calm";

  return {
    score,
    intensity,
    trend,

    boundaries: recent.filter(
      (ball) =>
        ball.outcome.batterRuns === 4 ||
        ball.outcome.batterRuns === 6
    ).length,

    wickets: recent.filter(
      (ball) => ball.outcome.wicket !== null
    ).length,

    runs: recent.reduce(
      (sum, ball) => sum + ball.totalRuns,
      0
    ),

    deliveries: recent.length
  };
}
