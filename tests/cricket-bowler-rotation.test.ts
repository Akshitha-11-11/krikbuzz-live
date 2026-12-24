
import {
  describe,
  expect,
  it,
} from "vitest";

import {
  MAX_OVERS_PER_BOWLER,
  MAX_BALLS_PER_BOWLER,
  getBowlerBallLimit,
  getRemainingBowlerBalls,
  canBowlNextOver,
  getAvailableBowlers,
  selectNextBowler,
  calculateBowlerRotation,
} from "../src/server/services/cricket/bowler-rotation";

import {
  T20_CONFIG,
} from "../src/server/services/cricket/constants";

import {
  createDemoMatch,
  getCurrentInnings,
} from "../src/server/services/cricket/match";

import {
  getEligibleBowlers,
} from "../src/server/services/cricket/team-utils";

import {
  createNormalDelivery,
} from "../src/server/services/simulation/deliveries";

import {
  createWideDelivery,
  createNoBallDelivery,
} from "../src/server/services/simulation/extras";

import {
  calculateTeamScore,
} from "../src/server/services/cricket/team-scoring";

import {
  updateBowlingScorecard,
} from "../src/server/services/cricket/bowler-scoring";

function fixture() {
  const match = createDemoMatch();

  const innings = getCurrentInnings(match);

  const team = match.teams[1];

  const eligible = getEligibleBowlers(team)
    .map(player => player.id);

  const alternative = eligible.find(
    id => id !== innings.bowlerId
  )!;

  return {
    innings,
    team,
    eligible,
    alternative,
    config: match.config,
    otherTeam: match.teams[0],
  };
}

describe("Bowling quota", () => {
  it("defines standard T20 limits", () => {
    expect(MAX_OVERS_PER_BOWLER).toBe(4);
    expect(MAX_BALLS_PER_BOWLER).toBe(24);
  });

  it("returns 24 legal deliveries for T20", () => {
    expect(getBowlerBallLimit()).toBe(24);
  });

  it.each([
    [1, 6],
    [5, 6],
    [6, 12],
    [10, 12],
    [15, 18],
    [16, 24],
  ])(
    "calculates quota for %s overs",
    (overs, expected) => {
      expect(
        getBowlerBallLimit({
          ...T20_CONFIG,
          oversPerInnings: overs,
        })
      ).toBe(expected);
    }
  );

  it.each([0, -1, 21, 2.5, NaN])(
    "rejects invalid innings length %s",
    (overs) => {
      expect(() =>
        getBowlerBallLimit({
          ...T20_CONFIG,
          oversPerInnings: overs,
        })
      ).toThrow("Invalid bowling configuration");
    }
  );

  it("rejects invalid balls per over", () => {
    expect(() =>
      getBowlerBallLimit({
        ...T20_CONFIG,
        ballsPerOver: 5,
      })
    ).toThrow("Invalid bowling configuration");
  });

  it.each([
    [0, 24],
    [6, 18],
    [12, 12],
    [18, 6],
    [24, 0],
  ])(
    "calculates remaining quota after %s balls",
    (balls, remaining) => {
      expect(
        getRemainingBowlerBalls(balls)
      ).toBe(remaining);
    }
  );

  it.each([-1, 25, 1.5, NaN, Infinity])(
    "rejects invalid bowler delivery count %s",
    (balls) => {
      expect(() =>
        getRemainingBowlerBalls(balls)
      ).toThrow("Invalid bowler delivery count");
    }
  );
});

describe("Bowler eligibility", () => {
  it("allows an unused eligible bowler", () => {
    const { innings, alternative } = fixture();

    expect(
      canBowlNextOver(innings, alternative)
    ).toBe(true);
  });

  it("rejects the current bowler", () => {
    const { innings } = fixture();

    expect(
      canBowlNextOver(
        innings,
        innings.bowlerId
      )
    ).toBe(false);
  });

  it("rejects a bowler with exhausted quota", () => {
    const { innings, alternative } = fixture();

    innings.bowlingStats[
      alternative
    ].legalBalls = 24;

    expect(
      canBowlNextOver(innings, alternative)
    ).toBe(false);
  });

  it("allows a bowler with one over remaining", () => {
    const { innings, alternative } = fixture();

    innings.bowlingStats[
      alternative
    ].legalBalls = 18;

    expect(
      canBowlNextOver(innings, alternative)
    ).toBe(true);
  });

  it("rejects a bowler with insufficient quota", () => {
    const { innings, alternative } = fixture();

    innings.bowlingStats[
      alternative
    ].legalBalls = 19;

    expect(
      canBowlNextOver(innings, alternative)
    ).toBe(false);
  });

  it("rejects unknown players", () => {
    const { innings } = fixture();

    expect(
      canBowlNextOver(
        innings,
        "unknown-player"
      )
    ).toBe(false);
  });

  it("rejects bowling after innings completion", () => {
    const { innings, alternative } = fixture();

    innings.completed = true;

    expect(
      canBowlNextOver(innings, alternative)
    ).toBe(false);
  });

  it("respects shortened innings quotas", () => {
    const { innings, alternative } = fixture();

    innings.bowlingStats[
      alternative
    ].legalBalls = 12;

    expect(
      canBowlNextOver(
        innings,
        alternative,
        {
          ...T20_CONFIG,
          oversPerInnings: 10,
        }
      )
    ).toBe(false);
  });
});

