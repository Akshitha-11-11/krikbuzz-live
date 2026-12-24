
import type {
  InningsState,
  DeliveryOutcome,
  Team,
} from "../../types/cricket";

import {
  T20_CONFIG,
} from "./constants";

export interface WicketReplacementResult {
  strikerId: string;
  nonStrikerId: string;
  nextBatterIndex: number;
  dismissedPlayerId: string | null;
  incomingBatterId: string | null;
  allOut: boolean;
}

// Determine whether the batting team is all out.

export function isAllOut(
  wickets: number,
  maxWickets = T20_CONFIG.maxWickets
): boolean {
  if (
    !Number.isSafeInteger(wickets) ||
    wickets < 0 ||
    !Number.isSafeInteger(maxWickets) ||
    maxWickets < 1 ||
    maxWickets > 10 ||
    wickets > maxWickets
  ) {
    throw new Error("Invalid wicket count");
  }

  return wickets === maxWickets;
}

// Find the next batter in batting order.

export function getNextBatterId(
  innings: InningsState,
  battingTeam: Team
): string {
  if (battingTeam.id !== innings.battingTeamId) {
    throw new Error("Incorrect batting team");
  }

  const index = innings.nextBatterIndex;

  if (
    !Number.isSafeInteger(index) ||
    index < 2 ||
    index >= battingTeam.players.length
  ) {
    throw new Error("No replacement batter available");
  }

  const player = battingTeam.players[index];

  if (
    player.id === innings.strikerId ||
    player.id === innings.nonStrikerId
  ) {
    throw new Error("Replacement batter is already batting");
  }

  const stats = innings.battingStats[player.id];

  if (!stats) {
    throw new Error("Replacement batter statistics not found");
  }

  if (stats.isOut) {
    throw new Error("Replacement batter is already dismissed");
  }

  return player.id;
}

// Calculate batter replacement after a delivery.
//
// IMPORTANT:
// The supplied innings represents the state
// BEFORE applying the delivery.

export function calculateWicketReplacement(
  innings: InningsState,
  battingTeam: Team,
  outcome: DeliveryOutcome,
  maxWickets = T20_CONFIG.maxWickets
): WicketReplacementResult {
  if (innings.completed) {
    throw new Error("Cannot process a completed innings");
  }

  if (battingTeam.id !== innings.battingTeamId) {
    throw new Error("Incorrect batting team");
  }

  if (isAllOut(innings.wickets, maxWickets)) {
    throw new Error("Batting team is already all out");
  }

  const result: WicketReplacementResult = {
    strikerId: innings.strikerId,
    nonStrikerId: innings.nonStrikerId,
    nextBatterIndex: innings.nextBatterIndex,
    dismissedPlayerId: null,
    incomingBatterId: null,
    allOut: false,
  };

  // No wicket means no replacement.

  if (outcome.wicket === null) {
    return result;
  }

  const dismissedId = outcome.wicket.playerId;

  // Our current simulator supports
  // striker dismissals only.

  if (dismissedId !== innings.strikerId) {
    throw new Error("Wicket must belong to the striker");
  }

  const dismissedStats =
    innings.battingStats[dismissedId];

  if (!dismissedStats) {
    throw new Error("Dismissed batter statistics not found");
  }

  if (dismissedStats.isOut) {
    throw new Error("Batter is already dismissed");
  }

  result.dismissedPlayerId = dismissedId;

  const wicketsAfter = innings.wickets + 1;

  // The final wicket ends the innings.
  // Do not attempt to introduce another batter.

  if (isAllOut(wicketsAfter, maxWickets)) {
    return {
      ...result,
      allOut: true,
    };
  }

  const incomingId = getNextBatterId(
    innings,
    battingTeam
  );

  return {
    ...result,
    strikerId: incomingId,
    incomingBatterId: incomingId,
    nextBatterIndex:
      innings.nextBatterIndex + 1,
  };
}
