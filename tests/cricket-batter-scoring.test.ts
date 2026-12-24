
import {
  describe,
  expect,
  it,
} from "vitest";

import {
  calculateBatterStats,
  updateBattingScorecard,
  createBatterScorecardEntry,
  getBattingScorecard,
} from "../src/server/services/cricket/batter-scoring";

import {
  createBatterStats,
} from "../src/server/services/cricket/innings";

import {
  createDemoMatch,
  getCurrentInnings,
} from "../src/server/services/cricket/match";

import {
  createNormalDelivery,
} from "../src/server/services/simulation/deliveries";

import {
  createWideDelivery,
  createNoBallDelivery,
  createByeDelivery,
  createLegByeDelivery,
} from "../src/server/services/simulation/extras";

import {
  createWicketDelivery,
} from "../src/server/services/simulation/wickets";

function newBatter() {
  return createBatterStats("hyh-01");
}

function newInnings() {
  return getCurrentInnings(
    createDemoMatch()
  );
}

describe("Batter statistics", () => {
  it.each([0, 1, 2, 3, 4, 6])(
    "records a normal delivery of %s runs",
    (runs) => {
      const updated = calculateBatterStats(
        newBatter(),
        createNormalDelivery(runs)
      );

      expect(updated.runs).toBe(runs);
      expect(updated.balls).toBe(1);

      expect(updated.fours).toBe(
        runs === 4 ? 1 : 0
      );

      expect(updated.sixes).toBe(
        runs === 6 ? 1 : 0
      );

      expect(updated.isOut).toBe(false);
    }
  );

  it("does not count a wide as a ball faced", () => {
    const updated = calculateBatterStats(
      newBatter(),
      createWideDelivery()
    );

    expect(updated.runs).toBe(0);
    expect(updated.balls).toBe(0);
  });

  it("counts a no-ball as a ball faced", () => {
    const updated = calculateBatterStats(
      newBatter(),
      createNoBallDelivery()
    );

    expect(updated.runs).toBe(0);
    expect(updated.balls).toBe(1);
  });

  it("records a four from a no-ball", () => {
    const updated = calculateBatterStats(
      newBatter(),
      createNoBallDelivery(4)
    );

    expect(updated.runs).toBe(4);
    expect(updated.balls).toBe(1);
    expect(updated.fours).toBe(1);
  });

  it("records a six from a no-ball", () => {
    const updated = calculateBatterStats(
      newBatter(),
      createNoBallDelivery(6)
    );

    expect(updated.runs).toBe(6);
    expect(updated.balls).toBe(1);
    expect(updated.sixes).toBe(1);
  });

  it("does not credit byes to the batter", () => {
    const updated = calculateBatterStats(
      newBatter(),
      createByeDelivery(4)
    );

    expect(updated.runs).toBe(0);
    expect(updated.balls).toBe(1);
    expect(updated.fours).toBe(0);
  });

  it("does not credit leg-byes to the batter", () => {
    const updated = calculateBatterStats(
      newBatter(),
      createLegByeDelivery(4)
    );

    expect(updated.runs).toBe(0);
    expect(updated.balls).toBe(1);
    expect(updated.fours).toBe(0);
  });

  it.each([
    "bowled",
    "caught",
    "lbw",
    "run-out",
    "stumped",
  ] as const)(
    "records a %s dismissal",
    (dismissal) => {
      const batter = newBatter();

      const updated = calculateBatterStats(
        batter,
        createWicketDelivery(
          batter.playerId,
          dismissal
        )
      );

      expect(updated.isOut).toBe(true);
      expect(updated.dismissal).toBe(dismissal);
      expect(updated.balls).toBe(1);
      expect(updated.runs).toBe(0);
    }
  );

  it("preserves existing statistics", () => {
    const batter = newBatter();

    batter.runs = 24;
    batter.balls = 18;
    batter.fours = 3;
    batter.sixes = 1;

    const updated = calculateBatterStats(
      batter,
      createNormalDelivery(4)
    );

    expect(updated.runs).toBe(28);
    expect(updated.balls).toBe(19);
    expect(updated.fours).toBe(4);
    expect(updated.sixes).toBe(1);
  });

  it("preserves statistics after dismissal", () => {
    const batter = newBatter();

    batter.runs = 50;
    batter.balls = 30;
    batter.fours = 5;
    batter.sixes = 3;

    const updated = calculateBatterStats(
      batter,
      createWicketDelivery(
        batter.playerId,
        "bowled"
      )
    );

    expect(updated.runs).toBe(50);
    expect(updated.balls).toBe(31);
    expect(updated.fours).toBe(5);
    expect(updated.sixes).toBe(3);
    expect(updated.isOut).toBe(true);
  });

  it("rejects scoring for a dismissed batter", () => {
    const batter = newBatter();

    batter.isOut = true;
    batter.dismissal = "caught";

    expect(() =>
      calculateBatterStats(
        batter,
        createNormalDelivery(4)
      )
    ).toThrow(
      "Cannot score for a dismissed batter"
    );
  });

  it("rejects a wicket belonging to another player", () => {
    expect(() =>
      calculateBatterStats(
        newBatter(),
        createWicketDelivery(
          "another-player",
          "caught"
        )
      )
    ).toThrow(
      "Wicket does not belong to the current batter"
    );
  });

  it("does not mutate original batter statistics", () => {
    const batter = newBatter();

    const before = structuredClone(batter);

    const updated = calculateBatterStats(
      batter,
      createNormalDelivery(6)
    );

    expect(batter).toEqual(before);
    expect(updated).not.toBe(batter);
  });

  it("accumulates consecutive deliveries", () => {
    let batter = newBatter();

    const outcomes = [
      createNormalDelivery(4),
      createNormalDelivery(1),
      createWideDelivery(),
      createNoBallDelivery(6),
      createByeDelivery(2),
      createLegByeDelivery(1),
      createNormalDelivery(0),
    ];

    for (const outcome of outcomes) {
      batter = calculateBatterStats(
        batter,
        outcome
      );
    }

    expect(batter.runs).toBe(11);
    expect(batter.balls).toBe(6);
    expect(batter.fours).toBe(1);
    expect(batter.sixes).toBe(1);
  });
});

