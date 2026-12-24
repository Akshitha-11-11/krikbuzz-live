
import type {
  DeliveryOutcome,
} from "../../types/cricket";

import {
  BATTING_RUN_WEIGHTS,
} from "./probabilities";

import type {
  MatchPhase,
  BatterRuns,
} from "./probabilities";

import {
  weightedChoice,
  systemRandom,
} from "./random";

import type {
  RandomSource,
} from "./random";

// Supported batter run outcomes.

const VALID_BATTER_RUNS: readonly number[] =
  Object.freeze([0, 1, 2, 3, 4, 6]);

// Validate batter runs at runtime.

export function isValidBatterRuns(
  runs: number
): runs is BatterRuns {
  return VALID_BATTER_RUNS.includes(runs);
}

// Create a normal legal delivery.

export function createNormalDelivery(
  runs: number
): DeliveryOutcome {
  if (!isValidBatterRuns(runs)) {
    throw new Error("Invalid batter runs");
  }

  return {
    type: "normal",
    batterRuns: runs,
    extraRuns: 0,
    wicket: null,
  };
}

// Generate a normal delivery using
// phase-specific batting probabilities.

export function generateNormalDelivery(
  phase: MatchPhase,
  random: RandomSource = systemRandom
): DeliveryOutcome {
  if (
    phase !== "powerplay" &&
    phase !== "middle" &&
    phase !== "death"
  ) {
    throw new Error("Invalid match phase");
  }

  const runs = weightedChoice(
    BATTING_RUN_WEIGHTS[phase],
    random
  );

  return createNormalDelivery(runs);
}
