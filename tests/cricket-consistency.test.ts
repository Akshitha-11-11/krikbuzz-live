
import {
  describe,
  expect,
  it,
} from "vitest";

import type {
  MatchState,
} from "../src/server/types/cricket";

import {
  validateInningsConsistency,
  assertInningsConsistency,
} from "../src/server/services/cricket/consistency";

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

function freshMatch() {
  return createDemoMatch({
    now: 1000,
  });
}

// Simulate an entire innings while
// checking every individual delivery.

function simulateInnings(
  initial: MatchState,
  seed: number
) {
  let match = initial;

  const random = createSeededRandom(seed);

  const inningsNumber =
    initial.currentInnings;

  let deliveries = 0;
  let illegalDeliveries = 0;

  const overBowlers = new Map<
    number,
    string
  >();

  while (
    !match.innings[inningsNumber - 1].completed
  ) {
    if (deliveries >= 1000) {
      throw new Error(
        `Innings exceeded delivery limit; seed=${seed}`
      );
    }

    const previous = getCurrentInnings(match);

    const outcome = generateDelivery(
      match,
      random
    );

    const result = processDelivery(
      match,
      outcome,
      match.updatedAt + 2800
    );

    const event = result.event;

    const updated =
      result.nextState.innings[
        event.innings - 1
      ];

    assertInningsConsistency(
      updated,
      match.config
    );

    expect(event.seq).toBe(
      match.sequence + 1
    );

    expect(result.nextState.sequence).toBe(
      event.seq
    );

    expect(updated.runs).toBe(
      previous.runs + event.totalRuns
    );

    expect(updated.legalBalls).toBe(
      previous.legalBalls +
      (event.isLegal ? 1 : 0)
    );

    expect(updated.wickets).toBe(
      previous.wickets +
      (event.outcome.wicket ? 1 : 0)
    );

    expect(event.score.runs).toBe(
      updated.runs
    );

    expect(event.score.wickets).toBe(
      updated.wickets
    );

    expect(event.score.legalBalls).toBe(
      updated.legalBalls
    );

    expect(event.score.extras).toBe(
      updated.extras.total
    );

    expect(event.inningsCompleted).toBe(
      updated.completed
    );

    if (
      event.isFreeHit &&
      event.outcome.wicket
    ) {
      expect(
        event.outcome.wicket.type
      ).toBe("run-out");
    }

    const existingBowler =
      overBowlers.get(event.over);

    if (existingBowler !== undefined) {
      expect(event.bowlerId).toBe(
        existingBowler
      );
    } else {
      const previousBowler =
        overBowlers.get(event.over - 1);

      if (previousBowler !== undefined) {
        expect(event.bowlerId).not.toBe(
          previousBowler
        );
      }

      overBowlers.set(
        event.over,
        event.bowlerId
      );
    }

    if (!event.isLegal) {
      illegalDeliveries++;
    }

    deliveries++;

    match = result.nextState;
  }

  const innings =
    match.innings[inningsNumber - 1];

  expect(innings.completed).toBe(true);

  expect(innings.legalBalls).toBe(
    deliveries - illegalDeliveries
  );

  expect(innings.wickets)
    .toBeLessThanOrEqual(10);

  expect(innings.legalBalls)
    .toBeLessThanOrEqual(
      match.config.oversPerInnings *
      match.config.ballsPerOver
    );

  return {
    match,
    innings,
    deliveries,
    illegalDeliveries,
  };
}


