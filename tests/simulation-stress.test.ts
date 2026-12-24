
import {
  describe,
  expect,
  it,
} from "vitest";

import {
  createDemoMatch,
} from "../src/server/services/cricket/match";

import {
  createSimulationContext,
} from "../src/server/services/simulation/context";

import {
  createSeededRandom,
} from "../src/server/services/simulation/random";

import {
  getAdaptiveDeliveryWeights,
} from "../src/server/services/simulation/adaptive-weights";

import {
  runSimulation,
  MAX_SIMULATION_DELIVERIES,
} from "../src/server/services/simulation/runner";

import {
  createSimulationStatistics,
  recordDelivery,
  getCategoryPercentage,
  getAverageRuns,
  getSimulatedRunRate,
} from "../src/server/services/simulation/statistics";

import {
  createNormalDelivery,
} from "../src/server/services/simulation/deliveries";

import {
  createWideDelivery,
  createNoBallDelivery,
  createByeDelivery,
} from "../src/server/services/simulation/extras";

import {
  createWicketDelivery,
} from "../src/server/services/simulation/wickets";

import type {
  MatchPhase,
} from "../src/server/services/simulation/probabilities";

const SAMPLE_SIZE = 100_000;

const phases: MatchPhase[] = [
  "powerplay",
  "middle",
  "death",
];

function newContext() {
  return createSimulationContext(
    createDemoMatch()
  );
}

describe("Simulation statistics", () => {
  it("initializes empty statistics", () => {
    const stats =
      createSimulationStatistics();

    expect(stats.deliveries).toBe(0);
    expect(stats.totalRuns).toBe(0);
    expect(stats.wickets).toBe(0);
    expect(stats.legalBalls).toBe(0);
  });

  it("records normal deliveries", () => {
    const stats =
      createSimulationStatistics();

    recordDelivery(
      stats,
      createNormalDelivery(4)
    );

    expect(stats.deliveries).toBe(1);
    expect(stats.totalRuns).toBe(4);
    expect(stats.batterRuns).toBe(4);
    expect(stats.fours).toBe(1);
    expect(stats.legalBalls).toBe(1);
  });

  it("records illegal deliveries", () => {
    const stats =
      createSimulationStatistics();

    recordDelivery(
      stats,
      createWideDelivery()
    );

    recordDelivery(
      stats,
      createNoBallDelivery(6)
    );

    expect(stats.deliveries).toBe(2);
    expect(stats.legalBalls).toBe(0);
    expect(stats.illegalBalls).toBe(2);
    expect(stats.totalRuns).toBe(8);
    expect(stats.extraRuns).toBe(2);
    expect(stats.sixes).toBe(1);
  });

  it("records wicket attribution", () => {
    const stats =
      createSimulationStatistics();

    recordDelivery(
      stats,
      createWicketDelivery(
        "hyh-01",
        "caught"
      )
    );

    recordDelivery(
      stats,
      createWicketDelivery(
        "hyh-02",
        "run-out"
      )
    );

    expect(stats.wickets).toBe(2);
    expect(stats.bowlerWickets).toBe(1);
    expect(stats.runOuts).toBe(1);
  });

  it("records legal dot balls", () => {
    const stats =
      createSimulationStatistics();

    recordDelivery(
      stats,
      createNormalDelivery(0)
    );

    recordDelivery(
      stats,
      createWideDelivery()
    );

    expect(stats.dotBalls).toBe(1);
  });

  it("calculates category percentages", () => {
    const stats =
      createSimulationStatistics();

    recordDelivery(
      stats,
      createNormalDelivery(4)
    );

    recordDelivery(
      stats,
      createWideDelivery()
    );

    expect(
      getCategoryPercentage(
        stats,
        "wide"
      )
    ).toBe(50);
  });

  it("calculates average runs", () => {
    const stats =
      createSimulationStatistics();

    recordDelivery(
      stats,
      createNormalDelivery(4)
    );

    recordDelivery(
      stats,
      createNormalDelivery(2)
    );

    expect(
      getAverageRuns(stats)
    ).toBe(3);
  });

  it("calculates run rate using legal balls", () => {
    const stats =
      createSimulationStatistics();

    recordDelivery(
      stats,
      createNormalDelivery(4)
    );

    recordDelivery(
      stats,
      createWideDelivery()
    );

    recordDelivery(
      stats,
      createByeDelivery(1)
    );

    expect(
      getSimulatedRunRate(stats)
    ).toBe(18);
  });

  it("handles empty statistics safely", () => {
    const stats =
      createSimulationStatistics();

    expect(
      getAverageRuns(stats)
    ).toBe(0);

    expect(
      getSimulatedRunRate(stats)
    ).toBe(0);

    expect(
      getCategoryPercentage(
        stats,
        "normal"
      )
    ).toBe(0);
  });
});

