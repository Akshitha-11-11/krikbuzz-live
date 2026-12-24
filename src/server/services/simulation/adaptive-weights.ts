
import {
  BATTING_RUN_WEIGHTS,
} from "./probabilities";

import type {
  BatterRuns,
  DeliveryCategory,
} from "./probabilities";

import type {
  WeightedOption,
} from "./random";

import type {
  BattingAggression,
  SimulationContext,
} from "./context";

import {
  getDeliveryWeights,
} from "./free-hit";

const BATTING_MULTIPLIERS: Readonly<
  Record<
    BattingAggression,
    Record<BatterRuns, number>
  >
> = {
  defensive: {
    0: 1.15,
    1: 1.20,
    2: 1.10,
    3: 1.00,
    4: 0.75,
    6: 0.50,
  },

  balanced: {
    0: 1,
    1: 1,
    2: 1,
    3: 1,
    4: 1,
    6: 1,
  },

  aggressive: {
    0: 0.85,
    1: 0.90,
    2: 1.00,
    3: 1.00,
    4: 1.20,
    6: 1.40,
  },
};

const WICKET_MULTIPLIERS: Readonly<
  Record<BattingAggression, number>
> = {
  defensive: 0.75,
  balanced: 1,
  aggressive: 1.20,
};

// Normalize arbitrary weights to 100.

export function normalizeWeights<T>(
  options: readonly WeightedOption<T>[]
): WeightedOption<T>[] {
  if (options.length === 0) {
    throw new Error(
      "Weighted options cannot be empty"
    );
  }

  for (const option of options) {
    if (
      !Number.isFinite(option.weight) ||
      option.weight < 0
    ) {
      throw new Error(
        "Invalid option weight"
      );
    }
  }

  const total = options.reduce(
    (sum, option) =>
      sum + option.weight,
    0
  );

  if (
    !Number.isFinite(total) ||
    total <= 0
  ) {
    throw new Error(
      "Invalid total weight"
    );
  }

  return options.map(option => ({
    value: option.value,
    weight:
      (option.weight / total) * 100,
  }));
}

// Adjust batter run probabilities.

export function getAdaptiveBattingWeights(
  context: SimulationContext
): WeightedOption<BatterRuns>[] {
  const multipliers =
    BATTING_MULTIPLIERS[
      context.aggression
    ];

  const weights =
    BATTING_RUN_WEIGHTS[
      context.phase
    ].map(option => ({
      value: option.value,
      weight:
        option.weight *
        multipliers[option.value],
    }));

  return normalizeWeights(weights);
}

// Adjust wicket probability while
// preserving extra delivery probabilities.

export function getAdaptiveDeliveryWeights(
  context: SimulationContext
): WeightedOption<DeliveryCategory>[] {
  const weights = getDeliveryWeights(
    context.phase,
    context.isFreeHit
  );

  const wicketOption = weights.find(
    option => option.value === "wicket"
  );

  const normalOption = weights.find(
    option => option.value === "normal"
  );

  if (!wicketOption || !normalOption) {
    throw new Error(
      "Invalid delivery probability model"
    );
  }

  // Preserve the reduced run-out
  // probability during a free hit.

  if (context.isFreeHit) {
    return weights;
  }

  const previousWeight =
    wicketOption.weight;

  const maximumWeight =
    previousWeight +
    normalOption.weight;

  const adjustedWeight = Math.min(
    maximumWeight,
    previousWeight *
      WICKET_MULTIPLIERS[
        context.aggression
      ]
  );

  wicketOption.weight =
    adjustedWeight;

  normalOption.weight +=
    previousWeight - adjustedWeight;

  return weights;
}
