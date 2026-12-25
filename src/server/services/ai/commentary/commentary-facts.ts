
import type {
  BallEvent,
  Team,
} from "../../../types/cricket";

import {
  createDemoTeams,
} from "../../cricket/teams";

import {
  getPlayerById,
} from "../../cricket/team-utils";

import type {
  CommentaryFacts,
} from "./commentary.types";

export function extractCommentaryFacts(
  event: BallEvent,
  teams: readonly [Team, Team] = createDemoTeams()
): CommentaryFacts {
  if (
    !Number.isSafeInteger(event.seq) ||
    event.seq < 1
  ) {
    throw new Error("Invalid delivery sequence");
  }

  if (
    event.innings !== 1 &&
    event.innings !== 2
  ) {
    throw new Error("Invalid delivery innings");
  }

  const battingTeam =
    event.innings === 1
      ? teams[0]
      : teams[1];

  const bowlingTeam =
    event.innings === 1
      ? teams[1]
      : teams[0];

  const batter = getPlayerById(
    battingTeam,
    event.batterId
  );

  const bowler = getPlayerById(
    bowlingTeam,
    event.bowlerId
  );

  const wicket = event.outcome.wicket;

  const wicketFacts = wicket
    ? {
        playerName: getPlayerById(
          battingTeam,
          wicket.playerId
        ).name,

        dismissalType: wicket.type,

        creditedToBowler:
          wicket.creditedToBowler,
      }
    : null;

  return {
    seq: event.seq,
    cycle: event.cycle,
    innings: event.innings,

    over: event.over,
    ball: event.ball,

    batterName: batter.name,
    bowlerName: bowler.name,

    deliveryType: event.outcome.type,

    batterRuns: event.outcome.batterRuns,
    extraRuns: event.outcome.extraRuns,
    totalRuns: event.totalRuns,

    isLegal: event.isLegal,
    isFreeHit: event.isFreeHit,

    wicket: wicketFacts,

    teamRuns: event.score.runs,
    teamWickets: event.score.wickets,
    overs: event.score.overs,

    target: event.score.target,

    inningsCompleted: event.inningsCompleted,
    matchCompleted: event.matchCompleted,
  };
}

export function extractCommentaryBatchFacts(
  events: readonly BallEvent[],
  teams: readonly [Team, Team] = createDemoTeams()
): CommentaryFacts[] {
  return events.map(event =>
    extractCommentaryFacts(event, teams)
  );
}
