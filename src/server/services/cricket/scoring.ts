
import type {
  DeliveryType,
  DeliveryOutcome,
  MatchConfig,
} from "../../types/cricket";

import { T20_CONFIG } from "./constants";

// Round calculated statistics to two decimal places.

function roundToTwo(value: number): number {
  return Math.round(value * 100) / 100;
}

// Validate non-negative integer inputs.

function assertNonNegativeInteger(
  value: number,
  name: string
): void {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new Error(
      `${name} must be a non-negative safe integer`
    );
  }
}

function assertBallsPerOver(
  ballsPerOver: number
): void {
  if (
    !Number.isSafeInteger(ballsPerOver) ||
    ballsPerOver <= 0
  ) {
    throw new Error(
      "ballsPerOver must be a positive integer"
    );
  }
}

// Convert legal deliveries to cricket over notation.

export function formatOvers(
  legalBalls: number,
  ballsPerOver: number = T20_CONFIG.ballsPerOver
): string {
  assertNonNegativeInteger(
    legalBalls,
    "legalBalls"
  );

  assertBallsPerOver(ballsPerOver);

  const overs = Math.floor(
    legalBalls / ballsPerOver
  );

  const balls = legalBalls % ballsPerOver;

  return `${overs}.${balls}`;
}

// Determine whether a delivery is legal.

export function isLegalDelivery(
  type: DeliveryType
): boolean {
  return type !== "wide" && type !== "no-ball";
}

// Calculate total team runs from a delivery.

export function getTotalRuns(
  outcome: DeliveryOutcome
): number {
  assertNonNegativeInteger(
    outcome.batterRuns,
    "batterRuns"
  );

  assertNonNegativeInteger(
    outcome.extraRuns,
    "extraRuns"
  );

  const total =
    outcome.batterRuns + outcome.extraRuns;

  assertNonNegativeInteger(total, "totalRuns");

  return total;
}

// Calculate the remaining legal deliveries.

export function getRemainingBalls(
  legalBalls: number,
  config: Readonly<MatchConfig> = T20_CONFIG
): number {
  assertNonNegativeInteger(
    legalBalls,
    "legalBalls"
  );

  assertNonNegativeInteger(
    config.oversPerInnings,
    "oversPerInnings"
  );

  assertBallsPerOver(config.ballsPerOver);

  const maximumBalls =
    config.oversPerInnings *
    config.ballsPerOver;

  assertNonNegativeInteger(
    maximumBalls,
    "maximumBalls"
  );

  return Math.max(
    0,
    maximumBalls - legalBalls
  );
}

// Calculate current team run rate.

export function getRunRate(
  runs: number,
  legalBalls: number,
  ballsPerOver: number = T20_CONFIG.ballsPerOver
): number {
  assertNonNegativeInteger(runs, "runs");

  assertNonNegativeInteger(
    legalBalls,
    "legalBalls"
  );

  assertBallsPerOver(ballsPerOver);

  if (legalBalls === 0) {
    return 0;
  }

  return roundToTwo(
    (runs * ballsPerOver) / legalBalls
  );
}

// Calculate remaining runs needed to win.

export function getRunsRequired(
  target: number,
  currentRuns: number
): number {
  assertNonNegativeInteger(target, "target");

  assertNonNegativeInteger(
    currentRuns,
    "currentRuns"
  );

  return Math.max(0, target - currentRuns);
}

// Calculate required run rate.

export function getRequiredRunRate(
  target: number,
  currentRuns: number,
  remainingBalls: number,
  ballsPerOver: number = T20_CONFIG.ballsPerOver
): number | null {
  assertNonNegativeInteger(
    remainingBalls,
    "remainingBalls"
  );

  assertBallsPerOver(ballsPerOver);

  const runsRequired = getRunsRequired(
    target,
    currentRuns
  );

  if (runsRequired === 0) {
    return 0;
  }

  if (remainingBalls === 0) {
    return null;
  }

  return roundToTwo(
    (runsRequired * ballsPerOver) /
      remainingBalls
  );
}

// Calculate individual batting strike rate.

export function getStrikeRate(
  runs: number,
  ballsFaced: number
): number {
  assertNonNegativeInteger(runs, "runs");

  assertNonNegativeInteger(
    ballsFaced,
    "ballsFaced"
  );

  if (ballsFaced === 0) {
    return 0;
  }

  return roundToTwo(
    (runs * 100) / ballsFaced
  );
}

// Calculate individual bowling economy rate.

export function getEconomyRate(
  runsConceded: number,
  legalBalls: number,
  ballsPerOver: number = T20_CONFIG.ballsPerOver
): number {
  return getRunRate(
    runsConceded,
    legalBalls,
    ballsPerOver
  );
}

// Check whether the legal-ball count is at
// a completed-over boundary.

export function isOverComplete(
  legalBalls: number,
  ballsPerOver: number = T20_CONFIG.ballsPerOver
): boolean {
  assertNonNegativeInteger(
    legalBalls,
    "legalBalls"
  );

  assertBallsPerOver(ballsPerOver);

  return (
    legalBalls > 0 &&
    legalBalls % ballsPerOver === 0
  );
}
