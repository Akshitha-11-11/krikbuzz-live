
import type {
  DeliveryOutcome,
} from "../../types/cricket";

import {
  isLegalDelivery,
  getTotalRuns,
} from "./scoring";

// Calculate runs charged to the bowler.

export function getBowlerRunsConceded(
  outcome: DeliveryOutcome
): number {
  const totalRuns = getTotalRuns(outcome);

  if (
    outcome.type === "bye" ||
    outcome.type === "leg-bye"
  ) {
    return 0;
  }

  return totalRuns;
}

// Determine whether the striker's
// balls-faced statistic should increase.

export function countsAsBallFaced(
  outcome: DeliveryOutcome
): boolean {
  return outcome.type !== "wide";
}

// Calculate runs relevant to strike rotation.
// Mandatory penalty runs do not change ends.

export function getStrikeRotationRuns(
  outcome: DeliveryOutcome
): number {
  switch (outcome.type) {
    case "wide":
      return outcome.extraRuns - 1;

    case "no-ball":
      return (
        outcome.batterRuns +
        outcome.extraRuns - 1
      );

    case "bye":
    case "leg-bye":
      return outcome.extraRuns;

    case "normal":
      return outcome.batterRuns;
  }
}

// Determine whether runs cause a strike change.
// End-of-over rotation is handled separately.

export function shouldRotateStrike(
  outcome: DeliveryOutcome
): boolean {
  return (
    getStrikeRotationRuns(outcome) % 2 !== 0
  );
}

// Determine the free-hit state
// for the following delivery.

export function getNextFreeHitState(
  currentFreeHit: boolean,
  outcome: DeliveryOutcome
): boolean {
  if (outcome.type === "no-ball") {
    return true;
  }

  if (!isLegalDelivery(outcome.type)) {
    return currentFreeHit;
  }

  return false;
}
