
import type {
  BowlerStats,
  DeliveryOutcome,
  InningsState,
} from "../../types/cricket";

import {
  getBowlerRunsConceded,
} from "./delivery-accounting";

import {
  isLegalDelivery,
  formatOvers,
  getEconomyRate,
} from "./scoring";

export interface BowlerScorecardEntry
  extends BowlerStats {
  overs: string;
  economyRate: number;
}

// Calculate updated individual bowling statistics.

export function calculateBowlerStats(
  current: BowlerStats,
  outcome: DeliveryOutcome
): BowlerStats {
  return {
    ...current,

    legalBalls:
      current.legalBalls +
      (isLegalDelivery(outcome.type) ? 1 : 0),

    runsConceded:
      current.runsConceded +
      getBowlerRunsConceded(outcome),

    wickets:
      current.wickets +
      (outcome.wicket?.creditedToBowler ? 1 : 0),

    wides:
      current.wides +
      (outcome.type === "wide" ? 1 : 0),

    noBalls:
      current.noBalls +
      (outcome.type === "no-ball" ? 1 : 0),
  };
}

// Update the current bowler's scorecard.

export function updateBowlingScorecard(
  innings: InningsState,
  outcome: DeliveryOutcome
): Record<string, BowlerStats> {
  if (innings.completed) {
    throw new Error(
      "Cannot score a completed innings"
    );
  }

  const bowler =
    innings.bowlingStats[innings.bowlerId];

  if (!bowler) {
    throw new Error(
      "Bowler statistics not found"
    );
  }

  const updated = calculateBowlerStats(
    bowler,
    outcome
  );

  return {
    ...innings.bowlingStats,

    [innings.bowlerId]: updated,
  };
}

// Create a display-ready bowling entry.

export function createBowlerScorecardEntry(
  stats: BowlerStats
): BowlerScorecardEntry {
  return {
    ...stats,

    overs: formatOvers(
      stats.legalBalls
    ),

    economyRate: getEconomyRate(
      stats.runsConceded,
      stats.legalBalls
    ),
  };
}

// Return the complete bowling scorecard.

export function getBowlingScorecard(
  innings: InningsState
): BowlerScorecardEntry[] {
  return Object.values(
    innings.bowlingStats
  ).map(createBowlerScorecardEntry);
}
