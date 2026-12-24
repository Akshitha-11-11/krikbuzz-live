
import {
  describe,
  expect,
  it,
} from "vitest";

import {
  calculateExtrasTotal,
  updateExtras,
  calculateTeamScore,
} from "../src/server/services/cricket/team-scoring";

import {
  createDemoMatch,
  getCurrentInnings,
} from "../src/server/services/cricket/match";

import {
  createEmptyExtras,
} from "../src/server/services/cricket/innings";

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

function newInnings() {
  return getCurrentInnings(
    createDemoMatch()
  );
}

describe("Extras calculation", () => {
  it("calculates empty extras", () => {
    expect(
      calculateExtrasTotal(
        createEmptyExtras()
      )
    ).toBe(0);
  });

  it("calculates combined extras", () => {
    expect(
      calculateExtrasTotal({
        wides: 3,
        noBalls: 2,
        byes: 4,
        legByes: 1,
        total: 10,
      })
    ).toBe(10);
  });

  it("calculates independently of stored total", () => {
    expect(
      calculateExtrasTotal({
        wides: 1,
        noBalls: 2,
        byes: 3,
        legByes: 4,
        total: 99,
      })
    ).toBe(10);
  });
});

describe("Extras updates", () => {
  it("records wides", () => {
    const extras = updateExtras(
      createEmptyExtras(),
      createWideDelivery()
    );

    expect(extras.wides).toBe(1);
    expect(extras.total).toBe(1);
  });

  it("records no-balls", () => {
    const extras = updateExtras(
      createEmptyExtras(),
      createNoBallDelivery()
    );

    expect(extras.noBalls).toBe(1);
    expect(extras.total).toBe(1);
  });

  it("excludes batter runs from no-ball extras", () => {
    const extras = updateExtras(
      createEmptyExtras(),
      createNoBallDelivery(6)
    );

    expect(extras.noBalls).toBe(1);
    expect(extras.total).toBe(1);
  });

  it("records byes", () => {
    const extras = updateExtras(
      createEmptyExtras(),
      createByeDelivery(3)
    );

    expect(extras.byes).toBe(3);
    expect(extras.total).toBe(3);
  });

  it("records leg-byes", () => {
    const extras = updateExtras(
      createEmptyExtras(),
      createLegByeDelivery(2)
    );

    expect(extras.legByes).toBe(2);
    expect(extras.total).toBe(2);
  });

  it("does not add extras for normal deliveries", () => {
    expect(
      updateExtras(
        createEmptyExtras(),
        createNormalDelivery(6)
      )
    ).toEqual(
      createEmptyExtras()
    );
  });

  it("does not add extras for wickets", () => {
    expect(
      updateExtras(
        createEmptyExtras(),
        createWicketDelivery(
          "hyh-01",
          "caught"
        )
      )
    ).toEqual(
      createEmptyExtras()
    );
  });

  it("accumulates repeated extras", () => {
    let extras = createEmptyExtras();

    extras = updateExtras(
      extras,
      createWideDelivery()
    );

    extras = updateExtras(
      extras,
      createWideDelivery()
    );

    expect(extras.wides).toBe(2);
    expect(extras.total).toBe(2);
  });

  it("accumulates different extras", () => {
    let extras = createEmptyExtras();

    extras = updateExtras(
      extras,
      createWideDelivery()
    );

    extras = updateExtras(
      extras,
      createNoBallDelivery(4)
    );

    extras = updateExtras(
      extras,
      createByeDelivery(3)
    );

    extras = updateExtras(
      extras,
      createLegByeDelivery(2)
    );

    expect(extras).toEqual({
      wides: 1,
      noBalls: 1,
      byes: 3,
      legByes: 2,
      total: 7,
    });
  });

  it("does not mutate original extras", () => {
    const original =
      createEmptyExtras();

    const before =
      structuredClone(original);

    const updated = updateExtras(
      original,
      createWideDelivery()
    );

    expect(original).toEqual(before);
    expect(updated).not.toBe(original);
  });
});

