
import type {
  MatchState,
  InningsNumber,
} from "../../types/cricket";

import {
  getCurrentInnings,
} from "../cricket/match";

import {
  getRemainingBalls,
  getRequiredRunRate,
  getRunsRequired,
} from "../cricket/scoring";

import {
  getMatchPhase,
} from "./probabilities";

import type {
  MatchPhase,
} from "./probabilities";

export type BattingAggression =
  | "defensive"
  | "balanced"
  | "aggressive";

export interface SimulationContext {
  matchId: string;
  cycle: number;
  innings: InningsNumber;
  phase: MatchPhase;

  strikerId: string;
  nonStrikerId: string;
  bowlerId: string;

  runs: number;
  wickets: number;
  legalBalls: number;

  remainingBalls: number;
  remainingWickets: number;

  target: number | null;
  runsRequired: number | null;
  requiredRunRate: number | null;

  isFreeHit: boolean;
  aggression: BattingAggression;
}

// Determine batting strategy.

export function determineAggression(
  context: Pick<
    SimulationContext,
    | "phase"
    | "remainingWickets"
    | "requiredRunRate"
    | "isFreeHit"
  >
): BattingAggression {
  // Free hits encourage attacking shots.

  if (context.isFreeHit) {
    return "aggressive";
  }

  // High chase pressure.

  if (
    context.requiredRunRate !== null &&
    context.requiredRunRate >= 12
  ) {
    return "aggressive";
  }

  // Comfortable chase.

  if (
    context.requiredRunRate !== null &&
    context.requiredRunRate <= 4
  ) {
    return "defensive";
  }

  // Protect remaining wickets.

  if (
    context.remainingWickets <= 4 &&
    context.phase !== "death"
  ) {
    return "defensive";
  }

  // Accelerate during death overs.

  if (context.phase === "death") {
    return "aggressive";
  }

  return "balanced";
}

// Build simulation context from match state.

export function createSimulationContext(
  match: MatchState
): SimulationContext {
  if (match.status !== "live") {
    throw new Error("Match is not live");
  }

  const innings =
    getCurrentInnings(match);

  if (innings.completed) {
    throw new Error(
      "Current innings is completed"
    );
  }

  const remainingBalls =
    getRemainingBalls(
      innings.legalBalls,
      match.config
    );

  const remainingWickets =
    match.config.maxWickets -
    innings.wickets;

  if (remainingBalls <= 0) {
    throw new Error(
      "No legal balls remaining"
    );
  }

  if (remainingWickets <= 0) {
    throw new Error(
      "No wickets remaining"
    );
  }

  const target = innings.target;

  const runsRequired =
    target === null
      ? null
      : getRunsRequired(
          target,
          innings.runs
        );

  if (runsRequired === 0) {
    throw new Error(
      "Chase target already achieved"
    );
  }

  const requiredRunRate =
    target === null
      ? null
      : getRequiredRunRate(
          target,
          innings.runs,
          remainingBalls,
          match.config.ballsPerOver
        );

  const context: SimulationContext = {
    matchId: match.id,
    cycle: match.cycle,
    innings: innings.number,

    phase: getMatchPhase(
      innings.legalBalls,
      match.config.oversPerInnings
    ),

    strikerId: innings.strikerId,
    nonStrikerId: innings.nonStrikerId,
    bowlerId: innings.bowlerId,

    runs: innings.runs,
    wickets: innings.wickets,
    legalBalls: innings.legalBalls,

    remainingBalls,
    remainingWickets,

    target,
    runsRequired,
    requiredRunRate,

    isFreeHit: innings.freeHit,
    aggression: "balanced",
  };

  context.aggression =
    determineAggression(context);

  return context;
}
