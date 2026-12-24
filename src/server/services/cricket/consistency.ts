
import type {
  InningsState,
  MatchConfig,
} from "../../types/cricket";

import { T20_CONFIG } from "./constants";

import {
  getBowlerBallLimit,
} from "./bowler-rotation";

import {
  detectInningsCompletion,
} from "./innings-completion";

export interface ConsistencyResult {
  valid: boolean;
  errors: string[];
}

export function validateInningsConsistency(
  innings: InningsState,
  config: Readonly<MatchConfig> = T20_CONFIG
): ConsistencyResult {
  const errors: string[] = [];

  const batters = Object.values(
    innings.battingStats
  );

  const bowlers = Object.values(
    innings.bowlingStats
  );

  // 1. Team runs must equal batter runs
  // plus all extras.

  const batterRuns = batters.reduce(
    (sum, batter) => sum + batter.runs,
    0
  );

  if (
    innings.runs !==
    batterRuns + innings.extras.total
  ) {
    errors.push("Team score mismatch");
  }

  // 2. Extras must reconcile.

  const extras =
    innings.extras.wides +
    innings.extras.noBalls +
    innings.extras.byes +
    innings.extras.legByes;

  if (extras !== innings.extras.total) {
    errors.push("Extras total mismatch");
  }

  // 3. Legal delivery counts must reconcile.

  const bowlerBalls = bowlers.reduce(
    (sum, bowler) =>
      sum + bowler.legalBalls,
    0
  );

  if (bowlerBalls !== innings.legalBalls) {
    errors.push("Legal delivery count mismatch");
  }

  // 4. Dismissed batters must match
  // the team wicket count.

  const dismissed = batters.filter(
    batter => batter.isOut
  );

  if (dismissed.length !== innings.wickets) {
    errors.push("Team wicket count mismatch");
  }

  // 5. Run-outs are not credited
  // to individual bowlers.

  const runOuts = dismissed.filter(
    batter => batter.dismissal === "run-out"
  ).length;

  const bowlerWickets = bowlers.reduce(
    (sum, bowler) => sum + bowler.wickets,
    0
  );

  if (
    bowlerWickets !==
    innings.wickets - runOuts
  ) {
    errors.push("Bowling wicket count mismatch");
  }

  // 6. Byes and leg-byes are not
  // charged to the bowler.

  const conceded = bowlers.reduce(
    (sum, bowler) =>
      sum + bowler.runsConceded,
    0
  );

  const expectedConceded =
    innings.runs -
    innings.extras.byes -
    innings.extras.legByes;

  if (conceded !== expectedConceded) {
    errors.push("Bowling runs conceded mismatch");
  }

  // 7. Bowling quotas.

  const quota = getBowlerBallLimit(config);

  for (const bowler of bowlers) {
    if (bowler.legalBalls > quota) {
      errors.push(
        `Bowler quota exceeded: ${bowler.playerId}`
      );
    }
  }

  // 8. Batter statistics.

  for (const batter of batters) {
    if (
      batter.fours * 4 +
      batter.sixes * 6 >
      batter.runs
    ) {
      errors.push(
        `Invalid boundary count: ${batter.playerId}`
      );
    }

    if (
      batter.isOut !==
      (batter.dismissal !== null)
    ) {
      errors.push(
        `Invalid dismissal state: ${batter.playerId}`
      );
    }
  }

  // 9. Active batter positions.

  if (!innings.completed) {
    if (
      innings.strikerId ===
      innings.nonStrikerId
    ) {
      errors.push("Duplicate active batters");
    }

    const striker =
      innings.battingStats[innings.strikerId];

    const nonStriker =
      innings.battingStats[
        innings.nonStrikerId
      ];

    if (!striker || striker.isOut) {
      errors.push("Invalid active striker");
    }

    if (!nonStriker || nonStriker.isOut) {
      errors.push("Invalid active non-striker");
    }

    if (
      !innings.bowlingStats[innings.bowlerId]
    ) {
      errors.push("Invalid active bowler");
    }
  }

  // 10. Innings completion.

  try {
    const completion =
      detectInningsCompletion(
        innings,
        config
      );

    if (
      completion.completed !==
      innings.completed
    ) {
      errors.push(
        "Innings completion flag mismatch"
      );
    }
  } catch {
    errors.push("Invalid innings completion state");
  }

  if (innings.completed && innings.freeHit) {
    errors.push(
      "Completed innings has pending free hit"
    );
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

// Throw an error when an invariant fails.

export function assertInningsConsistency(
  innings: InningsState,
  config: Readonly<MatchConfig> = T20_CONFIG
): void {
  const result = validateInningsConsistency(
    innings,
    config
  );

  if (!result.valid) {
    throw new Error(
      `Innings consistency failure: ${
        result.errors.join("; ")
      }`
    );
  }
}
