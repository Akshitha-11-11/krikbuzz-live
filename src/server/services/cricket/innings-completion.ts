
import type {
  InningsState,
  MatchConfig,
} from "../../types/cricket";

import {
  T20_CONFIG,
} from "./constants";

import {
  isAllOut,
} from "./wicket-handling";

export type InningsCompletionReason =
  | "target-achieved"
  | "all-out"
  | "overs-completed";

export interface InningsCompletionResult {
  completed: boolean;
  reason: InningsCompletionReason | null;
  targetAchieved: boolean;
  allOut: boolean;
  oversCompleted: boolean;
}

// Check whether the innings has exhausted
// its allocated legal deliveries.

export function hasExhaustedOvers(
  legalBalls: number,
  config: Readonly<MatchConfig> = T20_CONFIG
): boolean {
  if (
    !Number.isSafeInteger(config.oversPerInnings) ||
    config.oversPerInnings < 1 ||
    config.oversPerInnings > 20 ||
    config.ballsPerOver !== 6
  ) {
    throw new Error("Invalid innings configuration");
  }

  const maximum =
    config.oversPerInnings *
    config.ballsPerOver;

  if (
    !Number.isSafeInteger(legalBalls) ||
    legalBalls < 0 ||
    legalBalls > maximum
  ) {
    throw new Error("Invalid legal delivery count");
  }

  return legalBalls === maximum;
}

// Check whether the chasing team
// has reached its winning target.

export function hasAchievedTarget(
  innings: InningsState
): boolean {
  if (
    !Number.isSafeInteger(innings.runs) ||
    innings.runs < 0
  ) {
    throw new Error("Invalid innings score");
  }

  if (innings.number === 1) {
    if (innings.target !== null) {
      throw new Error(
        "First innings cannot have a target"
      );
    }

    return false;
  }

  if (
    innings.target === null ||
    !Number.isSafeInteger(innings.target) ||
    innings.target <= 0
  ) {
    throw new Error("Invalid chase target");
  }

  return innings.runs >= innings.target;
}

// Determine why an innings has completed.
//
// Supply the innings AFTER applying
// the current delivery's scoring updates.

export function detectInningsCompletion(
  innings: InningsState,
  config: Readonly<MatchConfig> = T20_CONFIG
): InningsCompletionResult {
  const targetAchieved =
    hasAchievedTarget(innings);

  const allOut = isAllOut(
    innings.wickets,
    config.maxWickets
  );

  const oversCompleted = hasExhaustedOvers(
    innings.legalBalls,
    config
  );

  let reason: InningsCompletionReason | null =
    null;

  // A successful chase takes priority.

  if (targetAchieved) {
    reason = "target-achieved";
  } else if (allOut) {
    reason = "all-out";
  } else if (oversCompleted) {
    reason = "overs-completed";
  }

  if (innings.completed && reason === null) {
    throw new Error(
      "Completed innings has no completion condition"
    );
  }

  return {
    completed: reason !== null,
    reason,
    targetAchieved,
    allOut,
    oversCompleted,
  };
}

// Apply the completion result without
// mutating the supplied innings.

export function applyInningsCompletion(
  innings: InningsState,
  config: Readonly<MatchConfig> = T20_CONFIG
): InningsState {
  const result = detectInningsCompletion(
    innings,
    config
  );

  return {
    ...innings,

    completed: result.completed,

    // A completed innings cannot have
    // a pending free-hit delivery.

    freeHit: result.completed
      ? false
      : innings.freeHit,
  };
}
