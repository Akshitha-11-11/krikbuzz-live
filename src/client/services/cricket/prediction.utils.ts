
import type {
  MatchState,
  StoredBallEvent,
  InningsNumber
} from "@/types/cricket";

export interface PredictionWindow {
  innings: InningsNumber;
  over: number;
  available: boolean;
  reason: string | null;
}

export function getPredictionWindows(
  match: MatchState,
  balls: StoredBallEvent[]
): PredictionWindow[] {
  if (match.status !== "live") {
    return [];
  }

  const windows: PredictionWindow[] = [];

  const innings = match.innings.find(
    (item) =>
      item.number === match.currentInnings
  );

  if (!innings || innings.completed) {
    return [];
  }

  const currentOver =
    Math.floor(
      innings.legalBalls /
      match.config.ballsPerOver
    ) + 1;

  const currentOverStarted =
    innings.legalBalls %
      match.config.ballsPerOver !== 0 ||
    balls.some(
      (ball) =>
        ball.cycle === match.cycle &&
        ball.innings === innings.number &&
        ball.over === currentOver &&
        ball.seq <= match.sequence
    );

  for (
    let over = currentOver;
    over <= match.config.oversPerInnings;
    over++
  ) {
    const locked =
      over === currentOver &&
      currentOverStarted;

    windows.push({
      innings: innings.number,
      over,
      available: !locked,
      reason: locked
        ? "This over has already started"
        : null
    });
  }

  return windows;
}
