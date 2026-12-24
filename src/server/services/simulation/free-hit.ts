
import type {
  DeliveryOutcome,
  DismissalType,
} from "../../types/cricket";

import {
  DELIVERY_WEIGHTS,
  DISMISSAL_WEIGHTS,
} from "./probabilities";

import type {
  MatchPhase,
  DeliveryCategory,
} from "./probabilities";

import type {
  WeightedOption,
} from "./random";

import {
  isValidDismissalType,
  createWicketDelivery,
} from "./wickets";

// Check whether a supported dismissal
// is permitted in the current context.

export function isDismissalAllowed(
  dismissal: DismissalType,
  isFreeHit: boolean
): boolean {
  if (!isValidDismissalType(dismissal)) {
    throw new Error(
      "Invalid dismissal type"
    );
  }

  if (!isFreeHit) {
    return true;
  }

  return dismissal === "run-out";
}

// Calculate the proportion of wickets
// that remain valid during a free hit.

export function getFreeHitWicketFraction():
  number {
  const totalWeight =
    DISMISSAL_WEIGHTS.reduce(
      (sum, option) =>
        sum + option.weight,
      0
    );

  const allowedWeight =
    DISMISSAL_WEIGHTS
      .filter(option =>
        isDismissalAllowed(
          option.value,
          true
        )
      )
      .reduce(
        (sum, option) =>
          sum + option.weight,
        0
      );

  return allowedWeight / totalWeight;
}

// Return delivery weights appropriate
// for the current free-hit state.

export function getDeliveryWeights(
  phase: MatchPhase,
  isFreeHit: boolean
): WeightedOption<DeliveryCategory>[] {
  if (
    phase !== "powerplay" &&
    phase !== "middle" &&
    phase !== "death"
  ) {
    throw new Error(
      "Invalid match phase"
    );
  }

  const weights =
    DELIVERY_WEIGHTS[phase].map(
      option => ({ ...option })
    );

  if (!isFreeHit) {
    return weights;
  }

  const wicketOption = weights.find(
    option => option.value === "wicket"
  );

  const normalOption = weights.find(
    option => option.value === "normal"
  );

  if (!wicketOption || !normalOption) {
    throw new Error(
      "Invalid delivery probability model"
    );
  }

  const allowedWicketWeight =
    wicketOption.weight *
    getFreeHitWicketFraction();

  const removedWeight =
    wicketOption.weight -
    allowedWicketWeight;

  wicketOption.weight =
    allowedWicketWeight;

  normalOption.weight +=
    removedWeight;

  return weights;
}

// Validate dismissal restrictions
// for a generated delivery.
//
// This checks free-hit rules only.
// Full outcome validation comes later.

export function isFreeHitOutcomeAllowed(
  outcome: DeliveryOutcome,
  isFreeHit: boolean
): boolean {
  if (!outcome.wicket) {
    return true;
  }

  return isDismissalAllowed(
    outcome.wicket.type,
    isFreeHit
  );
}

// Generate the only supported
// free-hit dismissal.

export function createFreeHitWicketDelivery(
  strikerId: string
): DeliveryOutcome {
  return createWicketDelivery(
    strikerId,
    "run-out"
  );
}
