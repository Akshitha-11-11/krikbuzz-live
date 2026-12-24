
import type {
  DeliveryOutcome,
} from "../../types/cricket";

import type {
  DeliveryCategory,
} from "./probabilities";

import {
  getTotalRuns,
  isLegalDelivery,
} from "../cricket/scoring";

export interface SimulationStatistics {
  deliveries: number;
  legalBalls: number;
  illegalBalls: number;

  totalRuns: number;
  batterRuns: number;
  extraRuns: number;

  wickets: number;
  bowlerWickets: number;
  runOuts: number;

  dotBalls: number;
  fours: number;
  sixes: number;

  categories: Record<
    DeliveryCategory,
    number
  >;
}

export function createSimulationStatistics():
  SimulationStatistics {
  return {
    deliveries: 0,
    legalBalls: 0,
    illegalBalls: 0,

    totalRuns: 0,
    batterRuns: 0,
    extraRuns: 0,

    wickets: 0,
    bowlerWickets: 0,
    runOuts: 0,

    dotBalls: 0,
    fours: 0,
    sixes: 0,

    categories: {
      normal: 0,
      wicket: 0,
      wide: 0,
      "no-ball": 0,
      bye: 0,
      "leg-bye": 0,
    },
  };
}

// Determine the simulation category.

export function getDeliveryCategory(
  outcome: DeliveryOutcome
): DeliveryCategory {
  if (outcome.wicket !== null) {
    return "wicket";
  }

  return outcome.type;
}

// Accumulate statistics for one delivery.

export function recordDelivery(
  statistics: SimulationStatistics,
  outcome: DeliveryOutcome
): void {
  const totalRuns =
    getTotalRuns(outcome);

  const legal =
    isLegalDelivery(outcome.type);

  const category =
    getDeliveryCategory(outcome);

  statistics.deliveries++;

  statistics.categories[category]++;

  if (legal) {
    statistics.legalBalls++;
  } else {
    statistics.illegalBalls++;
  }

  statistics.totalRuns += totalRuns;

  statistics.batterRuns +=
    outcome.batterRuns;

  statistics.extraRuns +=
    outcome.extraRuns;

  if (outcome.wicket) {
    statistics.wickets++;

    if (
      outcome.wicket.creditedToBowler
    ) {
      statistics.bowlerWickets++;
    }

    if (
      outcome.wicket.type === "run-out"
    ) {
      statistics.runOuts++;
    }
  }

  if (legal && totalRuns === 0) {
    statistics.dotBalls++;
  }

  if (outcome.batterRuns === 4) {
    statistics.fours++;
  }

  if (outcome.batterRuns === 6) {
    statistics.sixes++;
  }
}

// Calculate observed category probability.

export function getCategoryPercentage(
  statistics: SimulationStatistics,
  category: DeliveryCategory
): number {
  if (statistics.deliveries === 0) {
    return 0;
  }

  return (
    statistics.categories[category] /
    statistics.deliveries
  ) * 100;
}

// Calculate average runs per delivery.

export function getAverageRuns(
  statistics: SimulationStatistics
): number {
  if (statistics.deliveries === 0) {
    return 0;
  }

  return (
    statistics.totalRuns /
    statistics.deliveries
  );
}

// Calculate runs per six legal balls.

export function getSimulatedRunRate(
  statistics: SimulationStatistics
): number {
  if (statistics.legalBalls === 0) {
    return 0;
  }

  return (
    statistics.totalRuns * 6 /
    statistics.legalBalls
  );
}
