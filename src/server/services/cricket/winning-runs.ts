
import type {
  InningsState,
  DeliveryOutcome,
} from "../../types/cricket";

import {
  getTotalRuns,
} from "./scoring";

// Our simulator represents four and six
// batter runs as boundaries.

export function isBoundary(
  outcome: DeliveryOutcome
): boolean {
  return (
    outcome.batterRuns === 4 ||
    outcome.batterRuns === 6
  );
}

// Adjust the delivery when the batting
// team is approaching its winning target.
//
// Assumes a validated delivery outcome.

export function adjustWinningRuns(
  innings: InningsState,
  outcome: DeliveryOutcome
): DeliveryOutcome {
  if (innings.completed) {
    throw new Error(
      "Cannot score a completed innings"
    );
  }

  // First innings has no target.

  if (innings.target === null) {
    return structuredClone(outcome);
  }

  const required =
    innings.target - innings.runs;

  if (required <= 0) {
    throw new Error(
      "Target has already been achieved"
    );
  }

  const total = getTotalRuns(outcome);

  // No adjustment is necessary if
  // the delivery does not exceed the target.

  if (total <= required) {
    return structuredClone(outcome);
  }

  // A no-ball penalty may itself
  // complete the chase.

  if (
    outcome.type === "no-ball" &&
    outcome.extraRuns >= required
  ) {
    return {
      ...outcome,
      batterRuns: 0,
    };
  }

  // Award the complete batter boundary.

  if (isBoundary(outcome)) {
    return structuredClone(outcome);
  }

  // Stop ordinary completed runs
  // when the target is achieved.

  switch (outcome.type) {
    case "normal":
      return {
        ...outcome,
        batterRuns: Math.min(
          outcome.batterRuns,
          required
        ),
      };

    case "no-ball":
      return {
        ...outcome,
        batterRuns: Math.min(
          outcome.batterRuns,
          required - outcome.extraRuns
        ),
      };

    case "bye":
    case "leg-bye":
      return {
        ...outcome,
        extraRuns: Math.min(
          outcome.extraRuns,
          required
        ),
      };

    case "wide":
      return structuredClone(outcome);

    default:
      throw new Error(
        "Unsupported delivery type"
      );
  }
}
