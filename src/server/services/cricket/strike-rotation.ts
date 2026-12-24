
import type {
  InningsState,
  DeliveryOutcome,
} from "../../types/cricket";

import {
  shouldRotateStrike,
  getNextFreeHitState,
} from "./delivery-accounting";

import {
  isLegalDelivery,
  isOverComplete,
} from "./scoring";

export interface BatterPositions {
  strikerId: string;
  nonStrikerId: string;
}

export interface StrikeRotationResult
  extends BatterPositions {
  rotatedForRuns: boolean;
  rotatedForOver: boolean;
  strikeChanged: boolean;
}

// Exchange the two batter positions.

export function swapBatters(
  positions: BatterPositions
): BatterPositions {
  return {
    strikerId: positions.nonStrikerId,
    nonStrikerId: positions.strikerId,
  };
}

// Determine whether this delivery ends an over.
//
// The legal ball count must represent
// the state AFTER the delivery.

export function isOverEndingDelivery(
  outcome: DeliveryOutcome,
  legalBallsAfter: number,
  ballsPerOver = 6
): boolean {
  return (
    isLegalDelivery(outcome.type) &&
    isOverComplete(
      legalBallsAfter,
      ballsPerOver
    )
  );
}

// Calculate batter positions after a delivery.
//
// For wicket deliveries, the unified processor
// must supply replacement batter positions
// before applying over-end rotation.

export function calculateStrikeRotation(
  positions: BatterPositions,
  outcome: DeliveryOutcome,
  legalBallsAfter: number,
  ballsPerOver = 6
): StrikeRotationResult {
  if (
    !positions.strikerId ||
    !positions.nonStrikerId ||
    positions.strikerId === positions.nonStrikerId
  ) {
    throw new Error(
      "Invalid batter positions"
    );
  }

  const rotatedForRuns =
    shouldRotateStrike(outcome);

  const rotatedForOver =
    isOverEndingDelivery(
      outcome,
      legalBallsAfter,
      ballsPerOver
    );

  // XOR: exactly one rotation changes strike.

  const strikeChanged =
    rotatedForRuns !== rotatedForOver;

  const nextPositions = strikeChanged
    ? swapBatters(positions)
    : { ...positions };

  return {
    ...nextPositions,
    rotatedForRuns,
    rotatedForOver,
    strikeChanged,
  };
}

// Calculate the free-hit state
// for the next delivery.

export function calculateNextFreeHit(
  innings: InningsState,
  outcome: DeliveryOutcome
): boolean {
  return getNextFreeHitState(
    innings.freeHit,
    outcome
  );
}
