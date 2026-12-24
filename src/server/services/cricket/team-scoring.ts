
import type {
  InningsState,
  DeliveryOutcome,
  Extras,
} from "../../types/cricket";

import {
  getTotalRuns,
  isLegalDelivery,
} from "./scoring";

export interface TeamScoreUpdate {
  runs: number;
  wickets: number;
  legalBalls: number;
  extras: Extras;
}

// Calculate total extras.

export function calculateExtrasTotal(
  extras: Extras
): number {
  return (
    extras.wides +
    extras.noBalls +
    extras.byes +
    extras.legByes
  );
}

// Calculate updated extras without
// modifying the original object.

export function updateExtras(
  current: Extras,
  outcome: DeliveryOutcome
): Extras {
  const extras: Extras = {
    ...current,
  };

  switch (outcome.type) {
    case "wide":
      extras.wides += outcome.extraRuns;
      break;

    case "no-ball":
      extras.noBalls += outcome.extraRuns;
      break;

    case "bye":
      extras.byes += outcome.extraRuns;
      break;

    case "leg-bye":
      extras.legByes += outcome.extraRuns;
      break;

    case "normal":
      break;

    default:
      throw new Error(
        "Unsupported delivery type"
      );
  }

  extras.total =
    calculateExtrasTotal(extras);

  return extras;
}

// Calculate the next team score.
//
// Assumes the delivery has already
// passed delivery outcome validation.

export function calculateTeamScore(
  innings: InningsState,
  outcome: DeliveryOutcome
): TeamScoreUpdate {
  if (innings.completed) {
    throw new Error(
      "Cannot score a completed innings"
    );
  }

  const totalRuns =
    getTotalRuns(outcome);

  const legal =
    isLegalDelivery(outcome.type);

  return {
    runs:
      innings.runs + totalRuns,

    wickets:
      innings.wickets +
      (outcome.wicket !== null ? 1 : 0),

    legalBalls:
      innings.legalBalls +
      (legal ? 1 : 0),

    extras: updateExtras(
      innings.extras,
      outcome
    ),
  };
}
