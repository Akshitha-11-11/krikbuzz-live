
import {
  describe,
  expect,
  it,
} from "vitest";

import {
  swapBatters,
  isOverEndingDelivery,
  calculateStrikeRotation,
  calculateNextFreeHit,
} from "../src/server/services/cricket/strike-rotation";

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

function positions() {
  return {
    strikerId: "hyh-01",
    nonStrikerId: "hyh-02",
  };
}

function newInnings() {
  return getCurrentInnings(
    createDemoMatch()
  );
}

describe("Batter position swapping", () => {
  it("exchanges batter positions", () => {
    expect(
      swapBatters(positions())
    ).toEqual({
      strikerId: "hyh-02",
      nonStrikerId: "hyh-01",
    });
  });

  it("restores positions after two swaps", () => {
    expect(
      swapBatters(
        swapBatters(positions())
      )
    ).toEqual(positions());
  });

  it("does not mutate original positions", () => {
    const original = positions();

    swapBatters(original);

    expect(original).toEqual(positions());
  });
});

describe("Over-ending delivery detection", () => {
  it.each([6, 12, 18, 120])(
    "detects over completion at %s legal balls",
    (balls) => {
      expect(
        isOverEndingDelivery(
          createNormalDelivery(0),
          balls
        )
      ).toBe(true);
    }
  );

  it.each([0, 1, 5, 7, 119])(
    "does not end an over at %s legal balls",
    (balls) => {
      expect(
        isOverEndingDelivery(
          createNormalDelivery(0),
          balls
        )
      ).toBe(false);
    }
  );

  it("does not end an over on a wide", () => {
    expect(
      isOverEndingDelivery(
        createWideDelivery(),
        6
      )
    ).toBe(false);
  });

  it("does not end an over on a no-ball", () => {
    expect(
      isOverEndingDelivery(
        createNoBallDelivery(4),
        12
      )
    ).toBe(false);
  });

  it("ends an over on a legal bye", () => {
    expect(
      isOverEndingDelivery(
        createByeDelivery(1),
        6
      )
    ).toBe(true);
  });

  it("ends an over on a legal leg-bye", () => {
    expect(
      isOverEndingDelivery(
        createLegByeDelivery(1),
        6
      )
    ).toBe(true);
  });

  it("ends an over on a legal wicket", () => {
    expect(
      isOverEndingDelivery(
        createWicketDelivery(
          "hyh-01",
          "bowled"
        ),
        6
      )
    ).toBe(true);
  });
});

describe("Strike rotation during an over", () => {
  it.each([0, 1, 2, 3, 4, 6])(
    "rotates correctly for %s batter runs",
    (runs) => {
      const result = calculateStrikeRotation(
        positions(),
        createNormalDelivery(runs),
        3
      );

      const odd = runs % 2 === 1;

      expect(result.rotatedForRuns).toBe(odd);
      expect(result.rotatedForOver).toBe(false);
      expect(result.strikeChanged).toBe(odd);

      expect(result.strikerId).toBe(
        odd ? "hyh-02" : "hyh-01"
      );
    }
  );

  it("does not rotate for a penalty-only wide", () => {
    const result = calculateStrikeRotation(
      positions(),
      createWideDelivery(),
      3
    );

    expect(result.strikeChanged).toBe(false);
  });

  it.each([0, 1, 2, 3, 4, 6])(
    "rotates correctly for no-ball plus %s runs",
    (runs) => {
      const result = calculateStrikeRotation(
        positions(),
        createNoBallDelivery(runs),
        3
      );

      expect(result.strikeChanged).toBe(
        runs % 2 === 1
      );

      expect(result.rotatedForOver).toBe(false);
    }
  );

  it.each([1, 2, 3, 4])(
    "rotates correctly for %s byes",
    (runs) => {
      const result = calculateStrikeRotation(
        positions(),
        createByeDelivery(runs),
        3
      );

      expect(result.strikeChanged).toBe(
        runs % 2 === 1
      );
    }
  );

  it.each([1, 2, 3, 4])(
    "rotates correctly for %s leg-byes",
    (runs) => {
      const result = calculateStrikeRotation(
        positions(),
        createLegByeDelivery(runs),
        3
      );

      expect(result.strikeChanged).toBe(
        runs % 2 === 1
      );
    }
  );
});

