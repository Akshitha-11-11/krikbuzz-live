
import {
  describe,
  expect,
  it,
} from "vitest";

import {
  isAllOut,
  getNextBatterId,
  calculateWicketReplacement,
} from "../src/server/services/cricket/wicket-handling";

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
} from "../src/server/services/simulation/extras";

import {
  createWicketDelivery,
} from "../src/server/services/simulation/wickets";

import {
  calculateTeamScore,
} from "../src/server/services/cricket/team-scoring";

import {
  updateBattingScorecard,
} from "../src/server/services/cricket/batter-scoring";

import {
  calculateStrikeRotation,
} from "../src/server/services/cricket/strike-rotation";

function fixture() {
  const match = createDemoMatch();

  return {
    innings: getCurrentInnings(match),
    team: match.teams[0],
    otherTeam: match.teams[1],
  };
}

describe("All-out detection", () => {
  it.each([0, 1, 5, 9])(
    "is not all out at %s wickets",
    (wickets) => {
      expect(isAllOut(wickets)).toBe(false);
    }
  );

  it("detects ten wickets", () => {
    expect(isAllOut(10)).toBe(true);
  });

  it.each([-1, 1.5, NaN, Infinity, 11])(
    "rejects invalid wicket count %s",
    (wickets) => {
      expect(() =>
        isAllOut(wickets)
      ).toThrow("Invalid wicket count");
    }
  );

  it.each([0, -1, 11, 2.5])(
    "rejects invalid maximum wickets %s",
    (maximum) => {
      expect(() =>
        isAllOut(0, maximum)
      ).toThrow("Invalid wicket count");
    }
  );

  it("supports a custom wicket limit", () => {
    expect(isAllOut(3, 3)).toBe(true);
    expect(isAllOut(2, 3)).toBe(false);
  });
});

describe("Next batter selection", () => {
  it("selects the third batter initially", () => {
    const { innings, team } = fixture();

    expect(
      getNextBatterId(innings, team)
    ).toBe(team.players[2].id);
  });

  it("selects the final batter", () => {
    const { innings, team } = fixture();

    innings.nextBatterIndex = 10;

    expect(
      getNextBatterId(innings, team)
    ).toBe(team.players[10].id);
  });

  it.each([-1, 0, 1, 2.5, 11, NaN])(
    "rejects invalid batter index %s",
    (index) => {
      const { innings, team } = fixture();

      innings.nextBatterIndex = index;

      expect(() =>
        getNextBatterId(innings, team)
      ).toThrow("No replacement batter available");
    }
  );

  it("rejects the incorrect batting team", () => {
    const { innings, otherTeam } = fixture();

    expect(() =>
      getNextBatterId(innings, otherTeam)
    ).toThrow("Incorrect batting team");
  });

  it("rejects a batter already on strike", () => {
    const { innings, team } = fixture();

    innings.strikerId = team.players[2].id;

    expect(() =>
      getNextBatterId(innings, team)
    ).toThrow("Replacement batter is already batting");
  });

  it("rejects a batter already at the non-striker end", () => {
    const { innings, team } = fixture();

    innings.nonStrikerId = team.players[2].id;

    expect(() =>
      getNextBatterId(innings, team)
    ).toThrow("Replacement batter is already batting");
  });

  it("rejects a dismissed replacement batter", () => {
    const { innings, team } = fixture();

    innings.battingStats[
      team.players[2].id
    ].isOut = true;

    expect(() =>
      getNextBatterId(innings, team)
    ).toThrow("Replacement batter is already dismissed");
  });

  it("rejects missing replacement statistics", () => {
    const { innings, team } = fixture();

    delete innings.battingStats[
      team.players[2].id
    ];

    expect(() =>
      getNextBatterId(innings, team)
    ).toThrow("Replacement batter statistics not found");
  });
});

