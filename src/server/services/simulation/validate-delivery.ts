
import type {
  DeliveryOutcome,
} from "../../types/cricket";

import type {
  SimulationContext,
} from "./context";

import {
  isValidBatterRuns,
} from "./deliveries";

import {
  isValidExtraRuns,
} from "./extras";

import {
  isValidDismissalType,
  isBowlerCreditedDismissal,
} from "./wickets";

import {
  isFreeHitOutcomeAllowed,
} from "./free-hit";

export function validateDeliveryOutcome(
  outcome: DeliveryOutcome,
  context: SimulationContext
): void {
  if (
    !outcome ||
    typeof outcome !== "object"
  ) {
    throw new Error(
      "Invalid delivery outcome"
    );
  }

  if (
    !isValidBatterRuns(
      outcome.batterRuns
    )
  ) {
    throw new Error(
      "Invalid batter runs"
    );
  }

  if (
    !Number.isSafeInteger(
      outcome.extraRuns
    ) ||
    outcome.extraRuns < 0
  ) {
    throw new Error(
      "Invalid extra runs"
    );
  }

  if (
    outcome.wicket !== null &&
    (
      typeof outcome.wicket !== "object" ||
      !outcome.wicket
    )
  ) {
    throw new Error(
      "Invalid wicket information"
    );
  }

  switch (outcome.type) {
    case "normal":
      if (outcome.extraRuns !== 0) {
        throw new Error(
          "Normal delivery cannot contain extras"
        );
      }
      break;

    case "wide":
      if (
        outcome.batterRuns !== 0 ||
        outcome.extraRuns !== 1 ||
        outcome.wicket !== null
      ) {
        throw new Error(
          "Invalid wide delivery"
        );
      }
      break;

    case "no-ball":
      if (
        outcome.extraRuns !== 1 ||
        outcome.wicket !== null
      ) {
        throw new Error(
          "Invalid no-ball delivery"
        );
      }
      break;

    case "bye":
    case "leg-bye":
      if (
        outcome.batterRuns !== 0 ||
        !isValidExtraRuns(
          outcome.extraRuns
        ) ||
        outcome.wicket !== null
      ) {
        throw new Error(
          "Invalid bye or leg-bye delivery"
        );
      }
      break;

    default:
      throw new Error(
        "Unsupported delivery type"
      );
  }

  if (outcome.wicket !== null) {
    const wicket = outcome.wicket;

    if (
      outcome.type !== "normal" ||
      outcome.batterRuns !== 0 ||
      outcome.extraRuns !== 0
    ) {
      throw new Error(
        "Invalid wicket delivery"
      );
    }

    if (
      wicket.playerId !==
      context.strikerId
    ) {
      throw new Error(
        "Dismissed player must be the striker"
      );
    }

    if (
      !isValidDismissalType(
        wicket.type
      )
    ) {
      throw new Error(
        "Invalid dismissal type"
      );
    }

    if (
      wicket.creditedToBowler !==
      isBowlerCreditedDismissal(
        wicket.type
      )
    ) {
      throw new Error(
        "Invalid bowler wicket attribution"
      );
    }
  }

  if (
    !isFreeHitOutcomeAllowed(
      outcome,
      context.isFreeHit
    )
  ) {
    throw new Error(
      "Dismissal not permitted on free hit"
    );
  }
}
