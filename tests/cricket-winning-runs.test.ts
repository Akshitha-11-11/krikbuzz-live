
import {
  describe,
  expect,
  it,
} from "vitest";

import {
  isBoundary,
  adjustWinningRuns,
} from "../src/server/services/cricket/winning-runs";

import {
  createDemoMatch,
  getCurrentInnings,
} from "../src/server/services/cricket/match";

import {
  createInnings,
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

import {
  calculateTeamScore,
} from "../src/server/services/cricket/team-scoring";

function chase(required = 2) {
  const match = createDemoMatch();

  const innings = createInnings(
    2,
    match.teams[1],
    match.teams[0],
    101
  );

  innings.runs = 101 - required;

  return innings;
}

describe("Boundary detection", () => {
  it.each([0, 1, 2, 3])(
    "does not treat %s runs as a boundary",
    (runs) => {
      expect(
        isBoundary(
          createNormalDelivery(runs)
        )
      ).toBe(false);
    }
  );

  it.each([4, 6])(
    "detects a %s-run boundary",
    (runs) => {
      expect(
        isBoundary(
          createNormalDelivery(runs)
        )
      ).toBe(true);
    }
  );

  it("detects a boundary from a no-ball", () => {
    expect(
      isBoundary(
        createNoBallDelivery(4)
      )
    ).toBe(true);
  });

  it("does not treat byes as batter boundaries", () => {
    expect(
      isBoundary(
        createByeDelivery(4)
      )
    ).toBe(false);
  });

  it("does not treat leg-byes as batter boundaries", () => {
    expect(
      isBoundary(
        createLegByeDelivery(4)
      )
    ).toBe(false);
  });
});

describe("Winning-run adjustments", () => {
  it("preserves deliveries in the first innings", () => {
    const innings = getCurrentInnings(
      createDemoMatch()
    );

    const outcome = createNormalDelivery(6);

    expect(
      adjustWinningRuns(innings, outcome)
    ).toEqual(outcome);
  });

  it("preserves runs below the target", () => {
    const outcome = createNormalDelivery(1);

    expect(
      adjustWinningRuns(chase(3), outcome)
    ).toEqual(outcome);
  });

  it("preserves runs equal to the requirement", () => {
    const outcome = createNormalDelivery(2);

    expect(
      adjustWinningRuns(chase(2), outcome)
    ).toEqual(outcome);
  });

  it.each([
    [2, 1, 1],
    [3, 1, 1],
    [3, 2, 2],
  ])(
    "adjusts %s completed runs when %s are required",
    (generated, required, expected) => {
      const adjusted = adjustWinningRuns(
        chase(required),
        createNormalDelivery(generated)
      );

      expect(adjusted.batterRuns).toBe(expected);
    }
  );

  it.each([4, 6])(
    "preserves the full %s-run boundary",
    (runs) => {
      const adjusted = adjustWinningRuns(
        chase(1),
        createNormalDelivery(runs)
      );

      expect(adjusted.batterRuns).toBe(runs);
    }
  );

  it("preserves a winning wide", () => {
    const adjusted = adjustWinningRuns(
      chase(1),
      createWideDelivery()
    );

    expect(adjusted.extraRuns).toBe(1);
    expect(adjusted.batterRuns).toBe(0);
  });

  it.each([0, 1, 2, 3, 4, 6])(
    "credits only the penalty when a no-ball wins the match with %s generated batter runs",
    (runs) => {
      const adjusted = adjustWinningRuns(
        chase(1),
        createNoBallDelivery(runs)
      );

      expect(adjusted.batterRuns).toBe(0);
      expect(adjusted.extraRuns).toBe(1);
    }
  );

  it("caps completed runs from a no-ball", () => {
    const adjusted = adjustWinningRuns(
      chase(2),
      createNoBallDelivery(3)
    );

    expect(adjusted.batterRuns).toBe(1);
    expect(adjusted.extraRuns).toBe(1);
  });

  it("preserves a no-ball boundary when the penalty alone does not win", () => {
    const adjusted = adjustWinningRuns(
      chase(2),
      createNoBallDelivery(4)
    );

    expect(adjusted.batterRuns).toBe(4);
    expect(adjusted.extraRuns).toBe(1);
  });

  it("caps winning byes", () => {
    const adjusted = adjustWinningRuns(
      chase(2),
      createByeDelivery(3)
    );

    expect(adjusted.extraRuns).toBe(2);
  });

  it("caps winning leg-byes", () => {
    const adjusted = adjustWinningRuns(
      chase(1),
      createLegByeDelivery(3)
    );

    expect(adjusted.extraRuns).toBe(1);
  });

  it("preserves dot balls", () => {
    const outcome = createNormalDelivery(0);

    expect(
      adjustWinningRuns(chase(1), outcome)
    ).toEqual(outcome);
  });

  it("preserves wickets", () => {
    const innings = chase(1);

    const outcome = createWicketDelivery(
      innings.strikerId,
      "bowled"
    );

    expect(
      adjustWinningRuns(innings, outcome)
    ).toEqual(outcome);
  });

  it("rejects a completed innings", () => {
    const innings = chase(2);
    innings.completed = true;

    expect(() =>
      adjustWinningRuns(
        innings,
        createNormalDelivery(1)
      )
    ).toThrow("Cannot score a completed innings");
  });

  it("rejects an already achieved target", () => {
    expect(() =>
      adjustWinningRuns(
        chase(0),
        createNormalDelivery(1)
      )
    ).toThrow("Target has already been achieved");
  });

  it("does not mutate the original outcome", () => {
    const outcome = createNormalDelivery(3);

    const adjusted = adjustWinningRuns(
      chase(1),
      outcome
    );

    expect(outcome.batterRuns).toBe(3);
    expect(adjusted.batterRuns).toBe(1);
    expect(adjusted).not.toBe(outcome);
  });

  it("does not mutate the original innings", () => {
    const innings = chase(2);

    const before = structuredClone(innings);

    adjustWinningRuns(
      innings,
      createNormalDelivery(3)
    );

    expect(innings).toEqual(before);
  });
});

describe("Winning-run scoring integration", () => {
  it("stops completed runs at the target", () => {
    const innings = chase(2);

    const outcome = adjustWinningRuns(
      innings,
      createNormalDelivery(3)
    );

    const score = calculateTeamScore(
      innings,
      outcome
    );

    expect(score.runs).toBe(101);
  });

  it("allows a winning boundary to exceed the target", () => {
    const innings = chase(1);

    const outcome = adjustWinningRuns(
      innings,
      createNormalDelivery(6)
    );

    const score = calculateTeamScore(
      innings,
      outcome
    );

    expect(score.runs).toBe(106);
  });

  it("wins from a no-ball without advancing legal balls", () => {
    const innings = chase(1);

    const outcome = adjustWinningRuns(
      innings,
      createNoBallDelivery(6)
    );

    const score = calculateTeamScore(
      innings,
      outcome
    );

    expect(score.runs).toBe(101);
    expect(score.legalBalls).toBe(0);
    expect(score.extras.noBalls).toBe(1);
  });
});
