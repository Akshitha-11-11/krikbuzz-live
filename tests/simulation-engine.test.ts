
import {
  describe,
  expect,
  it,
} from "vitest";

import {
  createDemoMatch,
  getCurrentInnings,
} from "../src/server/services/cricket/match";

import {
  createInnings,
} from "../src/server/services/cricket/innings";

import {
  createSimulationContext,
  determineAggression,
} from "../src/server/services/simulation/context";

import {
  normalizeWeights,
  getAdaptiveBattingWeights,
  getAdaptiveDeliveryWeights,
} from "../src/server/services/simulation/adaptive-weights";

import {
  generateDelivery,
  generateDeliveryFromContext,
} from "../src/server/services/simulation/engine";

import {
  validateDeliveryOutcome,
} from "../src/server/services/simulation/validate-delivery";

import {
  createNormalDelivery,
} from "../src/server/services/simulation/deliveries";

import {
  createWicketDelivery,
} from "../src/server/services/simulation/wickets";

import {
  createWideDelivery,
} from "../src/server/services/simulation/extras";

import {
  createSeededRandom,
} from "../src/server/services/simulation/random";

import type {
  DeliveryOutcome,
} from "../src/server/types/cricket";

// Supply deterministic random values.

function randomSequence(
  ...values: number[]
): () => number {
  let index = 0;

  return () => {
    if (index >= values.length) {
      throw new Error(
        "Random sequence exhausted"
      );
    }

    return values[index++];
  };
}

function newContext() {
  return createSimulationContext(
    createDemoMatch()
  );
}

describe("Simulation context", () => {
  it("creates opening match context", () => {
    const context = newContext();

    expect(context.matchId).toBe("demo");
    expect(context.innings).toBe(1);
    expect(context.phase).toBe("powerplay");
    expect(context.remainingBalls).toBe(120);
    expect(context.remainingWickets).toBe(10);
    expect(context.target).toBeNull();
    expect(context.aggression).toBe("balanced");
  });

  it("detects middle overs", () => {
    const match = createDemoMatch();

    getCurrentInnings(match)
      .legalBalls = 42;

    expect(
      createSimulationContext(match).phase
    ).toBe("middle");
  });

  it("detects death overs", () => {
    const match = createDemoMatch();

    getCurrentInnings(match)
      .legalBalls = 96;

    const context =
      createSimulationContext(match);

    expect(context.phase).toBe("death");
    expect(context.aggression).toBe(
      "aggressive"
    );
  });

  it("detects defensive batting", () => {
    const match = createDemoMatch();

    const innings =
      getCurrentInnings(match);

    innings.legalBalls = 48;
    innings.wickets = 6;

    expect(
      createSimulationContext(match)
        .aggression
    ).toBe("defensive");
  });

  it("calculates chase pressure", () => {
    const match = createDemoMatch();

    match.innings[0].completed = true;

    const second = createInnings(
      2,
      match.teams[1],
      match.teams[0],
      181
    );

    second.runs = 121;
    second.legalBalls = 90;

    match.innings.push(second);
    match.currentInnings = 2;

    const context =
      createSimulationContext(match);

    expect(context.runsRequired).toBe(60);
    expect(context.remainingBalls).toBe(30);
    expect(context.requiredRunRate).toBe(12);
    expect(context.aggression).toBe(
      "aggressive"
    );
  });

  it("recognizes free hits", () => {
    const match = createDemoMatch();

    getCurrentInnings(match)
      .freeHit = true;

    const context =
      createSimulationContext(match);

    expect(context.isFreeHit).toBe(true);
    expect(context.aggression).toBe(
      "aggressive"
    );
  });

  it("rejects completed matches", () => {
    const match = createDemoMatch();

    match.status = "completed";

    expect(() =>
      createSimulationContext(match)
    ).toThrow("Match is not live");
  });

  it("rejects scheduled matches", () => {
    const match = createDemoMatch();

    match.status = "scheduled";

    expect(() =>
      createSimulationContext(match)
    ).toThrow("Match is not live");
  });

  it("rejects completed innings", () => {
    const match = createDemoMatch();

    getCurrentInnings(match)
      .completed = true;

    expect(() =>
      createSimulationContext(match)
    ).toThrow(
      "Current innings is completed"
    );
  });

  it("rejects exhausted legal balls", () => {
    const match = createDemoMatch();

    getCurrentInnings(match)
      .legalBalls = 120;

    expect(() =>
      createSimulationContext(match)
    ).toThrow(
      "No legal balls remaining"
    );
  });

  it("rejects exhausted wickets", () => {
    const match = createDemoMatch();

    getCurrentInnings(match)
      .wickets = 10;

    expect(() =>
      createSimulationContext(match)
    ).toThrow(
      "No wickets remaining"
    );
  });

  it("rejects already successful chases", () => {
    const match = createDemoMatch();

    match.innings[0].completed = true;

    const second = createInnings(
      2,
      match.teams[1],
      match.teams[0],
      100
    );

    second.runs = 100;

    match.innings.push(second);
    match.currentInnings = 2;

    expect(() =>
      createSimulationContext(match)
    ).toThrow(
      "Chase target already achieved"
    );
  });

  it("uses defensive strategy for easy chases", () => {
    expect(
      determineAggression({
        phase: "death",
        remainingWickets: 8,
        requiredRunRate: 3,
        isFreeHit: false,
      })
    ).toBe("defensive");
  });

  it("prioritizes free-hit aggression", () => {
    expect(
      determineAggression({
        phase: "middle",
        remainingWickets: 2,
        requiredRunRate: 2,
        isFreeHit: true,
      })
    ).toBe("aggressive");
  });
});

