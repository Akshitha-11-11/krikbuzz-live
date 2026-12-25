
import type {
  MatchState,
  BallEvent,
} from "../../../types/cricket";

import type {
  AskContext,
} from "../../../types/ask";

import {
  extractCommentaryFacts,
} from "../commentary/commentary-facts";

export const MAX_ASK_RECENT_DELIVERIES = 18;

export function buildAskContext(
  match: MatchState,
  deliveries: BallEvent[]
): AskContext {
  const players = new Map(
    match.teams.flatMap(team =>
      team.players.map(player =>
        [player.id, player.name] as const
      )
    )
  );

  const teamName = (id: string): string =>
    match.teams.find(team => team.id === id)
      ?.name ?? id;

  const playerName = (id: string): string =>
    players.get(id) ?? id;

  const innings = match.innings.map(item => {
    const completedOvers = Math.floor(
      item.legalBalls /
      match.config.ballsPerOver
    );

    const remainingBalls =
      item.legalBalls %
      match.config.ballsPerOver;

    return {
      innings: item.number,
      battingTeam: teamName(item.battingTeamId),
      bowlingTeam: teamName(item.bowlingTeamId),
      runs: item.runs,
      wickets: item.wickets,
      overs: `${completedOvers}.${remainingBalls}`,
      extras: item.extras.total,
      target: item.target,

      runsRequired:
        item.target === null
          ? null
          : Math.max(0, item.target - item.runs),

      ballsRemaining: item.completed
        ? 0
        : Math.max(
            0,
            match.config.oversPerInnings *
              match.config.ballsPerOver -
              item.legalBalls
          ),

      completed: item.completed,

      batters: Object.values(item.battingStats)
        .map(batter => ({
          name: playerName(batter.playerId),
          runs: batter.runs,
          balls: batter.balls,
          fours: batter.fours,
          sixes: batter.sixes,
          isOut: batter.isOut,
        })),

      bowlers: Object.values(item.bowlingStats)
        .map(bowler => ({
          name: playerName(bowler.playerId),
          legalBalls: bowler.legalBalls,
          runsConceded: bowler.runsConceded,
          wickets: bowler.wickets,
        })),
    };
  });

  const recentDeliveries = deliveries
    .filter(event =>
      event.cycle === match.cycle &&
      event.seq <= match.sequence
    )
    .slice(-MAX_ASK_RECENT_DELIVERIES)
    .map(event => {
      const facts = extractCommentaryFacts(
        event,
        match.teams
      );

      return {
        seq: event.seq,
        innings: event.innings,
        over: event.over,
        ball: event.ball,
        batter: facts.batterName,
        bowler: facts.bowlerName,
        deliveryType: event.outcome.type,
        totalRuns: event.totalRuns,
        wicket: event.outcome.wicket !== null,
        score:
          `${event.score.runs}/${event.score.wickets}`,
      };
    });

  let result: string | null = null;

  if (match.result?.type === "tie") {
    result = "Match tied";
  }

  if (match.result?.type === "win") {
    result =
      `${teamName(match.result.winnerTeamId)} ` +
      `won by ${match.result.margin} ` +
      `${match.result.marginType}`;
  }

  return {
    matchId: match.id,
    cycle: match.cycle,
    sequence: match.sequence,
    status: match.status,
    currentInnings: match.currentInnings,
    teams: match.teams.map(team => team.name),
    innings,
    recentDeliveries,
    result,
  };
}
