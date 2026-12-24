
import type {
  DeliveryOutcome,
  DismissalType,
  Wicket,
} from "../../types/cricket";

import {
  DISMISSAL_WEIGHTS,
} from "./probabilities";

import {
  weightedChoice,
  systemRandom,
} from "./random";

import type {
  RandomSource,
} from "./random";

// Supported dismissal types.

const VALID_DISMISSALS:
  readonly DismissalType[] = Object.freeze([
    "caught",
    "bowled",
    "lbw",
    "run-out",
    "stumped",
  ]);

// Validate dismissal types at runtime.

export function isValidDismissalType(
  type: string
): type is DismissalType {
  return VALID_DISMISSALS.includes(
    type as DismissalType
  );
}

// Determine whether the dismissal
// is credited to the bowler.

export function isBowlerCreditedDismissal(
  type: DismissalType
): boolean {
  if (!isValidDismissalType(type)) {
    throw new Error(
      "Invalid dismissal type"
    );
  }

  return type !== "run-out";
}

// Construct wicket information.

export function createWicket(
  playerId: string,
  type: DismissalType
): Wicket {
  if (
    typeof playerId !== "string" ||
    playerId.trim().length === 0
  ) {
    throw new Error(
      "Dismissed player ID is required"
    );
  }

  if (!isValidDismissalType(type)) {
    throw new Error(
      "Invalid dismissal type"
    );
  }

  return {
    playerId,
    type,
    creditedToBowler:
      isBowlerCreditedDismissal(type),
  };
}

// Construct a legal wicket delivery.
// This simulation supports zero-run
// wicket deliveries involving the striker.

export function createWicketDelivery(
  playerId: string,
  dismissal: DismissalType
): DeliveryOutcome {
  return {
    type: "normal",
    batterRuns: 0,
    extraRuns: 0,
    wicket: createWicket(
      playerId,
      dismissal
    ),
  };
}

// Generate a weighted dismissal type.

export function generateDismissalType(
  random: RandomSource = systemRandom
): DismissalType {
  return weightedChoice(
    DISMISSAL_WEIGHTS,
    random
  );
}

// Generate a wicket delivery.

export function generateWicketDelivery(
  strikerId: string,
  random: RandomSource = systemRandom
): DeliveryOutcome {
  const dismissal =
    generateDismissalType(random);

  return createWicketDelivery(
    strikerId,
    dismissal
  );
}