describe("Adaptive probability weights", () => {
  it("normalizes arbitrary weights", () => {
    expect(
      normalizeWeights([
        { value: "A", weight: 1 },
        { value: "B", weight: 3 },
      ])
    ).toEqual([
      { value: "A", weight: 25 },
      { value: "B", weight: 75 },
    ]);
  });

  it("rejects empty weights", () => {
    expect(() =>
      normalizeWeights([])
    ).toThrow();
  });

  it("rejects negative weights", () => {
    expect(() =>
      normalizeWeights([
        { value: "A", weight: -1 },
      ])
    ).toThrow();
  });

  it("rejects zero total weight", () => {
    expect(() =>
      normalizeWeights([
        { value: "A", weight: 0 },
      ])
    ).toThrow();
  });

  it("rejects non-finite weights", () => {
    expect(() =>
      normalizeWeights([
        { value: "A", weight: Infinity },
      ])
    ).toThrow();
  });

  it.each([
    "defensive",
    "balanced",
    "aggressive",
  ] as const)(
    "%s batting weights total 100",
    (aggression) => {
      const context = newContext();

      context.aggression = aggression;

      const total =
        getAdaptiveBattingWeights(context)
          .reduce(
            (sum, option) =>
              sum + option.weight,
            0
          );

      expect(total).toBeCloseTo(100);
    }
  );

  it("increases aggressive boundaries", () => {
    const context = newContext();

    const balanced =
      getAdaptiveBattingWeights(context)
        .filter(o =>
          o.value === 4 || o.value === 6
        )
        .reduce(
          (sum, o) => sum + o.weight,
          0
        );

    context.aggression = "aggressive";

    const aggressive =
      getAdaptiveBattingWeights(context)
        .filter(o =>
          o.value === 4 || o.value === 6
        )
        .reduce(
          (sum, o) => sum + o.weight,
          0
        );

    expect(aggressive).toBeGreaterThan(
      balanced
    );
  });

  it("reduces defensive boundaries", () => {
    const context = newContext();

    context.aggression = "defensive";

    const boundaries =
      getAdaptiveBattingWeights(context)
        .filter(o =>
          o.value === 4 || o.value === 6
        )
        .reduce(
          (sum, o) => sum + o.weight,
          0
        );

    expect(boundaries).toBeLessThan(26);
  });

  it("increases aggressive wicket risk", () => {
    const context = newContext();

    context.aggression = "aggressive";

    const wicket =
      getAdaptiveDeliveryWeights(context)
        .find(o =>
          o.value === "wicket"
        )!.weight;

    expect(wicket).toBeCloseTo(4.8);
  });

  it("reduces defensive wicket risk", () => {
    const context = newContext();

    context.aggression = "defensive";

    const wicket =
      getAdaptiveDeliveryWeights(context)
        .find(o =>
          o.value === "wicket"
        )!.weight;

    expect(wicket).toBeCloseTo(3);
  });

  it("preserves free-hit wicket probability", () => {
    const context = newContext();

    context.isFreeHit = true;
    context.aggression = "aggressive";

    const wicket =
      getAdaptiveDeliveryWeights(context)
        .find(o =>
          o.value === "wicket"
        )!.weight;

    expect(wicket).toBeCloseTo(0.28);
  });

  it("preserves extra probabilities", () => {
    const context = newContext();

    const original =
      getAdaptiveDeliveryWeights(context);

    context.aggression = "aggressive";

    const adjusted =
      getAdaptiveDeliveryWeights(context);

    expect(
      adjusted.slice(2)
    ).toEqual(
      original.slice(2)
    );
  });

  it.each([
    "defensive",
    "balanced",
    "aggressive",
  ] as const)(
    "%s delivery weights total 100",
    (aggression) => {
      const context = newContext();

      context.aggression = aggression;

      const total =
        getAdaptiveDeliveryWeights(context)
          .reduce(
            (sum, option) =>
              sum + option.weight,
            0
          );

      expect(total).toBeCloseTo(100);
    }
  );
});