describe("Consistency validator", () => {
  it("accepts a new innings", () => {
    const innings = getCurrentInnings(
      freshMatch()
    );

    expect(
      validateInningsConsistency(innings)
    ).toEqual({
      valid: true,
      errors: [],
    });
  });

  it("detects an inconsistent team score", () => {
    const innings = getCurrentInnings(
      freshMatch()
    );

    innings.runs = 10;

    expect(
      validateInningsConsistency(
        innings
      ).errors
    ).toContain("Team score mismatch");
  });

  it("detects inconsistent extras", () => {
    const innings = getCurrentInnings(
      freshMatch()
    );

    innings.extras.wides = 3;

    expect(
      validateInningsConsistency(
        innings
      ).errors
    ).toContain("Extras total mismatch");
  });

  it("detects inconsistent legal deliveries", () => {
    const innings = getCurrentInnings(
      freshMatch()
    );

    innings.legalBalls = 6;

    expect(
      validateInningsConsistency(
        innings
      ).errors
    ).toContain(
      "Legal delivery count mismatch"
    );
  });

  it("detects inconsistent wickets", () => {
    const innings = getCurrentInnings(
      freshMatch()
    );

    innings.wickets = 1;

    expect(
      validateInningsConsistency(
        innings
      ).errors
    ).toContain(
      "Team wicket count mismatch"
    );
  });

  it("detects an exceeded bowling quota", () => {
    const innings = getCurrentInnings(
      freshMatch()
    );

    innings.bowlingStats[
      innings.bowlerId
    ].legalBalls = 25;

    expect(
      validateInningsConsistency(
        innings
      ).errors
    ).toContain(
      `Bowler quota exceeded: ${
        innings.bowlerId
      }`
    );
  });

  it("detects duplicate active batters", () => {
    const innings = getCurrentInnings(
      freshMatch()
    );

    innings.nonStrikerId =
      innings.strikerId;

    expect(
      validateInningsConsistency(
        innings
      ).errors
    ).toContain("Duplicate active batters");
  });

  it("throws when an invariant fails", () => {
    const innings = getCurrentInnings(
      freshMatch()
    );

    innings.runs = 100;

    expect(() =>
      assertInningsConsistency(innings)
    ).toThrow(
      "Innings consistency failure"
    );
  });
});

describe("Randomized innings integration", () => {
  it.each([1, 42, 100, 2026, 9999])(
    "completes a consistent innings with seed %s",
    (seed) => {
      const result = simulateInnings(
        freshMatch(),
        seed
      );

      expect(result.deliveries)
        .toBeGreaterThan(0);

      expect(result.innings.completed)
        .toBe(true);
    }
  );

  it("simulates 100 complete first innings", () => {
    let totalDeliveries = 0;
    let totalRuns = 0;
    let totalWickets = 0;
    let totalExtras = 0;

    let allOut = 0;
    let oversCompleted = 0;

    const start = performance.now();

    for (let seed = 1; seed <= 100; seed++) {
      const result = simulateInnings(
        freshMatch(),
        seed
      );

      totalDeliveries += result.deliveries;
      totalRuns += result.innings.runs;
      totalWickets += result.innings.wickets;
      totalExtras += result.innings.extras.total;

      if (result.innings.wickets === 10) {
        allOut++;
      } else {
        oversCompleted++;
      }
    }

    console.log({
      event: "innings_integration_benchmark",
      innings: 100,
      totalDeliveries,
      averageScore: totalRuns / 100,
      averageWickets: totalWickets / 100,
      averageExtras: totalExtras / 100,
      allOut,
      oversCompleted,
      durationMs: Math.round(
        performance.now() - start
      ),
    });

    expect(allOut + oversCompleted)
      .toBe(100);

    expect(totalDeliveries)
      .toBeGreaterThan(0);
  }, 30000);

  it("simulates 100 complete run chases", () => {
    let wins = 0;
    let losses = 0;
    let ties = 0;
    let totalDeliveries = 0;

    const start = performance.now();

    for (let seed = 1; seed <= 100; seed++) {
      // Generate a genuine first innings.

      const first = simulateInnings(
        freshMatch(),
        seed
      );

      const match = first.match;

      const target = first.innings.runs + 1;

      expect(match.currentInnings).toBe(2);

expect(match.innings).toHaveLength(2);

expect(match.innings[1].target).toBe(
  target
);

      const result = simulateInnings(
        match,
        seed + 10000
      );

      totalDeliveries += result.deliveries;

      if (result.innings.runs >= target) {
        wins++;
      } else if (
        result.innings.runs === target - 1
      ) {
        ties++;
      } else {
        losses++;
      }
    }

    console.log({
      event: "chase_integration_benchmark",
      chases: 100,
      totalDeliveries,
      wins,
      losses,
      ties,
      durationMs: Math.round(
        performance.now() - start
      ),
    });

    expect(wins + losses + ties).toBe(100);
  }, 30000);

  it("reproduces identical innings using the same seed", () => {
    const first = simulateInnings(
      freshMatch(),
      42
    );

    const second = simulateInnings(
      freshMatch(),
      42
    );

    expect(first).toEqual(second);
  });

  it("supports shortened five-over innings", () => {
    const match = createDemoMatch({
      now: 1000,
      config: {
        ...freshMatch().config,
        oversPerInnings: 5,
      },
    });

    const result = simulateInnings(
      match,
      42
    );

    expect(result.innings.completed)
      .toBe(true);

    expect(result.innings.legalBalls)
      .toBeLessThanOrEqual(30);
  });
});
