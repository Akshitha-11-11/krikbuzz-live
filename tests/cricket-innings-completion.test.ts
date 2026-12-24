
import {
  describe,
  expect,
  it,
} from "vitest";

import {
  hasExhaustedOvers,
  hasAchievedTarget,
  detectInningsCompletion,
  applyInningsCompletion,
} from "../src/server/services/cricket/innings-completion";

import {
  T20_CONFIG,
} from "../src/server/services/cricket/constants";

import {
  createDemoMatch,
  getCurrentInnings,
} from "../src/server/services/cricket/match";

import {
  createInnings,
} from "../src/server/services/cricket/innings";

import {
  calculateTeamScore,
} from "../src/server/services/cricket/team-scoring";

import {
  adjustWinningRuns,
} from "../src/server/services/cricket/winning-runs";

import {
  createNormalDelivery,
} from "../src/server/services/simulation/deliveries";

import {
  createWideDelivery,
  createNoBallDelivery,
} from "../src/server/services/simulation/extras";

import {
  createWicketDelivery,
} from "../src/server/services/simulation/wickets";

function firstInnings() {
  return getCurrentInnings(
    createDemoMatch()
  );
}

function chase(target = 161) {
  const match = createDemoMatch();

  return createInnings(
    2,
    match.teams[1],
    match.teams[0],
    target
  );
}

describe("Overs completion", () => {
  it.each([0, 1, 6, 60, 119])(
    "continues at %s legal deliveries",
    (balls) => {
      expect(
        hasExhaustedOvers(balls)
      ).toBe(false);
    }
  );

  it("completes at 120 legal deliveries", () => {
    expect(
      hasExhaustedOvers(120)
    ).toBe(true);
  });

  it.each([-1, 121, 1.5, NaN, Infinity])(
    "rejects invalid legal delivery count %s",
    (balls) => {
      expect(() =>
        hasExhaustedOvers(balls)
      ).toThrow(
        "Invalid legal delivery count"
      );
    }
  );

  it("supports shortened innings", () => {
    const config = {
      ...T20_CONFIG,
      oversPerInnings: 5,
    };

    expect(
      hasExhaustedOvers(29, config)
    ).toBe(false);

    expect(
      hasExhaustedOvers(30, config)
    ).toBe(true);
  });

  it.each([0, -1, 21, 2.5, NaN])(
    "rejects invalid innings length %s",
    (overs) => {
      expect(() =>
        hasExhaustedOvers(0, {
          ...T20_CONFIG,
          oversPerInnings: overs,
        })
      ).toThrow(
        "Invalid innings configuration"
      );
    }
  );

  it("rejects invalid balls per over", () => {
    expect(() =>
      hasExhaustedOvers(0, {
        ...T20_CONFIG,
        ballsPerOver: 5,
      })
    ).toThrow(
      "Invalid innings configuration"
    );
  });
});

describe("Target achievement", () => {
  it("does not apply a target to the first innings", () => {
    const innings = firstInnings();

    innings.runs = 250;

    expect(
      hasAchievedTarget(innings)
    ).toBe(false);
  });

  it.each([0, 100, 159, 160])(
    "continues a chase at %s runs",
    (runs) => {
      const innings = chase();

      innings.runs = runs;

      expect(
        hasAchievedTarget(innings)
      ).toBe(false);
    }
  );

  it.each([161, 162, 166])(
    "achieves the target at %s runs",
    (runs) => {
      const innings = chase();

      innings.runs = runs;

      expect(
        hasAchievedTarget(innings)
      ).toBe(true);
    }
  );

  it("rejects a target in the first innings", () => {
    const innings = firstInnings();

    innings.target = 100;

    expect(() =>
      hasAchievedTarget(innings)
    ).toThrow(
      "First innings cannot have a target"
    );
  });

  it.each([null, 0, -1, 1.5, NaN])(
    "rejects invalid chase target %s",
    (target) => {
      const innings = chase();

      innings.target = target;

      expect(() =>
        hasAchievedTarget(innings)
      ).toThrow("Invalid chase target");
    }
  );

  it.each([-1, 1.5, NaN, Infinity])(
    "rejects invalid innings score %s",
    (runs) => {
      const innings = chase();

      innings.runs = runs;

      expect(() =>
        hasAchievedTarget(innings)
      ).toThrow("Invalid innings score");
    }
  );
});