describe("Delivery outcome validation", () => {
  it("accepts normal deliveries", () => {
    expect(() =>
      validateDeliveryOutcome(
        createNormalDelivery(4),
        newContext()
      )
    ).not.toThrow();
  });

  it("accepts valid wickets", () => {
    const context = newContext();

    expect(() =>
      validateDeliveryOutcome(
        createWicketDelivery(
          context.strikerId,
          "caught"
        ),
        context
      )
    ).not.toThrow();
  });

  it("rejects invalid batter runs", () => {
    const outcome =
      createNormalDelivery(4);

    outcome.batterRuns = 5;

    expect(() =>
      validateDeliveryOutcome(
        outcome,
        newContext()
      )
    ).toThrow();
  });

  it("rejects negative extras", () => {
    const outcome =
      createNormalDelivery(0);

    outcome.extraRuns = -1;

    expect(() =>
      validateDeliveryOutcome(
        outcome,
        newContext()
      )
    ).toThrow();
  });

  it("rejects extras on normal deliveries", () => {
    const outcome =
      createNormalDelivery(4);

    outcome.extraRuns = 1;

    expect(() =>
      validateDeliveryOutcome(
        outcome,
        newContext()
      )
    ).toThrow();
  });

  it("rejects batter runs on wides", () => {
    const outcome =
      createWideDelivery();

    outcome.batterRuns = 1;

    expect(() =>
      validateDeliveryOutcome(
        outcome,
        newContext()
      )
    ).toThrow();
  });

  it("rejects incorrect no-ball penalties", () => {
    const outcome: DeliveryOutcome = {
      type: "no-ball",
      batterRuns: 0,
      extraRuns: 0,
      wicket: null,
    };

    expect(() =>
      validateDeliveryOutcome(
        outcome,
        newContext()
      )
    ).toThrow();
  });

  it("rejects batter runs on byes", () => {
    const outcome: DeliveryOutcome = {
      type: "bye",
      batterRuns: 2,
      extraRuns: 1,
      wicket: null,
    };

    expect(() =>
      validateDeliveryOutcome(
        outcome,
        newContext()
      )
    ).toThrow();
  });

  it("rejects invalid leg-bye runs", () => {
    const outcome: DeliveryOutcome = {
      type: "leg-bye",
      batterRuns: 0,
      extraRuns: 5,
      wicket: null,
    };

    expect(() =>
      validateDeliveryOutcome(
        outcome,
        newContext()
      )
    ).toThrow();
  });

  it("rejects non-striker dismissals", () => {
    const context = newContext();

    expect(() =>
      validateDeliveryOutcome(
        createWicketDelivery(
          context.nonStrikerId,
          "run-out"
        ),
        context
      )
    ).toThrow();
  });

  it("rejects incorrect bowler attribution", () => {
    const context = newContext();

    const outcome =
      createWicketDelivery(
        context.strikerId,
        "run-out"
      );

    outcome.wicket!
      .creditedToBowler = true;

    expect(() =>
      validateDeliveryOutcome(
        outcome,
        context
      )
    ).toThrow();
  });

  it("rejects prohibited free-hit dismissals", () => {
    const context = newContext();

    context.isFreeHit = true;

    expect(() =>
      validateDeliveryOutcome(
        createWicketDelivery(
          context.strikerId,
          "bowled"
        ),
        context
      )
    ).toThrow(
      "Dismissal not permitted on free hit"
    );
  });

  it("rejects runs on wicket deliveries", () => {
    const context = newContext();

    const outcome =
      createWicketDelivery(
        context.strikerId,
        "caught"
      );

    outcome.batterRuns = 1;

    expect(() =>
      validateDeliveryOutcome(
        outcome,
        context
      )
    ).toThrow();
  });

  it("rejects missing wicket information", () => {
    const outcome =
      createNormalDelivery(0);

    delete (
      outcome as Partial<DeliveryOutcome>
    ).wicket;

    expect(() =>
      validateDeliveryOutcome(
        outcome,
        newContext()
      )
    ).toThrow();
  });
});

