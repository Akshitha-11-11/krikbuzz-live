
import type {
  BatterStats,
  DeliveryOutcome,
  InningsState,
} from "../../types/cricket";

import {
  countsAsBallFaced,
} from "./delivery-accounting";

import {
  getStrikeRate,
} from "./scoring";

export interface BatterScorecardEntry
  extends BatterStats {
  strikeRate: number;
}

// Calculate individual batter statistics.

export function calculateBatterStats(
  current: BatterStats,
  outcome: DeliveryOutcome
): BatterStats {
  if (current.isOut) {
    throw new Error(
      "Cannot score for a dismissed batter"
    );
  }

  if (
    outcome.wicket !== null &&
    outcome.wicket.playerId !== current.playerId
  ) {
    throw new Error(
      "Wicket does not belong to the current batter"
    );
  }

  return {
    ...current,

    runs:
      current.runs +
      outcome.batterRuns,

    balls:
      current.balls +
      (countsAsBallFaced(outcome) ? 1 : 0),

    fours:
      current.fours +
      (outcome.batterRuns === 4 ? 1 : 0),

    sixes:
      current.sixes +
      (outcome.batterRuns === 6 ? 1 : 0),

    isOut:
      outcome.wicket !== null,

    dismissal:
      outcome.wicket?.type ?? null,
  };
}

// Update the striker's scorecard.

export function updateBattingScorecard(
  innings: InningsState,
  outcome: DeliveryOutcome
): Record<string, BatterStats> {
  if (innings.completed) {
    throw new Error(
      "Cannot score a completed innings"
    );
  }

  const striker =
    innings.battingStats[innings.strikerId];

  if (!striker) {
    throw new Error(
      "Striker statistics not found"
    );
  }

  const updated = calculateBatterStats(
    striker,
    outcome
  );

  return {
    ...innings.battingStats,

    [innings.strikerId]: updated,
  };
}

// Create a display-ready scorecard entry.

export function createBatterScorecardEntry(
  stats: BatterStats
): BatterScorecardEntry {
  return {
    ...stats,

    strikeRate: getStrikeRate(
      stats.runs,
      stats.balls
    ),
  };
}

// Create the complete batting scorecard.

export function getBattingScorecard(
  innings: InningsState
): BatterScorecardEntry[] {
  return Object.values(
    innings.battingStats
  ).map(createBatterScorecardEntry);
}