describe("Innings completion detection", () => {
  it("continues a new innings", () => {
    expect(
      detectInningsCompletion(
        firstInnings()
      )
    ).toEqual({
      completed: false,
      reason: null,
      targetAchieved: false,
      allOut: false,
      oversCompleted: false,
    });
  });

  it("continues with nine wickets lost", () => {
    const innings = firstInnings();

    innings.wickets = 9;

    expect(
      detectInningsCompletion(innings).completed
    ).toBe(false);
  });

  it("completes the first innings when all out", () => {
    const innings = firstInnings();

    innings.wickets = 10;

    const result =
      detectInningsCompletion(innings);

    expect(result.completed).toBe(true);
    expect(result.reason).toBe("all-out");
    expect(result.allOut).toBe(true);
  });

  it("completes the first innings after 20 overs", () => {
    const innings = firstInnings();

    innings.legalBalls = 120;

    const result =
      detectInningsCompletion(innings);

    expect(result.completed).toBe(true);

    expect(result.reason).toBe(
      "overs-completed"
    );
  });

  it("completes a successful chase", () => {
    const innings = chase();

    innings.runs = 161;

    const result =
      detectInningsCompletion(innings);

    expect(result.completed).toBe(true);

    expect(result.reason).toBe(
      "target-achieved"
    );
  });

  it("completes an unsuccessful all-out chase", () => {
    const innings = chase();

    innings.runs = 140;
    innings.wickets = 10;

    expect(
      detectInningsCompletion(innings).reason
    ).toBe("all-out");
  });

  it("completes an unsuccessful chase after 20 overs", () => {
    const innings = chase();

    innings.runs = 150;
    innings.legalBalls = 120;

    expect(
      detectInningsCompletion(innings).reason
    ).toBe("overs-completed");
  });

  it("continues when scores are level but deliveries remain", () => {
    const innings = chase();

    innings.runs = 160;
    innings.legalBalls = 119;

    expect(
      detectInningsCompletion(innings).completed
    ).toBe(false);
  });

  it("completes a level-score chase on the final ball", () => {
    const innings = chase();

    innings.runs = 160;
    innings.legalBalls = 120;

    const result =
      detectInningsCompletion(innings);

    expect(result.completed).toBe(true);
    expect(result.targetAchieved).toBe(false);
    expect(result.reason).toBe("overs-completed");
  });

  it("prioritizes target achievement on the final ball", () => {
    const innings = chase();

    innings.runs = 161;
    innings.legalBalls = 120;

    const result =
      detectInningsCompletion(innings);

    expect(result.reason).toBe("target-achieved");
    expect(result.targetAchieved).toBe(true);
    expect(result.oversCompleted).toBe(true);
  });

  it("prioritizes all out when the tenth wicket falls on the final ball", () => {
    const innings = firstInnings();

    innings.wickets = 10;
    innings.legalBalls = 120;

    const result =
      detectInningsCompletion(innings);

    expect(result.reason).toBe("all-out");
    expect(result.allOut).toBe(true);
    expect(result.oversCompleted).toBe(true);
  });

  it("supports shortened innings completion", () => {
    const innings = firstInnings();

    innings.legalBalls = 30;

    expect(
      detectInningsCompletion(innings, {
        ...T20_CONFIG,
        oversPerInnings: 5,
      }).completed
    ).toBe(true);
  });

  it("rejects an impossible wicket count", () => {
    const innings = firstInnings();

    innings.wickets = 11;

    expect(() =>
      detectInningsCompletion(innings)
    ).toThrow("Invalid wicket count");
  });

  it("rejects excessive legal deliveries", () => {
    const innings = firstInnings();

    innings.legalBalls = 121;

    expect(() =>
      detectInningsCompletion(innings)
    ).toThrow("Invalid legal delivery count");
  });

  it("recognizes an already completed valid innings", () => {
    const innings = firstInnings();

    innings.completed = true;
    innings.legalBalls = 120;

    expect(
      detectInningsCompletion(innings).completed
    ).toBe(true);
  });

  it("rejects an inconsistent completed innings", () => {
    const innings = firstInnings();

    innings.completed = true;

    expect(() =>
      detectInningsCompletion(innings)
    ).toThrow(
      "Completed innings has no completion condition"
    );
  });
});