describe("Available bowler selection", () => {
  it("returns five alternatives initially", () => {
    const { innings, team } = fixture();

    expect(
      getAvailableBowlers(innings, team)
    ).toHaveLength(5);
  });

  it("excludes the current bowler", () => {
    const { innings, team } = fixture();

    expect(
      getAvailableBowlers(innings, team)
    ).not.toContain(innings.bowlerId);
  });

  it("excludes exhausted bowlers", () => {
    const {
      innings,
      team,
      alternative,
    } = fixture();

    innings.bowlingStats[
      alternative
    ].legalBalls = 24;

    expect(
      getAvailableBowlers(innings, team)
    ).not.toContain(alternative);
  });

  it("rejects an incorrect bowling team", () => {
    const { innings, otherTeam } = fixture();

    expect(() =>
      getAvailableBowlers(
        innings,
        otherTeam
      )
    ).toThrow("Incorrect bowling team");
  });

  it("selects the least-used bowler", () => {
    const {
      innings,
      team,
      eligible,
      alternative,
    } = fixture();

    for (const id of eligible) {
      innings.bowlingStats[id].legalBalls = 12;
    }

    innings.bowlingStats[
      alternative
    ].legalBalls = 6;

    expect(
      selectNextBowler(innings, team)
    ).toBe(alternative);
  });

  it("resolves ties using team order", () => {
    const {
      innings,
      team,
      alternative,
    } = fixture();

    expect(
      selectNextBowler(innings, team)
    ).toBe(alternative);
  });

  it("throws when no eligible bowler remains", () => {
    const { innings, team, eligible } = fixture();

    for (const id of eligible) {
      innings.bowlingStats[id].legalBalls = 24;
    }

    expect(() =>
      selectNextBowler(innings, team)
    ).toThrow("No eligible bowler available");
  });

  it("does not mutate innings or team", () => {
    const { innings, team } = fixture();

    const beforeInnings = structuredClone(innings);
    const beforeTeam = structuredClone(team);

    selectNextBowler(innings, team);

    expect(innings).toEqual(beforeInnings);
    expect(team).toEqual(beforeTeam);
  });
});