describe("Simulation runner", () => {
  it("supports zero deliveries", () => {
    const stats = runSimulation(
      newContext(),
      0
    );

    expect(stats.deliveries).toBe(0);
  });

  it.each([
    -1,
    1.5,
    NaN,
    Infinity,
    MAX_SIMULATION_DELIVERIES + 1,
  ])(
    "rejects invalid delivery count: %s",
    (count) => {
      expect(() =>
        runSimulation(
          newContext(),
          count
        )
      ).toThrow(
        "Invalid simulation delivery count"
      );
    }
  );

  it("reproduces seeded simulations", () => {
    const context = newContext();

    const first = runSimulation(
      context,
      10_000,
      createSeededRandom(42)
    );

    const second = runSimulation(
      context,
      10_000,
      createSeededRandom(42)
    );

    expect(first).toEqual(second);
  });

  it("does not mutate simulation context", () => {
    const context = newContext();

    const before =
      structuredClone(context);

    runSimulation(
      context,
      10_000,
      createSeededRandom(42)
    );

    expect(context).toEqual(before);
  });
});

describe("Large-scale probability validation", () => {
  it.each(phases)(
    "validates %s probability distribution",
    (phase) => {
      const context = newContext();

      context.phase = phase;
      context.aggression = "balanced";

      const stats = runSimulation(
        context,
        SAMPLE_SIZE,
        createSeededRandom(123)
      );

      expect(
        stats.deliveries
      ).toBe(SAMPLE_SIZE);

      const expectedWeights =
        getAdaptiveDeliveryWeights(
          context
        );

      for (
        const option of expectedWeights
      ) {
        const observed =
          getCategoryPercentage(
            stats,
            option.value
          );

        const probability =
          option.weight / 100;

        // Six-standard-deviation
        // sampling tolerance.

        const tolerance =
          6 *
          Math.sqrt(
            probability *
            (1 - probability) /
            SAMPLE_SIZE
          ) *
          100;

        expect(
          Math.abs(
            observed - option.weight
          )
        ).toBeLessThanOrEqual(
          tolerance + 0.01
        );
      }
    },
    30_000
  );

  it.each(phases)(
    "preserves accounting invariants in %s",
    (phase) => {
      const context = newContext();

      context.phase = phase;

      const stats = runSimulation(
        context,
        SAMPLE_SIZE,
        createSeededRandom(456)
      );

      expect(
        stats.legalBalls +
        stats.illegalBalls
      ).toBe(stats.deliveries);

      expect(
        stats.batterRuns +
        stats.extraRuns
      ).toBe(stats.totalRuns);

      expect(
        stats.bowlerWickets +
        stats.runOuts
      ).toBe(stats.wickets);

     expect(
  Object.values(stats.categories)
    .reduce<number>(
      (sum, count) =>
        sum + Number(count),
      0
    )
).toBe(stats.deliveries);

      expect(
        stats.categories.wide +
        stats.categories["no-ball"]
      ).toBe(stats.illegalBalls);

      expect(
        stats.categories.wicket
      ).toBe(stats.wickets);
    },
    30_000
  );
});

describe("Free-hit stress validation", () => {
  it.each(phases)(
    "prevents prohibited wickets in %s",
    (phase) => {
      const context = newContext();

      context.phase = phase;
      context.isFreeHit = true;
      context.aggression = "aggressive";

      const stats = runSimulation(
        context,
        SAMPLE_SIZE,
        createSeededRandom(789)
      );

      expect(
        stats.bowlerWickets
      ).toBe(0);

      expect(
        stats.wickets
      ).toBe(stats.runOuts);

      expect(
        stats.runOuts
      ).toBeGreaterThan(0);
    },
    30_000
  );

  it("preserves free-hit wicket probability", () => {
    const context = newContext();

    context.isFreeHit = true;
    context.aggression = "aggressive";

    const stats = runSimulation(
      context,
      SAMPLE_SIZE,
      createSeededRandom(42)
    );

    const observed =
      getCategoryPercentage(
        stats,
        "wicket"
      );

    expect(
      Math.abs(observed - 0.28)
    ).toBeLessThan(0.12);
  }, 30_000);
});

describe("Batting aggression validation", () => {
  it("increases aggressive boundary frequency", () => {
    const context = newContext();

    context.aggression = "defensive";

    const defensive = runSimulation(
      context,
      SAMPLE_SIZE,
      createSeededRandom(42)
    );

    context.aggression = "aggressive";

    const aggressive = runSimulation(
      context,
      SAMPLE_SIZE,
      createSeededRandom(42)
    );

    expect(
      aggressive.fours +
      aggressive.sixes
    ).toBeGreaterThan(
      defensive.fours +
      defensive.sixes
    );
  }, 30_000);

  it("increases aggressive wicket frequency", () => {
    const context = newContext();

    context.aggression = "defensive";

    const defensive = runSimulation(
      context,
      SAMPLE_SIZE,
      createSeededRandom(42)
    );

    context.aggression = "aggressive";

    const aggressive = runSimulation(
      context,
      SAMPLE_SIZE,
      createSeededRandom(42)
    );

    expect(
      aggressive.wickets
    ).toBeGreaterThan(
      defensive.wickets
    );
  }, 30_000);

  it("increases aggressive scoring rate", () => {
    const context = newContext();

    context.aggression = "defensive";

    const defensive = runSimulation(
      context,
      SAMPLE_SIZE,
      createSeededRandom(42)
    );

    context.aggression = "aggressive";

    const aggressive = runSimulation(
      context,
      SAMPLE_SIZE,
      createSeededRandom(42)
    );

    expect(
      getAverageRuns(aggressive)
    ).toBeGreaterThan(
      getAverageRuns(defensive)
    );
  }, 30_000);
});
