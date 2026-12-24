
import type {
  MatchState,
  InningsState,
  DeliveryOutcome,
  BallEvent,
} from "../../types/cricket";

import {
  getCurrentInnings,
  createScoreSnapshot,
} from "./match";

import {
  getBattingTeam,
  getBowlingTeam,
} from "./team-utils";

import {
  getTotalRuns,
  isLegalDelivery,
} from "./scoring";

import {
  calculateTeamScore,
} from "./team-scoring";

import {
  updateBattingScorecard,
} from "./batter-scoring";

import {
  updateBowlingScorecard,
} from "./bowler-scoring";

import {
  calculateStrikeRotation,
  calculateNextFreeHit,
} from "./strike-rotation";

import {
  calculateWicketReplacement,
} from "./wicket-handling";

import {
  calculateBowlerRotation,
  getBowlerBallLimit,
} from "./bowler-rotation";

import {
  adjustWinningRuns,
} from "./winning-runs";

import {
  applyInningsCompletion,
} from "./innings-completion";

import {
  createSimulationContext,
} from "../simulation/context";

import {
  startSecondInnings,
} from "./innings-transition";

import {
  finalizeMatch,
} from "./match-result";

import {
  validateDeliveryOutcome,
} from "../simulation/validate-delivery";

export interface ProcessDeliveryResult {
  event: BallEvent;
  nextState: MatchState;
}

export function processDelivery(
  match: MatchState,
  generatedOutcome: DeliveryOutcome,
  timestamp: number
): ProcessDeliveryResult {
  // 1. Validate match state.

  if (match.status !== "live") {
    throw new Error("Match is not live");
  }

  if (
    !Number.isSafeInteger(timestamp) ||
    timestamp < 0 ||
    timestamp < match.updatedAt
  ) {
    throw new Error("Invalid delivery timestamp");
  }

  if (
    !Number.isSafeInteger(match.sequence) ||
    match.sequence < 0 ||
    match.sequence >= Number.MAX_SAFE_INTEGER
  ) {
    throw new Error("Invalid match sequence");
  }

  // Clone the state to prevent mutations
  // and shared nested object references.

let nextState = structuredClone(match);

  const innings = getCurrentInnings(nextState);

  const config = nextState.config;

  const context = createSimulationContext(
    nextState
  );

  // 2. Validate the generated outcome.

  validateDeliveryOutcome(
    generatedOutcome,
    context
  );

  // 3. Adjust runs for a winning delivery.

  const outcome = adjustWinningRuns(
    innings,
    generatedOutcome
  );

  validateDeliveryOutcome(
    outcome,
    context
  );

  const battingTeam = getBattingTeam(nextState);
  const bowlingTeam = getBowlingTeam(nextState);

  const currentBowler =
    innings.bowlingStats[innings.bowlerId];

  if (!currentBowler) {
    throw new Error("Bowler statistics not found");
  }

  if (
    currentBowler.legalBalls >=
    getBowlerBallLimit(config)
  ) {
    throw new Error("Bowler quota exhausted");
  }

  // Capture delivery participants BEFORE
  // changing batter or bowler positions.

  const batterId = innings.strikerId;
  const nonStrikerId = innings.nonStrikerId;
  const bowlerId = innings.bowlerId;

  const isFreeHit = innings.freeHit;

  const over =
    Math.floor(
      innings.legalBalls / config.ballsPerOver
    ) + 1;

  const ball =
    innings.legalBalls % config.ballsPerOver + 1;

  // 4. Calculate scoring updates.

  const teamScore = calculateTeamScore(
    innings,
    outcome
  );

  let battingStats = updateBattingScorecard(
    innings,
    outcome
  );

  const bowlingStats = updateBowlingScorecard(
    innings,
    outcome
  );

  // If the no-ball penalty alone wins
  // the match, no subsequent batting
  // action is recorded.

  const penaltyWinsMatch =
    outcome.type === "no-ball" &&
    innings.target !== null &&
    innings.runs + outcome.extraRuns >=
      innings.target;

  if (penaltyWinsMatch) {
    battingStats = {
      ...battingStats,
      [batterId]: {
        ...innings.battingStats[batterId],
      },
    };
  }

  // 5. Assemble the updated innings.

  let updatedInnings: InningsState = {
    ...innings,
    ...teamScore,
    battingStats,
    bowlingStats,
    freeHit: calculateNextFreeHit(
      innings,
      outcome
    ),
  };

  // 6. Detect innings completion.

  updatedInnings = applyInningsCompletion(
    updatedInnings,
    config
  );

  // 7. Replace batters and rotate positions
  // only when the innings is continuing.

  if (!updatedInnings.completed) {
    const replacement =
      calculateWicketReplacement(
        innings,
        battingTeam,
        outcome,
        config.maxWickets
      );

    const rotation = calculateStrikeRotation(
      replacement,
      outcome,
      updatedInnings.legalBalls,
      config.ballsPerOver
    );

    updatedInnings = {
      ...updatedInnings,
      strikerId: rotation.strikerId,
      nonStrikerId: rotation.nonStrikerId,
      nextBatterIndex:
        replacement.nextBatterIndex,
    };

    // 8. Rotate the bowler when required.

    const bowlerRotation =
      calculateBowlerRotation(
        updatedInnings,
        bowlingTeam,
        outcome,
        config
      );

    updatedInnings.bowlerId =
      bowlerRotation.bowlerId;
  }

  // 9. Update the match state.

  nextState.innings = nextState.innings.map(
    item =>
      item.number === updatedInnings.number
        ? updatedInnings
        : item
  );

 nextState.sequence = match.sequence + 1;
nextState.updatedAt = timestamp;

// Handle automatic match lifecycle transitions.

if (updatedInnings.completed) {
  if (updatedInnings.number === 1) {
    nextState = startSecondInnings(
      nextState
    );
  } else {
    nextState = finalizeMatch(
      nextState
    );
  }
}

  // Match-level transitions and result
  // calculation will be connected in Stage 5.

  // 10. Create the delivery event.

  const event: BallEvent = {
    type: "ball",
    matchId: match.id,
    cycle: match.cycle,
    seq: nextState.sequence,

    innings: innings.number,
    over,
    ball,

    batterId,
    nonStrikerId,
    bowlerId,

    outcome,
    totalRuns: getTotalRuns(outcome),
    isLegal: isLegalDelivery(outcome.type),
    isFreeHit,

    score: createScoreSnapshot(
      updatedInnings,
      config
    ),

    inningsCompleted:
      updatedInnings.completed,

matchCompleted:
  nextState.status === "completed",
    timestamp,
  };

  return {
    event,
    nextState,
  };
}