describe("Bowler rotation", () => {
  it.each([1, 2, 3, 4, 5])(
    "retains the bowler after legal ball %s",
    (balls) => {
      const { innings, team } = fixture();

      innings.legalBalls = balls;

      const result = calculateBowlerRotation(
        innings,
        team,
        createNormalDelivery(0)
      );

      expect(result.bowlerId).toBe(
        innings.bowlerId
      );

      expect(result.overCompleted).toBe(false);
      expect(result.bowlerChanged).toBe(false);
    }
  );

  it("changes the bowler after the sixth legal ball", () => {
    const { innings, team } = fixture();

    innings.legalBalls = 6;

    innings.bowlingStats[
      innings.bowlerId
    ].legalBalls = 6;

    const result = calculateBowlerRotation(
      innings,
      team,
      createNormalDelivery(0)
    );

    expect(result.overCompleted).toBe(true);
    expect(result.bowlerChanged).toBe(true);

    expect(result.bowlerId).not.toBe(
      innings.bowlerId
    );

    expect(result.previousBowlerId).toBe(
      innings.bowlerId
    );
  });

  it("does not rotate on a wide at an over boundary", () => {
    const { innings, team } = fixture();

    innings.legalBalls = 6;

    const result = calculateBowlerRotation(
      innings,
      team,
      createWideDelivery()
    );

    expect(result.overCompleted).toBe(false);
    expect(result.bowlerChanged).toBe(false);
  });

  it("does not rotate on a no-ball", () => {
    const { innings, team } = fixture();

    innings.legalBalls = 12;

    const result = calculateBowlerRotation(
      innings,
      team,
      createNoBallDelivery(4)
    );

    expect(result.overCompleted).toBe(false);
    expect(result.bowlerChanged).toBe(false);
  });

  it("does not rotate after the twentieth over", () => {
    const { innings, team } = fixture();

    innings.legalBalls = 120;

    const result = calculateBowlerRotation(
      innings,
      team,
      createNormalDelivery(0)
    );

    expect(result.overCompleted).toBe(true);
    expect(result.bowlerChanged).toBe(false);
  });

  it("does not rotate after innings completion", () => {
    const { innings, team } = fixture();

    innings.legalBalls = 12;
    innings.completed = true;

    const result = calculateBowlerRotation(
      innings,
      team,
      createNormalDelivery(0)
    );

    expect(result.bowlerChanged).toBe(false);
  });

  it("does not rotate after the tenth wicket", () => {
    const { innings, team } = fixture();

    innings.legalBalls = 18;
    innings.wickets = 10;

    const result = calculateBowlerRotation(
      innings,
      team,
      createNormalDelivery(0)
    );

    expect(result.bowlerChanged).toBe(false);
  });

  it("does not rotate after reaching the target", () => {
    const { innings, team } = fixture();

    innings.legalBalls = 60;
    innings.target = 100;
    innings.runs = 100;

    const result = calculateBowlerRotation(
      innings,
      team,
      createNormalDelivery(1)
    );

    expect(result.bowlerChanged).toBe(false);
  });

  it("respects shortened innings limits", () => {
    const { innings, team } = fixture();

    innings.legalBalls = 30;

    const result = calculateBowlerRotation(
      innings,
      team,
      createNormalDelivery(0),
      {
        ...T20_CONFIG,
        oversPerInnings: 5,
      }
    );

    expect(result.bowlerChanged).toBe(false);
  });

  it("rejects the incorrect bowling team", () => {
    const { innings, otherTeam } = fixture();

    expect(() =>
      calculateBowlerRotation(
        innings,
        otherTeam,
        createNormalDelivery(0)
      )
    ).toThrow("Incorrect bowling team");
  });

  it("does not mutate the innings", () => {
    const { innings, team } = fixture();

    innings.legalBalls = 6;

    const before = structuredClone(innings);

    calculateBowlerRotation(
      innings,
      team,
      createNormalDelivery(0)
    );

    expect(innings).toEqual(before);
  });
});

describe("Bowling rotation integration", () => {
  it("completes 20 overs without violating bowling quotas", () => {
    const {
      innings,
      team,
      config,
    } = fixture();

    const overHistory: string[] = [];

    for (let over = 0; over < 20; over++) {
      overHistory.push(innings.bowlerId);

      for (let ball = 0; ball < 6; ball++) {
        const outcome = createNormalDelivery(0);

        const score = calculateTeamScore(
          innings,
          outcome
        );

        const bowlingStats =
          updateBowlingScorecard(
            innings,
            outcome
          );

        Object.assign(innings, score);

        innings.bowlingStats = bowlingStats;

        const rotation = calculateBowlerRotation(
          innings,
          team,
          outcome,
          config
        );

        innings.bowlerId = rotation.bowlerId;
      }
    }

    expect(innings.legalBalls).toBe(120);
    expect(overHistory).toHaveLength(20);

    for (let i = 1; i < overHistory.length; i++) {
      expect(overHistory[i]).not.toBe(
        overHistory[i - 1]
      );
    }

    const bowlers = Object.values(
      innings.bowlingStats
    );

    for (const bowler of bowlers) {
      expect(
        bowler.legalBalls
      ).toBeLessThanOrEqual(24);
    }

    const totalBalls = bowlers.reduce(
      (sum, bowler) =>
        sum + bowler.legalBalls,
      0
    );

    expect(totalBalls).toBe(120);
  });

  it("does not consume bowling quota for illegal deliveries", () => {
    const { innings, team } = fixture();

    const originalBowler = innings.bowlerId;

    const outcomes = [
      createNormalDelivery(0),
      createWideDelivery(),
      createNoBallDelivery(4),
      createNormalDelivery(1),
      createNormalDelivery(0),
      createNormalDelivery(2),
      createNormalDelivery(0),
      createNormalDelivery(4),
    ];

    for (const outcome of outcomes) {
      const score = calculateTeamScore(
        innings,
        outcome
      );

      const bowlingStats =
        updateBowlingScorecard(
          innings,
          outcome
        );

      Object.assign(innings, score);

      innings.bowlingStats = bowlingStats;

      const rotation = calculateBowlerRotation(
        innings,
        team,
        outcome
      );

      innings.bowlerId = rotation.bowlerId;
    }

    expect(innings.legalBalls).toBe(6);

    expect(
      innings.bowlingStats[
        originalBowler
      ].legalBalls
    ).toBe(6);

    expect(
      innings.bowlingStats[
        originalBowler
      ].wides
    ).toBe(1);

    expect(
      innings.bowlingStats[
        originalBowler
      ].noBalls
    ).toBe(1);

    expect(innings.bowlerId).not.toBe(
      originalBowler
    );
  });
});