describe("Strike rotation at over completion", () => {
  it.each([0, 1, 2, 3, 4, 6])(
    "rotates correctly for %s runs on the sixth ball",
    (runs) => {
      const result = calculateStrikeRotation(
        positions(),
        createNormalDelivery(runs),
        6
      );

      const odd = runs % 2 === 1;

      expect(result.rotatedForRuns).toBe(odd);
      expect(result.rotatedForOver).toBe(true);
      expect(result.strikeChanged).toBe(!odd);

      expect(result.strikerId).toBe(
        odd ? "hyh-01" : "hyh-02"
      );
    }
  );

  it("does not rotate again for a wide after an over", () => {
    const result = calculateStrikeRotation(
      positions(),
      createWideDelivery(),
      6
    );

    expect(result.rotatedForOver).toBe(false);
    expect(result.strikeChanged).toBe(false);
  });

  it("rotates only for physical runs on a no-ball", () => {
    const result = calculateStrikeRotation(
      positions(),
      createNoBallDelivery(1),
      6
    );

    expect(result.rotatedForRuns).toBe(true);
    expect(result.rotatedForOver).toBe(false);
    expect(result.strikeChanged).toBe(true);
  });

  it("cancels rotation for one bye on the sixth ball", () => {
    const result = calculateStrikeRotation(
      positions(),
      createByeDelivery(1),
      6
    );

    expect(result.rotatedForRuns).toBe(true);
    expect(result.rotatedForOver).toBe(true);
    expect(result.strikeChanged).toBe(false);
  });

  it("swaps for two leg-byes on the sixth ball", () => {
    const result = calculateStrikeRotation(
      positions(),
      createLegByeDelivery(2),
      6
    );

    expect(result.strikeChanged).toBe(true);
  });

  it("rotates replacement batter positions after a wicket", () => {
    const result = calculateStrikeRotation(
      {
        strikerId: "hyh-03",
        nonStrikerId: "hyh-02",
      },
      createWicketDelivery(
        "hyh-01",
        "caught"
      ),
      6
    );

    expect(result.strikerId).toBe("hyh-02");
    expect(result.nonStrikerId).toBe("hyh-03");
  });
});

describe("Strike rotation validation", () => {
  it("rejects identical batter IDs", () => {
    expect(() =>
      calculateStrikeRotation(
        {
          strikerId: "hyh-01",
          nonStrikerId: "hyh-01",
        },
        createNormalDelivery(1),
        1
      )
    ).toThrow("Invalid batter positions");
  });

  it("rejects an empty striker ID", () => {
    expect(() =>
      calculateStrikeRotation(
        {
          strikerId: "",
          nonStrikerId: "hyh-02",
        },
        createNormalDelivery(1),
        1
      )
    ).toThrow("Invalid batter positions");
  });

  it("rejects an empty non-striker ID", () => {
    expect(() =>
      calculateStrikeRotation(
        {
          strikerId: "hyh-01",
          nonStrikerId: "",
        },
        createNormalDelivery(1),
        1
      )
    ).toThrow("Invalid batter positions");
  });

  it("does not mutate input positions", () => {
    const original = positions();

    calculateStrikeRotation(
      original,
      createNormalDelivery(1),
      3
    );

    expect(original).toEqual(positions());
  });
});

describe("Free-hit state management", () => {
  it("activates a free hit after a no-ball", () => {
    expect(
      calculateNextFreeHit(
        newInnings(),
        createNoBallDelivery()
      )
    ).toBe(true);
  });

  it("does not activate a free hit after a wide", () => {
    expect(
      calculateNextFreeHit(
        newInnings(),
        createWideDelivery()
      )
    ).toBe(false);
  });

  it("preserves a free hit after a wide", () => {
    const innings = newInnings();
    innings.freeHit = true;

    expect(
      calculateNextFreeHit(
        innings,
        createWideDelivery()
      )
    ).toBe(true);
  });

  it("preserves a free hit after another no-ball", () => {
    const innings = newInnings();
    innings.freeHit = true;

    expect(
      calculateNextFreeHit(
        innings,
        createNoBallDelivery(4)
      )
    ).toBe(true);
  });

  it.each([0, 1, 2, 3, 4, 6])(
    "clears a free hit after a legal %s-run delivery",
    (runs) => {
      const innings = newInnings();
      innings.freeHit = true;

      expect(
        calculateNextFreeHit(
          innings,
          createNormalDelivery(runs)
        )
      ).toBe(false);
    }
  );

  it("clears a free hit after a legal bye", () => {
    const innings = newInnings();
    innings.freeHit = true;

    expect(
      calculateNextFreeHit(
        innings,
        createByeDelivery(2)
      )
    ).toBe(false);
  });

  it("clears a free hit after a legal leg-bye", () => {
    const innings = newInnings();
    innings.freeHit = true;

    expect(
      calculateNextFreeHit(
        innings,
        createLegByeDelivery(1)
      )
    ).toBe(false);
  });

  it("clears a free hit after a legal run-out", () => {
    const innings = newInnings();
    innings.freeHit = true;

    expect(
      calculateNextFreeHit(
        innings,
        createWicketDelivery(
          innings.strikerId,
          "run-out"
        )
      )
    ).toBe(false);
  });

  it("does not mutate the innings", () => {
    const innings = newInnings();

    calculateNextFreeHit(
      innings,
      createNoBallDelivery()
    );

    expect(innings.freeHit).toBe(false);
  });
});
