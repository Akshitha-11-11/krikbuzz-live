
import {
  describe,
  expect,
  it,
} from "vitest";

import {
  calculateBowlerStats,
  updateBowlingScorecard,
  createBowlerScorecardEntry,
  getBowlingScorecard,
} from "../src/server/services/cricket/bowler-scoring";

import {
  createBowlerStats,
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

function newBowler() {
  return createBowlerStats("mbt-08");
}

function newInnings() {
  return getCurrentInnings(
    createDemoMatch()
  );
}

describe("Bowler statistics", () => {
  it.each([0, 1, 2, 3, 4, 6])(
    "records a normal delivery of %s runs",
    (runs) => {
      const updated = calculateBowlerStats(
        newBowler(),
        createNormalDelivery(runs)
      );

      expect(updated.runsConceded).toBe(runs);
      expect(updated.legalBalls).toBe(1);
      expect(updated.wickets).toBe(0);
      expect(updated.wides).toBe(0);
      expect(updated.noBalls).toBe(0);
    }
  );

  it("records a wide", () => {
    const updated = calculateBowlerStats(
      newBowler(),
      createWideDelivery()
    );

    expect(updated.runsConceded).toBe(1);
    expect(updated.legalBalls).toBe(0);
    expect(updated.wides).toBe(1);
  });

  it.each([0, 1, 2, 3, 4, 6])(
    "records a no-ball with %s batter runs",
    (runs) => {
      const updated = calculateBowlerStats(
        newBowler(),
        createNoBallDelivery(runs)
      );

      expect(updated.runsConceded).toBe(runs + 1);
      expect(updated.legalBalls).toBe(0);
      expect(updated.noBalls).toBe(1);
    }
  );

  it.each([1, 2, 3, 4])(
    "does not concede %s byes",
    (runs) => {
      const updated = calculateBowlerStats(
        newBowler(),
        createByeDelivery(runs)
      );

      expect(updated.runsConceded).toBe(0);
      expect(updated.legalBalls).toBe(1);
    }
  );

  it.each([1, 2, 3, 4])(
    "does not concede %s leg-byes",
    (runs) => {
      const updated = calculateBowlerStats(
        newBowler(),
        createLegByeDelivery(runs)
      );

      expect(updated.runsConceded).toBe(0);
      expect(updated.legalBalls).toBe(1);
    }
  );

  it.each([
    "bowled",
    "caught",
    "lbw",
    "stumped",
  ] as const)(
    "credits a %s wicket to the bowler",
    (dismissal) => {
      const updated = calculateBowlerStats(
        newBowler(),
        createWicketDelivery(
          "hyh-01",
          dismissal
        )
      );

      expect(updated.wickets).toBe(1);
      expect(updated.legalBalls).toBe(1);
      expect(updated.runsConceded).toBe(0);
    }
  );

  it("does not credit a run-out to the bowler", () => {
    const updated = calculateBowlerStats(
      newBowler(),
      createWicketDelivery(
        "hyh-01",
        "run-out"
      )
    );

    expect(updated.wickets).toBe(0);
    expect(updated.legalBalls).toBe(1);
  });

  it("preserves existing statistics", () => {
    const bowler = newBowler();

    bowler.legalBalls = 12;
    bowler.runsConceded = 18;
    bowler.wickets = 2;
    bowler.wides = 1;
    bowler.noBalls = 1;

    const updated = calculateBowlerStats(
      bowler,
      createNormalDelivery(4)
    );

    expect(updated.legalBalls).toBe(13);
    expect(updated.runsConceded).toBe(22);
    expect(updated.wickets).toBe(2);
    expect(updated.wides).toBe(1);
    expect(updated.noBalls).toBe(1);
  });

  it("accumulates repeated wides", () => {
    let bowler = newBowler();

    bowler = calculateBowlerStats(
      bowler,
      createWideDelivery()
    );

    bowler = calculateBowlerStats(
      bowler,
      createWideDelivery()
    );

    expect(bowler.wides).toBe(2);
    expect(bowler.runsConceded).toBe(2);
    expect(bowler.legalBalls).toBe(0);
  });

  it("accumulates repeated no-balls", () => {
    let bowler = newBowler();

    bowler = calculateBowlerStats(
      bowler,
      createNoBallDelivery(4)
    );

    bowler = calculateBowlerStats(
      bowler,
      createNoBallDelivery(6)
    );

    expect(bowler.noBalls).toBe(2);
    expect(bowler.runsConceded).toBe(12);
    expect(bowler.legalBalls).toBe(0);
  });

  it("does not mutate original statistics", () => {
    const bowler = newBowler();

    const before = structuredClone(bowler);

    const updated = calculateBowlerStats(
      bowler,
      createNormalDelivery(6)
    );

    expect(bowler).toEqual(before);
    expect(updated).not.toBe(bowler);
  });

  it("accumulates a mixed sequence of deliveries", () => {
    let bowler = newBowler();

    const outcomes = [
      createNormalDelivery(4),
      createNormalDelivery(1),
      createWideDelivery(),
      createNoBallDelivery(6),
      createByeDelivery(2),
      createLegByeDelivery(1),
      createWicketDelivery(
        "hyh-01",
        "caught"
      ),
      createWicketDelivery(
        "hyh-02",
        "run-out"
      ),
    ];

    for (const outcome of outcomes) {
      bowler = calculateBowlerStats(
        bowler,
        outcome
      );
    }

    expect(bowler.runsConceded).toBe(13);
    expect(bowler.legalBalls).toBe(6);
    expect(bowler.wickets).toBe(1);
    expect(bowler.wides).toBe(1);
    expect(bowler.noBalls).toBe(1);
  });
});

describe("Bowling scorecard updates", () => {
  it("updates the current bowler", () => {
    const innings = newInnings();

    const updated = updateBowlingScorecard(
      innings,
      createNormalDelivery(4)
    );

    expect(
      updated[innings.bowlerId].runsConceded
    ).toBe(4);

    expect(
      updated[innings.bowlerId].legalBalls
    ).toBe(1);
  });

  it("preserves other bowlers' statistics", () => {
    const innings = newInnings();

    const updated = updateBowlingScorecard(
      innings,
      createNormalDelivery(6)
    );

    for (const id of Object.keys(updated)) {
      if (id !== innings.bowlerId) {
        expect(updated[id]).toEqual(
          innings.bowlingStats[id]
        );
      }
    }
  });

  it("preserves all six eligible bowlers", () => {
    const innings = newInnings();

    const updated = updateBowlingScorecard(
      innings,
      createNormalDelivery(1)
    );

    expect(
      Object.keys(updated)
    ).toHaveLength(6);
  });

  it("updates the current bowler's wickets", () => {
    const innings = newInnings();

    const updated = updateBowlingScorecard(
      innings,
      createWicketDelivery(
        innings.strikerId,
        "bowled"
      )
    );

    expect(
      updated[innings.bowlerId].wickets
    ).toBe(1);
  });

  it("rejects missing bowler statistics", () => {
    const innings = newInnings();

    delete innings.bowlingStats[
      innings.bowlerId
    ];

    expect(() =>
      updateBowlingScorecard(
        innings,
        createNormalDelivery(1)
      )
    ).toThrow(
      "Bowler statistics not found"
    );
  });

  it("rejects completed innings", () => {
    const innings = newInnings();

    innings.completed = true;

    expect(() =>
      updateBowlingScorecard(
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

    const updated = updateBowlingScorecard(
      innings,
      createNormalDelivery(6)
    );

    expect(innings).toEqual(before);

    expect(updated).not.toBe(
      innings.bowlingStats
    );
  });
});

describe("Display-ready bowling scorecard", () => {
  it("returns zero overs and economy initially", () => {
    const entry = createBowlerScorecardEntry(
      newBowler()
    );

    expect(entry.overs).toBe("0.0");
    expect(entry.economyRate).toBe(0);
  });

  it("formats completed overs correctly", () => {
    const bowler = newBowler();

    bowler.legalBalls = 18;

    const entry = createBowlerScorecardEntry(
      bowler
    );

    expect(entry.overs).toBe("3.0");
  });

  it("formats partial overs correctly", () => {
    const bowler = newBowler();

    bowler.legalBalls = 15;

    const entry = createBowlerScorecardEntry(
      bowler
    );

    expect(entry.overs).toBe("2.3");
  });

  it("calculates economy correctly", () => {
    const bowler = newBowler();

    bowler.legalBalls = 18;
    bowler.runsConceded = 21;

    const entry = createBowlerScorecardEntry(
      bowler
    );

    expect(entry.economyRate).toBe(7);
  });

  it("calculates economy using legal balls", () => {
    const bowler = newBowler();

    bowler.legalBalls = 15;
    bowler.runsConceded = 15;

    const entry = createBowlerScorecardEntry(
      bowler
    );

    expect(entry.economyRate).toBe(6);
  });

  it("rounds economy to two decimal places", () => {
    const bowler = newBowler();

    bowler.legalBalls = 7;
    bowler.runsConceded = 10;

    const entry = createBowlerScorecardEntry(
      bowler
    );

    expect(entry.economyRate).toBe(8.57);
  });

  it("handles extras before the first legal ball", () => {
    const bowler = newBowler();

    bowler.runsConceded = 2;
    bowler.wides = 2;

    const entry = createBowlerScorecardEntry(
      bowler
    );

    expect(entry.overs).toBe("0.0");
    expect(entry.economyRate).toBe(0);
  });

  it("returns all six eligible bowlers", () => {
    const scorecard = getBowlingScorecard(
      newInnings()
    );

    expect(scorecard).toHaveLength(6);
  });

  it("includes derived values for every bowler", () => {
    const scorecard = getBowlingScorecard(
      newInnings()
    );

    for (const entry of scorecard) {
      expect(entry.overs).toBe("0.0");
      expect(entry.economyRate).toBe(0);
    }
  });

  it("does not store derived values in state", () => {
    const bowler = newBowler();

    createBowlerScorecardEntry(bowler);

    expect(bowler).not.toHaveProperty(
      "overs"
    );

    expect(bowler).not.toHaveProperty(
      "economyRate"
    );
  });
});
