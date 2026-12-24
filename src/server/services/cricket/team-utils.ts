
import type {
  Player,
  Team,
  MatchState,
} from "../../types/cricket";

export function getTeamById(
  teams: readonly Team[],
  teamId: string
): Team {
  const team = teams.find(
    (item) => item.id === teamId
  );

  if (!team) {
    throw new Error(`Unknown team: ${teamId}`);
  }

  return team;
}

export function getPlayerById(
  team: Team,
  playerId: string
): Player {
  const player = team.players.find(
    (item) => item.id === playerId
  );

  if (!player) {
    throw new Error(`Unknown player: ${playerId}`);
  }

  return player;
}

export function getEligibleBowlers(
  team: Team
): Player[] {
  return team.players.filter(
    (player) =>
      player.role === "bowler" ||
      player.role === "all-rounder"
  );
}

export function getBattingTeam(
  match: MatchState
): Team {
  const innings = match.innings.find(
    (item) => item.number === match.currentInnings
  );

  if (!innings) {
    throw new Error("Current innings not found");
  }

  return getTeamById(
    match.teams,
    innings.battingTeamId
  );
}

export function getBowlingTeam(
  match: MatchState
): Team {
  const innings = match.innings.find(
    (item) => item.number === match.currentInnings
  );

  if (!innings) {
    throw new Error("Current innings not found");
  }

  return getTeamById(
    match.teams,
    innings.bowlingTeamId
  );
}