describe("Team score calculation", () => {
  it.each([0, 1, 2, 3, 4, 6])(
    "scores a normal delivery of %s runs",
    (runs) => {
      const update = calculateTeamScore(
        newInnings(),
        createNormalDelivery(runs)
      );

      expect(update.runs).toBe(runs);
      expect(update.legalBalls).toBe(1);
      expect(update.wickets).toBe(0);
      expect(update.extras.total).toBe(0);
    }
  );

  it("scores a wide without advancing legal balls", () => {
    const update = calculateTeamScore(
      newInnings(),
      createWideDelivery()
    );

    expect(update.runs).toBe(1);
    expect(update.legalBalls).toBe(0);
    expect(update.extras.wides).toBe(1);
  });

  it.each([0, 1, 2, 3, 4, 6])(
    "scores a no-ball with %s batter runs",
    (runs) => {
      const update = calculateTeamScore(
        newInnings(),
        createNoBallDelivery(runs)
      );

      expect(update.runs).toBe(runs + 1);
      expect(update.legalBalls).toBe(0);
      expect(update.extras.noBalls).toBe(1);
      expect(update.extras.total).toBe(1);
    }
  );

  it.each([1, 2, 3, 4])(
    "scores %s byes",
    (runs) => {
      const update = calculateTeamScore(
        newInnings(),
        createByeDelivery(runs)
      );

      expect(update.runs).toBe(runs);
      expect(update.legalBalls).toBe(1);
      expect(update.extras.byes).toBe(runs);
    }
  );

  it.each([1, 2, 3, 4])(
    "scores %s leg-byes",
    (runs) => {
      const update = calculateTeamScore(
        newInnings(),
        createLegByeDelivery(runs)
      );

      expect(update.runs).toBe(runs);
      expect(update.legalBalls).toBe(1);
      expect(update.extras.legByes).toBe(runs);
    }
  );

  it("records a wicket", () => {
    const innings = newInnings();

    const update = calculateTeamScore(
      innings,
      createWicketDelivery(
        innings.strikerId,
        "caught"
      )
    );

    expect(update.wickets).toBe(1);
    expect(update.runs).toBe(0);
    expect(update.legalBalls).toBe(1);
  });

  it("records run-outs as team wickets", () => {
    const innings = newInnings();

    const update = calculateTeamScore(
      innings,
      createWicketDelivery(
        innings.strikerId,
        "run-out"
      )
    );

    expect(update.wickets).toBe(1);
  });

  it("preserves existing team scores", () => {
    const innings = newInnings();

    innings.runs = 45;
    innings.wickets = 2;
    innings.legalBalls = 39;

    const update = calculateTeamScore(
      innings,
      createNormalDelivery(4)
    );

    expect(update.runs).toBe(49);
    expect(update.wickets).toBe(2);
    expect(update.legalBalls).toBe(40);
  });

  it("preserves existing extras", () => {
    const innings = newInnings();

    innings.runs = 20;
    innings.extras.wides = 3;
    innings.extras.total = 3;

    const update = calculateTeamScore(
      innings,
      createNoBallDelivery(4)
    );

    expect(update.runs).toBe(25);
    expect(update.extras.wides).toBe(3);
    expect(update.extras.noBalls).toBe(1);
    expect(update.extras.total).toBe(4);
  });

  it("does not mutate the original innings", () => {
    const innings = newInnings();

    const before =
      structuredClone(innings);

    calculateTeamScore(
      innings,
      createNoBallDelivery(6)
    );

    expect(innings).toEqual(before);
  });

  it("rejects completed innings", () => {
    const innings = newInnings();

    innings.completed = true;

    expect(() =>
      calculateTeamScore(
        innings,
        createNormalDelivery(4)
      )
    ).toThrow(
      "Cannot score a completed innings"
    );
  });

  it("accumulates consecutive deliveries", () => {
    const innings = newInnings();

    const outcomes = [
      createNormalDelivery(4),
      createWideDelivery(),
      createNoBallDelivery(6),
      createByeDelivery(2),
      createLegByeDelivery(1),
      createWicketDelivery(
        innings.strikerId,
        "bowled"
      ),
    ];

    for (const outcome of outcomes) {
      const update =
        calculateTeamScore(
          innings,
          outcome
        );

      Object.assign(
        innings,
        update
      );
    }

    expect(innings.runs).toBe(15);
    expect(innings.wickets).toBe(1);
    expect(innings.legalBalls).toBe(4);
    expect(innings.extras.total).toBe(5);
  });
});
