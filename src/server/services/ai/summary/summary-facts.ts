
import type {
  MatchState,
  InningsNumber,
} from "../../../types/cricket";

import type {
  SummaryFacts,
} from "../../../types/summary";

export function buildSummaryFacts(
  match: MatchState,
  inningsNumber: InningsNumber
): SummaryFacts {
  const innings = match.innings.find(
    item => item.number === inningsNumber
  );

  if (!innings || !innings.completed) {
    throw new Error(
      "Cannot summarize an incomplete innings"
    );
  }

  const battingTeam = match.teams.find(
    team => team.id === innings.battingTeamId
  );

  const bowlingTeam = match.teams.find(
    team => team.id === innings.bowlingTeamId
  );

  if (!battingTeam || !bowlingTeam) {
    throw new Error("Invalid innings teams");
  }

  const playerNames = new Map(
    match.teams.flatMap(team =>
      team.players.map(player =>
        [player.id, player.name] as const
      )
    )
  );

  function getName(id: string): string {
    const name = playerNames.get(id);

    if (!name) {
      throw new Error(`Unknown player: ${id}`);
    }

    return name;
  }

  function round(value: number): number {
    return Number(value.toFixed(2));
  }

  const ballsPerOver =
    match.config.ballsPerOver;

  const battingStats = Object.values(
    innings.battingStats
  );

  const bowlingStats = Object.values(
    innings.bowlingStats
  );

  const topBatters = battingStats
    .filter(player =>
      player.balls > 0 ||
      player.runs > 0 ||
      player.isOut
    )
    .map(player => ({
      name: getName(player.playerId),
      runs: player.runs,
      balls: player.balls,
      fours: player.fours,
      sixes: player.sixes,

      strikeRate: player.balls === 0
        ? 0
        : round(
            player.runs / player.balls * 100
          ),
    }))
    .sort((a, b) =>
      b.runs - a.runs ||
      b.strikeRate - a.strikeRate ||
      a.name.localeCompare(b.name)
    )
    .slice(0, 3);

  const topBowlers = bowlingStats
    .filter(player =>
      player.legalBalls > 0 ||
      player.runsConceded > 0 ||
      player.wickets > 0
    )
    .map(player => ({
      name: getName(player.playerId),
      wickets: player.wickets,
      runsConceded: player.runsConceded,
      legalBalls: player.legalBalls,

      economy: player.legalBalls === 0
        ? null
        : round(
            player.runsConceded *
            ballsPerOver /
            player.legalBalls
          ),
    }))
    .sort((a, b) =>
      b.wickets - a.wickets ||
      (a.economy ?? Infinity) -
        (b.economy ?? Infinity) ||
      b.legalBalls - a.legalBalls ||
      a.name.localeCompare(b.name)
    )
    .slice(0, 3);

  const fours = battingStats.reduce(
    (total, player) => total + player.fours,
    0
  );

  const sixes = battingStats.reduce(
    (total, player) => total + player.sixes,
    0
  );

  let result: string | null = null;

  if (inningsNumber === 2) {
    if (match.result?.type === "tie") {
      result = "The match ended in a tie.";
    }

    if (match.result?.type === "win") {
      const winnerTeamId = match.result.winnerTeamId;

const winner = match.teams.find(
  team => team.id === winnerTeamId
);

      if (!winner) {
        throw new Error("Unknown winning team");
      }

      const margin = match.result.margin;
      const unit = match.result.marginType;

      result =
        `${winner.name} won by ${margin} ` +
        `${margin === 1
          ? unit.slice(0, -1)
          : unit}.`;
    }
  }

  return {
    matchId: match.id,
    cycle: match.cycle,
    innings: inningsNumber,
    asOfSequence: match.sequence,

    battingTeam: battingTeam.name,
    bowlingTeam: bowlingTeam.name,

    runs: innings.runs,
    wickets: innings.wickets,
    legalBalls: innings.legalBalls,

    overs:
      `${Math.floor(
        innings.legalBalls / ballsPerOver
      )}.${innings.legalBalls % ballsPerOver}`,

    extras: innings.extras.total,

    runRate: innings.legalBalls === 0
      ? 0
      : round(
          innings.runs *
          ballsPerOver /
          innings.legalBalls
        ),

    fours,
    sixes,
    target: innings.target,

    topBatters,
    topBowlers,
    result,
  };
}
