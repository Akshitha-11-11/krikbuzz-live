
import type {
  MatchState,
  DeliveryOutcome,
} from "../../types/cricket";

import {
  weightedChoice,
  systemRandom,
} from "./random";

import type {
  RandomSource,
} from "./random";

import {
  createSimulationContext,
} from "./context";

import type {
  SimulationContext,
} from "./context";

import {
  getAdaptiveBattingWeights,
  getAdaptiveDeliveryWeights,
} from "./adaptive-weights";

import {
  createNormalDelivery,
} from "./deliveries";

import {
  generateExtraDelivery,
} from "./extras";

import {
  generateWicketDelivery,
} from "./wickets";

import {
  createFreeHitWicketDelivery,
} from "./free-hit";

import {
  validateDeliveryOutcome,
} from "./validate-delivery";

// Generate a delivery using
// an existing simulation context.

export function generateDeliveryFromContext(
  context: SimulationContext,
  random: RandomSource = systemRandom
): DeliveryOutcome {
  const category = weightedChoice(
    getAdaptiveDeliveryWeights(
      context
    ),
    random
  );

  let outcome: DeliveryOutcome;

  switch (category) {
    case "normal": {
      const runs = weightedChoice(
        getAdaptiveBattingWeights(
          context
        ),
        random
      );

      outcome =
        createNormalDelivery(runs);

      break;
    }

    case "wicket":
      outcome = context.isFreeHit
        ? createFreeHitWicketDelivery(
            context.strikerId
          )
        : generateWicketDelivery(
            context.strikerId,
            random
          );

      break;

    case "wide":
    case "no-ball":
    case "bye":
    case "leg-bye":
      outcome =
        generateExtraDelivery(
          category,
          random
        );

      break;

    default:
      throw new Error(
        "Unsupported delivery category"
      );
  }

  validateDeliveryOutcome(
    outcome,
    context
  );

  return outcome;
}

// Main public simulation entry point.

export function generateDelivery(
  match: MatchState,
  random: RandomSource = systemRandom
): DeliveryOutcome {
  const context =
    createSimulationContext(match);

  return generateDeliveryFromContext(
    context,
    random
  );
}
