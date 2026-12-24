
import type {
  MatchState,
} from "../../types/cricket";

import {
  createInnings,
} from "./innings";

import {
  getTeamById,
} from "./team-utils";

import {
  detectInningsCompletion,
} from "./innings-completion";

export function getSecondInningsTarget(
  firstInningsRuns: number
): number {
  if (
    !Number.isSafeInteger(firstInningsRuns) ||
    firstInningsRuns < 0 ||
    firstInningsRuns >= Number.MAX_SAFE_INTEGER
  ) {
    throw new Error(
      "Invalid first innings score"
    );
  }

  return firstInningsRuns + 1;
}

export function canStartSecondInnings(
  match: MatchState
): boolean {
  if (
    match.status !== "live" ||
    match.currentInnings !== 1 ||
    match.innings.length !== 1 ||
    match.result !== null
  ) {
    return false;
  }

  const first = match.innings[0];

  if (
    first.number !== 1 ||
    !first.completed
  ) {
    return false;
  }

  return detectInningsCompletion(
    first,
    match.config
  ).completed;
}

export function startSecondInnings(
  match: MatchState
): MatchState {
  if (!canStartSecondInnings(match)) {
    throw new Error(
      "Cannot start second innings"
    );
  }

  const nextState = structuredClone(match);

  const first = nextState.innings[0];

  // Reverse the batting and bowling teams.

  const battingTeam = getTeamById(
    nextState.teams,
    first.bowlingTeamId
  );

  const bowlingTeam = getTeamById(
    nextState.teams,
    first.battingTeamId
  );

  const target = getSecondInningsTarget(
    first.runs
  );

  const second = createInnings(
    2,
    battingTeam,
    bowlingTeam,
    target
  );

  nextState.innings.push(second);

  nextState.currentInnings = 2;

  // Sequence, cycle, timestamps and
  // match status remain unchanged.

  return nextState;
}
