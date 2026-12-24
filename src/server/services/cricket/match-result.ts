
import type {
  MatchState,
  MatchResult,
} from "../../types/cricket";

import {
  detectInningsCompletion,
} from "./innings-completion";

import {
  getSecondInningsTarget,
} from "./innings-transition";

import {
  getTeamById,
} from "./team-utils";

// Calculate the result of a match
// whose two innings have completed.

export function calculateMatchResult(
  match: MatchState
): MatchResult {
  if (
    match.innings.length !== 2 ||
    match.currentInnings !== 2
  ) {
    throw new Error(
      "Both innings are required"
    );
  }

  const [first, second] = match.innings;

  if (
    first.number !== 1 ||
    second.number !== 2
  ) {
    throw new Error(
      "Invalid innings order"
    );
  }

  if (!first.completed || !second.completed) {
    throw new Error(
      "Both innings must be completed"
    );
  }

  if (
    first.battingTeamId !== second.bowlingTeamId ||
    first.bowlingTeamId !== second.battingTeamId ||
    first.battingTeamId === first.bowlingTeamId
  ) {
    throw new Error(
      "Invalid innings teams"
    );
  }

  // Ensure both teams exist.

  getTeamById(
    match.teams,
    first.battingTeamId
  );

  getTeamById(
    match.teams,
    second.battingTeamId
  );

  const expectedTarget =
    getSecondInningsTarget(first.runs);

  if (second.target !== expectedTarget) {
    throw new Error(
      "Invalid second innings target"
    );
  }

  detectInningsCompletion(
    first,
    match.config
  );

  detectInningsCompletion(
    second,
    match.config
  );

  // Case 1: Successful chase.

  if (second.runs >= expectedTarget) {
    const remainingWickets =
      match.config.maxWickets -
      second.wickets;

    if (remainingWickets <= 0) {
      throw new Error(
        "Invalid successful chase"
      );
    }

    return {
      type: "win",
      winnerTeamId: second.battingTeamId,
      marginType: "wickets",
      margin: remainingWickets,
    };
  }

  // Case 2: Equal final scores.

  if (second.runs === first.runs) {
    return {
      type: "tie",
    };
  }

  // Case 3: First batting team wins.

  return {
    type: "win",
    winnerTeamId: first.battingTeamId,
    marginType: "runs",
    margin: first.runs - second.runs,
  };
}

// Convert the structured result
// into a human-readable message.

export function formatMatchResult(
  match: MatchState,
  result: MatchResult
): string {
  if (result.type === "tie") {
    return "Match tied";
  }

  const winner = getTeamById(
    match.teams,
    result.winnerTeamId
  );

  const unit =
    result.margin === 1
      ? result.marginType === "runs"
        ? "run"
        : "wicket"
      : result.marginType;

  return (
    `${winner.name} won by ` +
    `${result.margin} ${unit}`
  );
}

// Finalize the match without
// modifying the original state.

export function finalizeMatch(
  match: MatchState
): MatchState {
  if (
    match.status !== "live" ||
    match.result !== null ||
    match.completedAt !== null
  ) {
    throw new Error(
      "Match cannot be finalized"
    );
  }

  if (
    match.startedAt === null ||
    !Number.isSafeInteger(match.updatedAt) ||
    match.updatedAt < match.startedAt
  ) {
    throw new Error(
      "Invalid match completion timestamp"
    );
  }

  const result = calculateMatchResult(
    match
  );

  const nextState = structuredClone(match);

  nextState.status = "completed";
  nextState.result = result;

  // Completion happens at the timestamp
  // of the final processed delivery.

  nextState.completedAt =
    nextState.updatedAt;

  return nextState;
}
