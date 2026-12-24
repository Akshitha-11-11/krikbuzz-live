
import type {
  DeliveryOutcome,
} from "../../types/cricket";

import {
  NO_BALL_RUN_WEIGHTS,
  EXTRA_RUN_WEIGHTS,
} from "./probabilities";

import {
  weightedChoice,
  systemRandom,
} from "./random";

import type {
  RandomSource,
} from "./random";

import {
  isValidBatterRuns,
} from "./deliveries";

export type ExtraDeliveryType =
  | "wide"
  | "no-ball"
  | "bye"
  | "leg-bye";

// Validate supported bye and leg-bye runs.

export function isValidExtraRuns(
  runs: number
): boolean {
  return (
    Number.isSafeInteger(runs) &&
    runs >= 1 &&
    runs <= 4
  );
}

// Create a wide delivery.
// Simplified to one penalty run.

export function createWideDelivery():
  DeliveryOutcome {
  return {
    type: "wide",
    batterRuns: 0,
    extraRuns: 1,
    wicket: null,
  };
}

// Create a no-ball delivery.
// Batter runs are separate from the penalty.

export function createNoBallDelivery(
  batterRuns: number = 0
): DeliveryOutcome {
  if (!isValidBatterRuns(batterRuns)) {
    throw new Error("Invalid batter runs");
  }

  return {
    type: "no-ball",
    batterRuns,
    extraRuns: 1,
    wicket: null,
  };
}

// Create a bye delivery.

export function createByeDelivery(
  runs: number
): DeliveryOutcome {
  if (!isValidExtraRuns(runs)) {
    throw new Error("Invalid extra runs");
  }

  return {
    type: "bye",
    batterRuns: 0,
    extraRuns: runs,
    wicket: null,
  };
}

// Create a leg-bye delivery.

export function createLegByeDelivery(
  runs: number
): DeliveryOutcome {
  if (!isValidExtraRuns(runs)) {
    throw new Error("Invalid extra runs");
  }

  return {
    type: "leg-bye",
    batterRuns: 0,
    extraRuns: runs,
    wicket: null,
  };
}

// Generate a no-ball with weighted batter runs.

export function generateNoBallDelivery(
  random: RandomSource = systemRandom
): DeliveryOutcome {
  const runs = weightedChoice(
    NO_BALL_RUN_WEIGHTS,
    random
  );

  return createNoBallDelivery(runs);
}

// Generate a bye with weighted extra runs.

export function generateByeDelivery(
  random: RandomSource = systemRandom
): DeliveryOutcome {
  const runs = weightedChoice(
    EXTRA_RUN_WEIGHTS,
    random
  );

  return createByeDelivery(runs);
}

// Generate a leg-bye with weighted extra runs.

export function generateLegByeDelivery(
  random: RandomSource = systemRandom
): DeliveryOutcome {
  const runs = weightedChoice(
    EXTRA_RUN_WEIGHTS,
    random
  );

  return createLegByeDelivery(runs);
}

// Unified extras generator.

export function generateExtraDelivery(
  type: ExtraDeliveryType,
  random: RandomSource = systemRandom
): DeliveryOutcome {
  switch (type) {
    case "wide":
      return createWideDelivery();

    case "no-ball":
      return generateNoBallDelivery(random);

    case "bye":
      return generateByeDelivery(random);

    case "leg-bye":
      return generateLegByeDelivery(random);

    default:
      throw new Error(
        "Invalid extra delivery type"
      );
  }
}