describe("Wicket replacement", () => {
  it("preserves positions for a normal delivery", () => {
    const { innings, team } = fixture();

    const result = calculateWicketReplacement(
      innings,
      team,
      createNormalDelivery(4)
    );

    expect(result).toEqual({
      strikerId: innings.strikerId,
      nonStrikerId: innings.nonStrikerId,
      nextBatterIndex: 2,
      dismissedPlayerId: null,
      incomingBatterId: null,
      allOut: false,
    });
  });

  it("does not replace a batter after a wide", () => {
    const { innings, team } = fixture();

    const result = calculateWicketReplacement(
      innings,
      team,
      createWideDelivery()
    );

    expect(result.incomingBatterId).toBeNull();
    expect(result.nextBatterIndex).toBe(2);
  });

  it("does not replace a batter after a no-ball", () => {
    const { innings, team } = fixture();

    const result = calculateWicketReplacement(
      innings,
      team,
      createNoBallDelivery(4)
    );

    expect(result.incomingBatterId).toBeNull();
    expect(result.nextBatterIndex).toBe(2);
  });

  it.each([
    "bowled",
    "caught",
    "lbw",
    "run-out",
    "stumped",
  ] as const)(
    "replaces the striker after a %s dismissal",
    (dismissal) => {
      const { innings, team } = fixture();

      const result = calculateWicketReplacement(
        innings,
        team,
        createWicketDelivery(
          innings.strikerId,
          dismissal
        )
      );

      expect(result.dismissedPlayerId).toBe(
        innings.strikerId
      );

      expect(result.incomingBatterId).toBe(
        team.players[2].id
      );

      expect(result.strikerId).toBe(
        team.players[2].id
      );

      expect(result.nonStrikerId).toBe(
        innings.nonStrikerId
      );

      expect(result.nextBatterIndex).toBe(3);
      expect(result.allOut).toBe(false);
    }
  );

  it("introduces the eleventh batter after the ninth wicket", () => {
    const { innings, team } = fixture();

    innings.wickets = 8;
    innings.nextBatterIndex = 10;

    const result = calculateWicketReplacement(
      innings,
      team,
      createWicketDelivery(
        innings.strikerId,
        "caught"
      )
    );

    expect(result.incomingBatterId).toBe(
      team.players[10].id
    );

    expect(result.nextBatterIndex).toBe(11);
    expect(result.allOut).toBe(false);
  });

  it("does not introduce another batter after the tenth wicket", () => {
    const { innings, team } = fixture();

    innings.wickets = 9;
    innings.nextBatterIndex = 11;

    const result = calculateWicketReplacement(
      innings,
      team,
      createWicketDelivery(
        innings.strikerId,
        "bowled"
      )
    );

    expect(result.allOut).toBe(true);
    expect(result.incomingBatterId).toBeNull();
    expect(result.nextBatterIndex).toBe(11);

    expect(result.dismissedPlayerId).toBe(
      innings.strikerId
    );
  });

  it("supports a custom maximum wicket count", () => {
    const { innings, team } = fixture();

    const result = calculateWicketReplacement(
      innings,
      team,
      createWicketDelivery(
        innings.strikerId,
        "caught"
      ),
      1
    );

    expect(result.allOut).toBe(true);
    expect(result.incomingBatterId).toBeNull();
  });

  it("rejects a non-striker dismissal", () => {
    const { innings, team } = fixture();

    expect(() =>
      calculateWicketReplacement(
        innings,
        team,
        createWicketDelivery(
          innings.nonStrikerId,
          "run-out"
        )
      )
    ).toThrow("Wicket must belong to the striker");
  });

  it("rejects a previously dismissed striker", () => {
    const { innings, team } = fixture();

    innings.battingStats[
      innings.strikerId
    ].isOut = true;

    expect(() =>
      calculateWicketReplacement(
        innings,
        team,
        createWicketDelivery(
          innings.strikerId,
          "caught"
        )
      )
    ).toThrow("Batter is already dismissed");
  });

  it("rejects missing dismissed batter statistics", () => {
    const { innings, team } = fixture();

    delete innings.battingStats[
      innings.strikerId
    ];

    expect(() =>
      calculateWicketReplacement(
        innings,
        team,
        createWicketDelivery(
          innings.strikerId,
          "caught"
        )
      )
    ).toThrow("Dismissed batter statistics not found");
  });

  it("rejects completed innings", () => {
    const { innings, team } = fixture();

    innings.completed = true;

    expect(() =>
      calculateWicketReplacement(
        innings,
        team,
        createNormalDelivery(1)
      )
    ).toThrow("Cannot process a completed innings");
  });

  it("rejects an already all-out team", () => {
    const { innings, team } = fixture();

    innings.wickets = 10;

    expect(() =>
      calculateWicketReplacement(
        innings,
        team,
        createNormalDelivery(1)
      )
    ).toThrow("Batting team is already all out");
  });

  it("rejects an incorrect batting team", () => {
    const { innings, otherTeam } = fixture();

    expect(() =>
      calculateWicketReplacement(
        innings,
        otherTeam,
        createNormalDelivery(1)
      )
    ).toThrow("Incorrect batting team");
  });

  it("does not mutate the original innings", () => {
    const { innings, team } = fixture();

    const before = structuredClone(innings);

    calculateWicketReplacement(
      innings,
      team,
      createWicketDelivery(
        innings.strikerId,
        "bowled"
      )
    );

    expect(innings).toEqual(before);
  });
});