describe("Unified simulation engine", () => {
  it("generates a normal dot ball", () => {
    expect(
      generateDelivery(
        createDemoMatch(),
        randomSequence(0, 0)
      )
    ).toEqual(
      createNormalDelivery(0)
    );
  });

  it("generates a six", () => {
    expect(
      generateDelivery(
        createDemoMatch(),
        randomSequence(0, 0.99)
      )
    ).toEqual(
      createNormalDelivery(6)
    );
  });

  it("generates a wicket", () => {
    const match = createDemoMatch();

    const outcome =
      generateDelivery(
        match,
        randomSequence(0.92, 0)
      );

    expect(
      outcome.wicket?.type
    ).toBe("caught");
  });

  it("generates a wide", () => {
    expect(
      generateDelivery(
        createDemoMatch(),
        randomSequence(0.96)
      ).type
    ).toBe("wide");
  });

  it("generates a no-ball", () => {
    expect(
      generateDelivery(
        createDemoMatch(),
        randomSequence(0.982, 0)
      ).type
    ).toBe("no-ball");
  });

  it("generates a bye", () => {
    expect(
      generateDelivery(
        createDemoMatch(),
        randomSequence(0.987, 0)
      ).type
    ).toBe("bye");
  });

  it("generates a leg-bye", () => {
    expect(
      generateDelivery(
        createDemoMatch(),
        randomSequence(0.995, 0)
      ).type
    ).toBe("leg-bye");
  });

  it("generates only run-out wickets on free hits", () => {
    const context = newContext();

    context.isFreeHit = true;
    context.aggression = "aggressive";

    const outcome =
      generateDeliveryFromContext(
        context,
        randomSequence(0.949)
      );

    expect(
      outcome.wicket?.type
    ).toBe("run-out");

    expect(
      outcome.wicket?.creditedToBowler
    ).toBe(false);
  });

  it("does not mutate match state", () => {
    const match = createDemoMatch();

    const before =
      structuredClone(match);

    generateDelivery(
      match,
      createSeededRandom(42)
    );

    expect(match).toEqual(before);
  });

  it("reproduces deterministic outcomes", () => {
    const match = createDemoMatch();

    const first = createSeededRandom(42);
    const second = createSeededRandom(42);

    for (let i = 0; i < 100; i++) {
      expect(
        generateDelivery(match, first)
      ).toEqual(
        generateDelivery(match, second)
      );
    }
  });

  it("rejects invalid random values", () => {
    expect(() =>
      generateDelivery(
        createDemoMatch(),
        () => 1
      )
    ).toThrow();
  });

  it("generates valid outcomes repeatedly", () => {
    const context = newContext();

    const random =
      createSeededRandom(123);

    for (let i = 0; i < 1000; i++) {
      const outcome =
        generateDeliveryFromContext(
          context,
          random
        );

      expect(() =>
        validateDeliveryOutcome(
          outcome,
          context
        )
      ).not.toThrow();
    }
  });
});
