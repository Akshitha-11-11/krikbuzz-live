
import type {
  BallEvent,
  MatchState,
} from "../../src/server/types/cricket";

import {
  getCurrentInnings,
  createScoreSnapshot,
} from "../../src/server/services/cricket/match";

import {
  createInnings,
} from "../../src/server/services/cricket/innings";

// Controlled delivery fixture for repository tests.
// This is not the production cricket engine.

export function createDeliveryFixture(
  current: MatchState,
  runs: number = 4
): {
  event: BallEvent;
  nextState: MatchState;
} {
  const nextState = structuredClone(current);

  const innings = getCurrentInnings(nextState);

  const over = Math.floor(
    innings.legalBalls /
      nextState.config.ballsPerOver
  ) + 1;

  const ball =
    innings.legalBalls %
      nextState.config.ballsPerOver + 1;

  innings.runs += runs;
  innings.legalBalls += 1;

  const batter =
    innings.battingStats[innings.strikerId];

  batter.runs += runs;
  batter.balls += 1;

  if (runs === 4) batter.fours += 1;
  if (runs === 6) batter.sixes += 1;

  const bowler =
    innings.bowlingStats[innings.bowlerId];

  bowler.legalBalls += 1;
  bowler.runsConceded += runs;

  nextState.sequence += 1;

  nextState.updatedAt +=
    nextState.config.deliveryIntervalMs;

  const event: BallEvent = {
    type: "ball",

    matchId: nextState.id,
    cycle: nextState.cycle,
    seq: nextState.sequence,

    innings: innings.number,
    over,
    ball,

    batterId: innings.strikerId,
    nonStrikerId: innings.nonStrikerId,
    bowlerId: innings.bowlerId,

    outcome: {
      type: "normal",
      batterRuns: runs,
      extraRuns: 0,
      wicket: null,
    },

    totalRuns: runs,
    isLegal: true,
    isFreeHit: false,

    score: createScoreSnapshot(
      innings,
      nextState.config
    ),

    inningsCompleted: false,
    matchCompleted: false,

    timestamp: nextState.updatedAt,
  };

  return {
    event,
    nextState,
  };
}

// Prepare a controlled first-innings transition.

export function createInningsTransitionFixture(
  current: MatchState
) {
  const fixture = createDeliveryFixture(current);

  const firstInnings = getCurrentInnings(
    fixture.nextState
  );

  firstInnings.completed = true;

  const secondInnings = createInnings(
    2,
    fixture.nextState.teams[1],
    fixture.nextState.teams[0],
    firstInnings.runs + 1
  );

  fixture.nextState.innings.push(
    secondInnings
  );

  fixture.nextState.currentInnings = 2;

  fixture.event.inningsCompleted = true;

  return fixture;
}

// Prepare a controlled completed-match fixture.

export function createCompletionFixture(
  current: MatchState
) {
  const fixture = createDeliveryFixture(
    current,
    6
  );

  const innings = getCurrentInnings(
    fixture.nextState
  );

  innings.completed = true;

  fixture.nextState.status = "completed";

  fixture.nextState.completedAt =
    fixture.nextState.updatedAt;

  fixture.nextState.result = {
    type: "win",
    winnerTeamId: innings.battingTeamId,
    marginType: "wickets",
    margin: 10 - innings.wickets,
  };

  fixture.event.inningsCompleted = true;
  fixture.event.matchCompleted = true;

  return fixture;
}
