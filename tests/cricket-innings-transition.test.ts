
import {
  describe,
  expect,
  it,
} from "vitest";

import {
  getSecondInningsTarget,
  canStartSecondInnings,
  startSecondInnings,
} from "../src/server/services/cricket/innings-transition";

import {
  createDemoMatch,
  getCurrentInnings,
} from "../src/server/services/cricket/match";

import {
  processDelivery,
} from "../src/server/services/cricket/delivery-processor";

import {
  generateDelivery,
} from "../src/server/services/simulation/engine";

import {
  createSeededRandom,
} from "../src/server/services/simulation/random";

import {
  assertInningsConsistency,
} from "../src/server/services/cricket/consistency";

function freshMatch() {
  return createDemoMatch({
    now: 1000,
  });
}

// Generate a genuine completed first innings
// rather than manually modifying scorecards.
function completedFirstInnings(seed = 42) {
  let match = freshMatch();

  const random = createSeededRandom(seed);

  let deliveries = 0;

  while (!match.innings[0].completed) {
    if (deliveries++ >= 1000) {
      throw new Error(
        "First innings exceeded delivery limit"
      );
    }

    const outcome = generateDelivery(
      match,
      random
    );

    match = processDelivery(
      match,
      outcome,
      match.updatedAt + 2800
    ).nextState;
  }

  // Reconstruct the pre-transition state
  // specifically for testing the utility.

  return {
    ...match,
    currentInnings: 1 as const,
    innings: [match.innings[0]],
  };
}

describe("Transition eligibility", () => {
    describe("Second innings target", () => {
  it.each([
    [0, 1],
    [100, 101],
    [165, 166],
    [250, 251],
  ])(
    "converts score %s into target %s",
    (score, target) => {
      expect(
        getSecondInningsTarget(score)
      ).toBe(target);
    }
  );

  it.each([
    -1,
    1.5,
    NaN,
    Infinity,
    Number.MAX_SAFE_INTEGER,
  ])(
    "rejects invalid first innings score %s",
    (score) => {
      expect(() =>
        getSecondInningsTarget(score)
      ).toThrow(
        "Invalid first innings score"
      );
    }
  );
});
  it("rejects an ongoing first innings", () => {
    expect(
      canStartSecondInnings(
        freshMatch()
      )
    ).toBe(false);
  });

  it("accepts a completed first innings", () => {
    expect(
      canStartSecondInnings(
        completedFirstInnings()
      )
    ).toBe(true);
  });

  it("rejects a non-live match", () => {
    const match = completedFirstInnings();

    match.status = "completed";

    expect(
      canStartSecondInnings(match)
    ).toBe(false);
  });

  it("rejects a repeated transition", () => {
    const match = startSecondInnings(
      completedFirstInnings()
    );

    expect(
      canStartSecondInnings(match)
    ).toBe(false);
  });

  it("rejects starting the second innings too early", () => {
    expect(() =>
      startSecondInnings(freshMatch())
    ).toThrow(
      "Cannot start second innings"
    );
  });
});

describe("Second innings initialization", () => {
  it("creates exactly two innings", () => {
    const match = startSecondInnings(
      completedFirstInnings()
    );

    expect(match.innings).toHaveLength(2);
    expect(match.currentInnings).toBe(2);
    expect(match.innings[1].number).toBe(2);
  });

  it("reverses batting and bowling teams", () => {
    const match = startSecondInnings(
      completedFirstInnings()
    );

    const [first, second] = match.innings;

    expect(second.battingTeamId).toBe(
      first.bowlingTeamId
    );

    expect(second.bowlingTeamId).toBe(
      first.battingTeamId
    );
  });

  it("calculates the correct target", () => {
    const match = startSecondInnings(
      completedFirstInnings()
    );

    expect(match.innings[1].target).toBe(
      match.innings[0].runs + 1
    );
  });

  it("initializes a fresh scoreboard", () => {
    const match = startSecondInnings(
      completedFirstInnings()
    );

    const innings = getCurrentInnings(match);

    expect(innings.runs).toBe(0);
    expect(innings.wickets).toBe(0);
    expect(innings.legalBalls).toBe(0);
    expect(innings.extras.total).toBe(0);
    expect(innings.freeHit).toBe(false);
    expect(innings.completed).toBe(false);
  });

  it("preserves the completed first innings", () => {
    const original = completedFirstInnings();

    const match = startSecondInnings(
      original
    );

    expect(match.innings[0]).toEqual(
      original.innings[0]
    );

    expect(match.innings[0].completed)
      .toBe(true);
  });

  it("preserves match metadata and sequence", () => {
    const original = completedFirstInnings();

    const match = startSecondInnings(
      original
    );

    expect(match.id).toBe(original.id);
    expect(match.cycle).toBe(original.cycle);
    expect(match.sequence).toBe(
      original.sequence
    );

    expect(match.startedAt).toBe(
      original.startedAt
    );

    expect(match.updatedAt).toBe(
      original.updatedAt
    );

    expect(match.status).toBe("live");
    expect(match.result).toBeNull();
    expect(match.completedAt).toBeNull();
  });

  it("does not mutate the original match", () => {
    const original = completedFirstInnings();

    const before = structuredClone(original);

    startSecondInnings(original);

    expect(original).toEqual(before);
  });

  it("creates a consistent second innings", () => {
    const match = startSecondInnings(
      completedFirstInnings()
    );

    expect(() =>
      assertInningsConsistency(
        getCurrentInnings(match),
        match.config
      )
    ).not.toThrow();
  });

  it("continues delivery sequences in the second innings", () => {
    const match = startSecondInnings(
      completedFirstInnings()
    );

    const outcome = generateDelivery(
      match,
      createSeededRandom(100)
    );

    const { event } = processDelivery(
      match,
      outcome,
      match.updatedAt + 2800
    );

    expect(event.seq).toBe(
      match.sequence + 1
    );

    expect(event.innings).toBe(2);
    expect(event.over).toBe(1);
    expect(event.ball).toBe(1);
    expect(event.score.target).toBe(
      match.innings[0].runs + 1
    );
  });
});
