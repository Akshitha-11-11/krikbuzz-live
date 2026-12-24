
import type {
  WeightedOption,
} from "./random";

import type {
  DismissalType,
} from "../../types/cricket";

// Match phases.

export type MatchPhase =
  | "powerplay"
  | "middle"
  | "death";

// Internal simulation categories.

export type DeliveryCategory =
  | "normal"
  | "wicket"
  | "wide"
  | "no-ball"
  | "bye"
  | "leg-bye";

export type BatterRuns =
  | 0
  | 1
  | 2
  | 3
  | 4
  | 6;

export type ExtraRuns =
  | 1
  | 2
  | 3
  | 4;

// Delivery category probabilities.

export const DELIVERY_WEIGHTS: Readonly<
  Record<
    MatchPhase,
    readonly WeightedOption<DeliveryCategory>[]
  >
> = {
  powerplay: [
    { value: "normal", weight: 91 },
    { value: "wicket", weight: 4 },
    { value: "wide", weight: 3 },
    { value: "no-ball", weight: 0.5 },
    { value: "bye", weight: 0.5 },
    { value: "leg-bye", weight: 1 },
  ],

  middle: [
    { value: "normal", weight: 92 },
    { value: "wicket", weight: 4 },
    { value: "wide", weight: 2.5 },
    { value: "no-ball", weight: 0.5 },
    { value: "bye", weight: 0.5 },
    { value: "leg-bye", weight: 0.5 },
  ],

  death: [
    { value: "normal", weight: 87 },
    { value: "wicket", weight: 7 },
    { value: "wide", weight: 3.5 },
    { value: "no-ball", weight: 1 },
    { value: "bye", weight: 0.5 },
    { value: "leg-bye", weight: 1 },
  ],
};

// Batter run probabilities.

export const BATTING_RUN_WEIGHTS: Readonly<
  Record<
    MatchPhase,
    readonly WeightedOption<BatterRuns>[]
  >
> = {
  powerplay: [
    { value: 0, weight: 32 },
    { value: 1, weight: 30 },
    { value: 2, weight: 10 },
    { value: 3, weight: 2 },
    { value: 4, weight: 19 },
    { value: 6, weight: 7 },
  ],

  middle: [
    { value: 0, weight: 28 },
    { value: 1, weight: 39 },
    { value: 2, weight: 15 },
    { value: 3, weight: 2 },
    { value: 4, weight: 12 },
    { value: 6, weight: 4 },
  ],

  death: [
    { value: 0, weight: 23 },
    { value: 1, weight: 25 },
    { value: 2, weight: 12 },
    { value: 3, weight: 2 },
    { value: 4, weight: 23 },
    { value: 6, weight: 15 },
  ],
};

// Additional batter runs on a no-ball.
// The mandatory no-ball penalty is added separately.

export const NO_BALL_RUN_WEIGHTS:
  readonly WeightedOption<BatterRuns>[] = [
    { value: 0, weight: 40 },
    { value: 1, weight: 25 },
    { value: 2, weight: 10 },
    { value: 3, weight: 2 },
    { value: 4, weight: 18 },
    { value: 6, weight: 5 },
  ];

// Bye and leg-bye probabilities.

export const EXTRA_RUN_WEIGHTS:
  readonly WeightedOption<ExtraRuns>[] = [
    { value: 1, weight: 85 },
    { value: 2, weight: 10 },
    { value: 3, weight: 2 },
    { value: 4, weight: 3 },
  ];

// Dismissal probabilities.

export const DISMISSAL_WEIGHTS:
  readonly WeightedOption<DismissalType>[] = [
    { value: "caught", weight: 55 },
    { value: "bowled", weight: 23 },
    { value: "lbw", weight: 12 },
    { value: "run-out", weight: 7 },
    { value: "stumped", weight: 3 },
  ];

// Determine the phase from legal deliveries bowled.

export function getMatchPhase(
  legalBalls: number,
  oversPerInnings: number = 20
): MatchPhase {
  if (
    !Number.isSafeInteger(oversPerInnings) ||
    oversPerInnings < 1 ||
    oversPerInnings > 20
  ) {
    throw new Error(
      "Invalid overs per innings"
    );
  }

  const maximumBalls =
    oversPerInnings * 6;

  if (
    !Number.isSafeInteger(legalBalls) ||
    legalBalls < 0 ||
    legalBalls >= maximumBalls
  ) {
    throw new Error(
      "Invalid legal ball count for active innings"
    );
  }

  // Proportional phases also support
  // shortened matches used in testing.

  const progress =
    legalBalls / maximumBalls;

  if (progress < 0.3) {
    return "powerplay";
  }

  if (progress < 0.75) {
    return "middle";
  }

  return "death";
}