describe("Batting scorecard updates", () => {
  it("updates the striker", () => {
    const innings = newInnings();

    const updated = updateBattingScorecard(
      innings,
      createNormalDelivery(4)
    );

    expect(
      updated[innings.strikerId].runs
    ).toBe(4);

    expect(
      updated[innings.strikerId].balls
    ).toBe(1);
  });

  it("preserves the non-striker statistics", () => {
    const innings = newInnings();

    const updated = updateBattingScorecard(
      innings,
      createNormalDelivery(6)
    );

    expect(
      updated[innings.nonStrikerId]
    ).toEqual(
      innings.battingStats[innings.nonStrikerId]
    );
  });

  it("preserves all eleven scorecard entries", () => {
    const innings = newInnings();

    const updated = updateBattingScorecard(
      innings,
      createNormalDelivery(1)
    );

    expect(
      Object.keys(updated)
    ).toHaveLength(11);
  });

  it("records the striker dismissal", () => {
    const innings = newInnings();

    const updated = updateBattingScorecard(
      innings,
      createWicketDelivery(
        innings.strikerId,
        "caught"
      )
    );

    expect(
      updated[innings.strikerId].isOut
    ).toBe(true);

    expect(
      updated[innings.strikerId].dismissal
    ).toBe("caught");
  });

  it("rejects missing striker statistics", () => {
    const innings = newInnings();

    delete innings.battingStats[
      innings.strikerId
    ];

    expect(() =>
      updateBattingScorecard(
        innings,
        createNormalDelivery(1)
      )
    ).toThrow(
      "Striker statistics not found"
    );
  });

  it("rejects completed innings", () => {
    const innings = newInnings();

    innings.completed = true;

    expect(() =>
      updateBattingScorecard(
        innings,
        createNormalDelivery(1)
      )
    ).toThrow(
      "Cannot score a completed innings"
    );
  });

  it("does not mutate the original scorecard", () => {
    const innings = newInnings();

    const before = structuredClone(innings);

    const updated = updateBattingScorecard(
      innings,
      createNormalDelivery(6)
    );

    expect(innings).toEqual(before);

    expect(updated).not.toBe(
      innings.battingStats
    );
  });
});

describe("Display-ready batting scorecard", () => {
  it("calculates zero strike rate before batting", () => {
    const entry = createBatterScorecardEntry(
      newBatter()
    );

    expect(entry.strikeRate).toBe(0);
  });

  it("calculates strike rate correctly", () => {
    const batter = newBatter();

    batter.runs = 50;
    batter.balls = 25;

    const entry = createBatterScorecardEntry(
      batter
    );

    expect(entry.strikeRate).toBe(200);
  });

  it("rounds strike rate to two decimal places", () => {
    const batter = newBatter();

    batter.runs = 28;
    batter.balls = 19;

    const entry = createBatterScorecardEntry(
      batter
    );

    expect(entry.strikeRate).toBe(147.37);
  });

  it("returns all eleven batters", () => {
    const scorecard = getBattingScorecard(
      newInnings()
    );

    expect(scorecard).toHaveLength(11);
  });

  it("includes strike rate for every batter", () => {
    const scorecard = getBattingScorecard(
      newInnings()
    );

    for (const entry of scorecard) {
      expect(entry.strikeRate).toBe(0);
    }
  });

  it("does not store derived strike rate in state", () => {
    const batter = newBatter();

    createBatterScorecardEntry(batter);

    expect(batter).not.toHaveProperty(
      "strikeRate"
    );
  });
});