describe("Wicket handling integration", () => {
  it("combines team score and batter replacement", () => {
    const { innings, team } = fixture();

    const outcome = createWicketDelivery(
      innings.strikerId,
      "caught"
    );

    const score = calculateTeamScore(
      innings,
      outcome
    );

    const battingStats = updateBattingScorecard(
      innings,
      outcome
    );

    const replacement = calculateWicketReplacement(
      innings,
      team,
      outcome
    );

    expect(score.wickets).toBe(1);

    expect(
      battingStats[innings.strikerId].isOut
    ).toBe(true);

    expect(replacement.strikerId).toBe(
      team.players[2].id
    );
  });

  it("replaces and rotates batters on the sixth ball", () => {
    const { innings, team } = fixture();

    innings.legalBalls = 5;

    const outcome = createWicketDelivery(
      innings.strikerId,
      "bowled"
    );

    const score = calculateTeamScore(
      innings,
      outcome
    );

    const replacement = calculateWicketReplacement(
      innings,
      team,
      outcome
    );

    const rotation = calculateStrikeRotation(
      replacement,
      outcome,
      score.legalBalls
    );

    expect(rotation.strikerId).toBe(
      innings.nonStrikerId
    );

    expect(rotation.nonStrikerId).toBe(
      team.players[2].id
    );

    expect(rotation.rotatedForOver).toBe(true);
  });

  it("processes ten consecutive wickets without duplicate batters", () => {
    const { innings, team } = fixture();

    const dismissed = new Set<string>();

    for (let i = 0; i < 10; i++) {
      const outcome = createWicketDelivery(
        innings.strikerId,
        "caught"
      );

      const score = calculateTeamScore(
        innings,
        outcome
      );

      const battingStats = updateBattingScorecard(
        innings,
        outcome
      );

      const replacement = calculateWicketReplacement(
        innings,
        team,
        outcome
      );

      expect(
        dismissed.has(innings.strikerId)
      ).toBe(false);

      dismissed.add(innings.strikerId);

      Object.assign(innings, score);

      innings.battingStats = battingStats;
      innings.strikerId = replacement.strikerId;
      innings.nonStrikerId = replacement.nonStrikerId;
      innings.nextBatterIndex = replacement.nextBatterIndex;

      if (replacement.allOut) {
        innings.completed = true;
      }
    }

    expect(innings.wickets).toBe(10);
    expect(innings.completed).toBe(true);
    expect(innings.nextBatterIndex).toBe(11);
    expect(dismissed.size).toBe(10);

    const notOut = Object.values(
      innings.battingStats
    ).filter(batter => !batter.isOut);

    expect(notOut).toHaveLength(1);
  });
});
