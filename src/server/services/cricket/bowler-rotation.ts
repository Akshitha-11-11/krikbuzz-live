
import type {
  InningsState,
  DeliveryOutcome,
  Team,
  MatchConfig,
} from "../../types/cricket";

import { T20_CONFIG } from "./constants";

import {
  getEligibleBowlers,
} from "./team-utils";

import {
  isOverEndingDelivery,
} from "./strike-rotation";

export interface BowlerRotationResult {
  bowlerId: string;
  previousBowlerId: string;
  overCompleted: boolean;
  bowlerChanged: boolean;
}

// Maximum legal deliveries per bowler.

export const MAX_OVERS_PER_BOWLER = 4;

export const MAX_BALLS_PER_BOWLER = 24;

// Determine the bowling quota.
//
// For shortened matches, use a simplified
// maximum of ceil(total overs / 5).

export function getBowlerBallLimit(
  config: Readonly<MatchConfig> = T20_CONFIG
): number {
  if (
    !Number.isSafeInteger(config.oversPerInnings) ||
    config.oversPerInnings < 1 ||
    config.oversPerInnings > 20 ||
    config.ballsPerOver !== 6
  ) {
    throw new Error("Invalid bowling configuration");
  }

  return Math.min(
    MAX_OVERS_PER_BOWLER,
    Math.ceil(config.oversPerInnings / 5)
  ) * config.ballsPerOver;
}

// Calculate remaining legal deliveries.

export function getRemainingBowlerBalls(
  legalBalls: number,
  config: Readonly<MatchConfig> = T20_CONFIG
): number {
  const limit = getBowlerBallLimit(config);

  if (
    !Number.isSafeInteger(legalBalls) ||
    legalBalls < 0 ||
    legalBalls > limit
  ) {
    throw new Error("Invalid bowler delivery count");
  }

  return limit - legalBalls;
}

// Check whether a player can bowl another over.

export function canBowlNextOver(
  innings: InningsState,
  playerId: string,
  config: Readonly<MatchConfig> = T20_CONFIG
): boolean {
  if (
    innings.completed ||
    playerId === innings.bowlerId
  ) {
    return false;
  }

  const stats = innings.bowlingStats[playerId];

  if (!stats) {
    return false;
  }

  return getRemainingBowlerBalls(
    stats.legalBalls,
    config
  ) >= config.ballsPerOver;
}

// Return eligible bowlers for the next over.

export function getAvailableBowlers(
  innings: InningsState,
  bowlingTeam: Team,
  config: Readonly<MatchConfig> = T20_CONFIG
): string[] {
  if (bowlingTeam.id !== innings.bowlingTeamId) {
    throw new Error("Incorrect bowling team");
  }

  return getEligibleBowlers(bowlingTeam)
    .filter(player =>
      canBowlNextOver(
        innings,
        player.id,
        config
      )
    )
    .map(player => player.id);
}

// Select the least-used eligible bowler.
//
// Ties are resolved using team player order.

export function selectNextBowler(
  innings: InningsState,
  bowlingTeam: Team,
  config: Readonly<MatchConfig> = T20_CONFIG
): string {
  const candidates = getAvailableBowlers(
    innings,
    bowlingTeam,
    config
  );

  if (candidates.length === 0) {
    throw new Error("No eligible bowler available");
  }

  candidates.sort((a, b) =>
    innings.bowlingStats[a].legalBalls -
    innings.bowlingStats[b].legalBalls
  );

  return candidates[0];
}

// Calculate rotation after a delivery.
//
// IMPORTANT:
// Supply the innings AFTER team scoring
// and bowling statistics have been updated.

export function calculateBowlerRotation(
  innings: InningsState,
  bowlingTeam: Team,
  outcome: DeliveryOutcome,
  config: Readonly<MatchConfig> = T20_CONFIG
): BowlerRotationResult {
  if (bowlingTeam.id !== innings.bowlingTeamId) {
    throw new Error("Incorrect bowling team");
  }

  const overCompleted = isOverEndingDelivery(
    outcome,
    innings.legalBalls,
    config.ballsPerOver
  );

  const result: BowlerRotationResult = {
    bowlerId: innings.bowlerId,
    previousBowlerId: innings.bowlerId,
    overCompleted,
    bowlerChanged: false,
  };

  // Do not select a new bowler if the
  // innings has ended.

  if (
    innings.completed ||
    innings.wickets >= config.maxWickets ||
    innings.legalBalls >=
      config.oversPerInnings * config.ballsPerOver ||
    (
      innings.target !== null &&
      innings.runs >= innings.target
    )
  ) {
    return result;
  }

  // Keep the current bowler during an over.

  if (!overCompleted) {
    return result;
  }

  const nextBowler = selectNextBowler(
    innings,
    bowlingTeam,
    config
  );

  return {
    ...result,
    bowlerId: nextBowler,
    bowlerChanged: true,
  };
}
