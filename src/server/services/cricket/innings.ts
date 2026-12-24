
import type {
  Team,
  Extras,
  BatterStats,
  BowlerStats,
  InningsState,
  InningsNumber,
} from "../../types/cricket";

import {
  PLAYERS_PER_TEAM,
} from "./constants";

import {
  getEligibleBowlers,
} from "./team-utils";

// Initialize the extras breakdown.

export function createEmptyExtras(): Extras {
  return {
    wides: 0,
    noBalls: 0,
    byes: 0,
    legByes: 0,
    total: 0,
  };
}

// Initialize an individual batting scorecard.

export function createBatterStats(
  playerId: string
): BatterStats {
  return {
    playerId,
    runs: 0,
    balls: 0,
    fours: 0,
    sixes: 0,
    isOut: false,
    dismissal: null,
  };
}

// Initialize an individual bowling scorecard.

export function createBowlerStats(
  playerId: string
): BowlerStats {
  return {
    playerId,
    legalBalls: 0,
    runsConceded: 0,
    wickets: 0,
    wides: 0,
    noBalls: 0,
  };
}

// Initialize batting statistics for all players.

export function createBattingScorecard(
  team: Team
): Record<string, BatterStats> {
  const scorecard: Record<string, BatterStats> = {};

  for (const player of team.players) {
    scorecard[player.id] = createBatterStats(
      player.id
    );
  }

  return scorecard;
}

// Initialize bowling statistics for eligible bowlers.

export function createBowlingScorecard(
  team: Team
): Record<string, BowlerStats> {
  const scorecard: Record<string, BowlerStats> = {};

  const bowlers = getEligibleBowlers(team);

  for (const player of bowlers) {
    scorecard[player.id] = createBowlerStats(
      player.id
    );
  }

  return scorecard;
}

// Initialize a complete innings.

export function createInnings(
  number: InningsNumber,
  battingTeam: Team,
  bowlingTeam: Team,
  target: number | null = null
): InningsState {
  if (number !== 1 && number !== 2) {
    throw new Error("Invalid innings number");
  }

  if (battingTeam.id === bowlingTeam.id) {
    throw new Error(
      "Batting and bowling teams must be different"
    );
  }

  if (
    battingTeam.players.length !== PLAYERS_PER_TEAM ||
    bowlingTeam.players.length !== PLAYERS_PER_TEAM
  ) {
    throw new Error(
      "Each team must contain eleven players"
    );
  }

  const playerIds = [
    ...battingTeam.players,
    ...bowlingTeam.players,
  ].map((player) => player.id);

  if (new Set(playerIds).size !== playerIds.length) {
    throw new Error("Player IDs must be unique");
  }

  if (number === 1 && target !== null) {
    throw new Error(
      "First innings cannot have a target"
    );
  }

  if (
    number === 2 &&
    (
      target === null ||
      !Number.isSafeInteger(target) ||
      target <= 0
    )
  ) {
    throw new Error(
      "Second innings requires a positive target"
    );
  }

  const eligibleBowlers =
    getEligibleBowlers(bowlingTeam);

  if (eligibleBowlers.length < 5) {
    throw new Error(
      "Bowling team requires at least five eligible bowlers"
    );
  }

  const openingBowler = eligibleBowlers.find(
    (player) => player.role === "bowler"
  ) ?? eligibleBowlers[0];

  return {
    number,

    battingTeamId: battingTeam.id,
    bowlingTeamId: bowlingTeam.id,

    runs: 0,
    wickets: 0,
    legalBalls: 0,

    extras: createEmptyExtras(),

    strikerId: battingTeam.players[0].id,
    nonStrikerId: battingTeam.players[1].id,

    bowlerId: openingBowler.id,

    nextBatterIndex: 2,

    battingStats: createBattingScorecard(
      battingTeam
    ),

    bowlingStats: createBowlingScorecard(
      bowlingTeam
    ),

    target,
    completed: false,
    freeHit: false,
  };
}