describe("Applying innings completion", () => {
  it("marks a finished innings as completed", () => {
    const innings = firstInnings();

    innings.legalBalls = 120;

    expect(
      applyInningsCompletion(innings).completed
    ).toBe(true);
  });

  it("keeps an ongoing innings active", () => {
    expect(
      applyInningsCompletion(
        firstInnings()
      ).completed
    ).toBe(false);
  });

  it("clears a pending free hit after completion", () => {
    const innings = chase();

    innings.runs = 161;
    innings.freeHit = true;

    const updated =
      applyInningsCompletion(innings);

    expect(updated.completed).toBe(true);
    expect(updated.freeHit).toBe(false);
  });

  it("preserves a pending free hit during an ongoing innings", () => {
    const innings = firstInnings();

    innings.freeHit = true;

    const updated =
      applyInningsCompletion(innings);

    expect(updated.completed).toBe(false);
    expect(updated.freeHit).toBe(true);
  });

  it("preserves all other innings statistics", () => {
    const innings = firstInnings();

    innings.runs = 180;
    innings.wickets = 5;
    innings.legalBalls = 120;

    const updated =
      applyInningsCompletion(innings);

    expect(updated).toEqual({
      ...innings,
      completed: true,
      freeHit: false,
    });
  });

  it("does not mutate the original innings", () => {
    const innings = firstInnings();

    innings.legalBalls = 120;

    const before = structuredClone(innings);

    const updated =
      applyInningsCompletion(innings);

    expect(innings).toEqual(before);
    expect(updated).not.toBe(innings);
  });
});

describe("Delivery completion integration", () => {
  it("completes an innings on the final legal delivery", () => {
    const innings = firstInnings();

    innings.legalBalls = 119;

    const score = calculateTeamScore(
      innings,
      createNormalDelivery(0)
    );

    const updated = applyInningsCompletion({
      ...innings,
      ...score,
    });

    expect(updated.legalBalls).toBe(120);
    expect(updated.completed).toBe(true);
  });

  it("does not complete the overs on a wide", () => {
    const innings = firstInnings();

    innings.legalBalls = 119;

    const score = calculateTeamScore(
      innings,
      createWideDelivery()
    );

    const updated = applyInningsCompletion({
      ...innings,
      ...score,
    });

    expect(updated.legalBalls).toBe(119);
    expect(updated.completed).toBe(false);
  });

  it("completes an innings on the tenth wicket", () => {
    const innings = firstInnings();

    innings.wickets = 9;

    const score = calculateTeamScore(
      innings,
      createWicketDelivery(
        innings.strikerId,
        "bowled"
      )
    );

    const updated = applyInningsCompletion({
      ...innings,
      ...score,
    });

    expect(updated.wickets).toBe(10);
    expect(updated.completed).toBe(true);
  });

  it("completes a chase with a winning wide", () => {
    const innings = chase();

    innings.runs = 160;
    innings.legalBalls = 100;

    const score = calculateTeamScore(
      innings,
      createWideDelivery()
    );

    const updated = applyInningsCompletion({
      ...innings,
      ...score,
    });

    expect(updated.runs).toBe(161);
    expect(updated.legalBalls).toBe(100);
    expect(updated.completed).toBe(true);
  });

  it("completes a chase with a winning no-ball", () => {
    const innings = chase();

    innings.runs = 160;
    innings.legalBalls = 119;

    const outcome = adjustWinningRuns(
      innings,
      createNoBallDelivery(6)
    );

    const score = calculateTeamScore(
      innings,
      outcome
    );

    const updated = applyInningsCompletion({
      ...innings,
      ...score,
      freeHit: true,
    });

    expect(updated.runs).toBe(161);
    expect(updated.legalBalls).toBe(119);
    expect(updated.completed).toBe(true);
    expect(updated.freeHit).toBe(false);
  });

  it("completes a chase with a boundary on the final ball", () => {
    const innings = chase();

    innings.runs = 157;
    innings.legalBalls = 119;

    const score = calculateTeamScore(
      innings,
      createNormalDelivery(4)
    );

    const result = detectInningsCompletion({
      ...innings,
      ...score,
    });

    expect(result.completed).toBe(true);
    expect(result.reason).toBe("target-achieved");
    expect(result.oversCompleted).toBe(true);
  });
});
