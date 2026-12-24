
import type {
  MatchConfig,
  MatchState,
  InningsState,
  ScoreSnapshot,
} from "../../types/cricket";

import {
  DEMO_MATCH_ID,
  T20_CONFIG,
} from "./constants";

import {
  createDemoTeams,
} from "./teams";

import {
  createInnings,
} from "./innings";

import {
  formatOvers,
} from "./scoring";

export interface CreateMatchOptions {
  id?: string;
  cycle?: number;
  sequence?: number;
  config?: Readonly<MatchConfig>;
  now?: number;
}

// Validate the match configuration.

export function validateMatchConfig(
  config: Readonly<MatchConfig>
): void {
  if (config.format !== "T20") {
    throw new Error("Unsupported match format");
  }

  if (
    !Number.isSafeInteger(config.oversPerInnings) ||
    config.oversPerInnings < 1 ||
    config.oversPerInnings > 20
  ) {
    throw new Error("Invalid overs per innings");
  }

  if (config.ballsPerOver !== 6) {
    throw new Error(
      "T20 requires six legal balls per over"
    );
  }

  if (config.maxWickets !== 10) {
    throw new Error(
      "T20 requires a maximum of ten wickets"
    );
  }

  if (
    !Number.isSafeInteger(config.deliveryIntervalMs) ||
    config.deliveryIntervalMs < 1000 ||
    config.deliveryIntervalMs > 3000
  ) {
    throw new Error("Invalid delivery interval");
  }
}

// Create a new demo match.

export function createDemoMatch(
  options: CreateMatchOptions = {}
): MatchState {
  const id = options.id ?? DEMO_MATCH_ID;

  const cycle = options.cycle ?? 1;

  const sequence = options.sequence ?? 0;

  const config = {
    ...(options.config ?? T20_CONFIG),
  };

  const now = options.now ?? Date.now();

  if (id.trim().length === 0) {
    throw new Error("Match ID is required");
  }

  if (
    !Number.isSafeInteger(cycle) ||
    cycle < 1
  ) {
    throw new Error("Invalid match cycle");
  }

  if (
    !Number.isSafeInteger(sequence) ||
    sequence < 0
  ) {
    throw new Error("Invalid event sequence");
  }

  if (
    !Number.isSafeInteger(now) ||
    now < 0
  ) {
    throw new Error("Invalid timestamp");
  }

  validateMatchConfig(config);

  const teams = createDemoTeams();

  const firstInnings = createInnings(
    1,
    teams[0],
    teams[1]
  );

  return {
    id,
    cycle,

    config,
    teams,

    status: "live",

    currentInnings: 1,

    innings: [firstInnings],

    sequence,

    result: null,

    startedAt: now,
    completedAt: null,
    updatedAt: now,
  };
}

// Retrieve the current innings.

export function getCurrentInnings(
  match: MatchState
): InningsState {
  const innings = match.innings.find(
    (item) =>
      item.number === match.currentInnings
  );

  if (!innings) {
    throw new Error("Current innings not found");
  }

  return innings;
}

// Create a compact scoreboard snapshot.

export function createScoreSnapshot(
  innings: InningsState,
  config: Readonly<MatchConfig> = T20_CONFIG
): ScoreSnapshot {
  return {
    runs: innings.runs,
    wickets: innings.wickets,
    legalBalls: innings.legalBalls,

    overs: formatOvers(
      innings.legalBalls,
      config.ballsPerOver
    ),

    extras: innings.extras.total,

    target: innings.target,
  };
}
