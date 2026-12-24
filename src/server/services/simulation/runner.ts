
import type { SimulationContext } from "./context";
import type { RandomSource } from "./random";

import { systemRandom } from "./random";
import { generateDeliveryFromContext } from "./engine";

import {
  createSimulationStatistics,
  recordDelivery,
} from "./statistics";

import type {
  SimulationStatistics,
} from "./statistics";

export const MAX_SIMULATION_DELIVERIES = 1_000_000;

export function runSimulation(
  context: SimulationContext,
  deliveries: number,
  random: RandomSource = systemRandom
): SimulationStatistics {
  if (
    !Number.isSafeInteger(deliveries) ||
    deliveries < 0 ||
    deliveries > MAX_SIMULATION_DELIVERIES
  ) {
    throw new Error(
      "Invalid simulation delivery count"
    );
  }

  const statistics = createSimulationStatistics();

  for (let i = 0; i < deliveries; i++) {
    const outcome = generateDeliveryFromContext(
      context,
      random
    );

    recordDelivery(statistics, outcome);
  }

  return statistics;
}
