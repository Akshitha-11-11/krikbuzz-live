
import {
  describe,
  expect,
  it,
} from "vitest";

import {
  createEmptyExtras,
  createBatterStats,
  createBowlerStats,
  createBattingScorecard,
  createBowlingScorecard,
  createInnings,
} from "../src/server/services/cricket/innings";

import {
  createDemoMatch,
  getCurrentInnings,
  createScoreSnapshot,
} from "../src/server/services/cricket/match";

import {
  createDemoTeams,
} from "../src/server/services/cricket/teams";

import {
  getBattingTeam,
  getBowlingTeam,
} from "../src/server/services/cricket/team-utils";

import {
  T20_CONFIG,
} from "../src/server/services/cricket/constants";

describe("Initial cricket statistics", () => {
  it("initializes empty extras", () => {
    expect(createEmptyExtras()).toEqual({
      wides: 0,
      noBalls: 0,
      byes: 0,
      legByes: 0,
      total: 0,
    });
  });

  it("initializes batter statistics", () => {
    expect(
      createBatterStats("hyh-01")
    ).toEqual({
      playerId: "hyh-01",
      runs: 0,
      balls: 0,
      fours: 0,
      sixes: 0,
      isOut: false,
      dismissal: null,
    });
  });

  it("initializes bowler statistics", () => {
    expect(
      createBowlerStats("mbt-08")
    ).toEqual({
      playerId: "mbt-08",
      legalBalls: 0,
      runsConceded: 0,
      wickets: 0,
      wides: 0,
      noBalls: 0,
    });
  });

  it("initializes eleven batting records", () => {
    const [team] = createDemoTeams();

    expect(
      Object.keys(
        createBattingScorecard(team)
      )
    ).toHaveLength(11);
  });

  it("initializes six bowling records", () => {
    const [team] = createDemoTeams();

    expect(
      Object.keys(
        createBowlingScorecard(team)
      )
    ).toHaveLength(6);
  });
});

describe("Innings initialization", () => {
  it("starts with an empty scoreboard", () => {
    const [batting, bowling] =
      createDemoTeams();

    const innings = createInnings(
      1,
      batting,
      bowling
    );

    expect(innings.runs).toBe(0);
    expect(innings.wickets).toBe(0);
    expect(innings.legalBalls).toBe(0);
    expect(innings.completed).toBe(false);
    expect(innings.freeHit).toBe(false);
  });

  it("selects the opening batters", () => {
    const [batting, bowling] =
      createDemoTeams();

    const innings = createInnings(
      1,
      batting,
      bowling
    );

    expect(innings.strikerId).toBe("hyh-01");

    expect(innings.nonStrikerId).toBe(
      "hyh-02"
    );

    expect(innings.nextBatterIndex).toBe(2);
  });

  it("selects a specialist opening bowler", () => {
    const [batting, bowling] =
      createDemoTeams();

    const innings = createInnings(
      1,
      batting,
      bowling
    );

    expect(innings.bowlerId).toBe("mbt-08");
  });

  it("has no target in the first innings", () => {
    const [batting, bowling] =
      createDemoTeams();

    expect(
      createInnings(1, batting, bowling).target
    ).toBeNull();
  });

  it("initializes a second innings target", () => {
    const [first, second] =
      createDemoTeams();

    const innings = createInnings(
      2,
      second,
      first,
      181
    );

    expect(innings.number).toBe(2);
    expect(innings.target).toBe(181);
    expect(innings.battingTeamId).toBe("mbt");
    expect(innings.bowlingTeamId).toBe("hyh");
  });

  it("rejects a missing second innings target", () => {
    const [first, second] =
      createDemoTeams();

    expect(() =>
      createInnings(2, second, first)
    ).toThrow();
  });

  it("rejects a zero second innings target", () => {
    const [first, second] =
      createDemoTeams();

    expect(() =>
      createInnings(2, second, first, 0)
    ).toThrow();
  });

  it("rejects a first innings target", () => {
    const [first, second] =
      createDemoTeams();

    expect(() =>
      createInnings(1, first, second, 100)
    ).toThrow();
  });

  it("rejects identical teams", () => {
    const [team] = createDemoTeams();

    expect(() =>
      createInnings(1, team, team)
    ).toThrow();
  });

  it("rejects incomplete teams", () => {
    const [first, second] =
      createDemoTeams();

    first.players.pop();

    expect(() =>
      createInnings(1, first, second)
    ).toThrow();
  });

  it("rejects duplicate player IDs", () => {
    const [first, second] =
      createDemoTeams();

    second.players[0].id =
      first.players[0].id;

    expect(() =>
      createInnings(1, first, second)
    ).toThrow();
  });

  it("rejects insufficient eligible bowlers", () => {
    const [first, second] =
      createDemoTeams();

    for (const player of second.players) {
      player.role = "batter";
    }

    expect(() =>
      createInnings(1, first, second)
    ).toThrow();
  });
});

describe("Match initialization", () => {
  it("creates the default demo match", () => {
    const match = createDemoMatch();

    expect(match.id).toBe("demo");
    expect(match.cycle).toBe(1);
    expect(match.sequence).toBe(0);
    expect(match.status).toBe("live");
    expect(match.currentInnings).toBe(1);
    expect(match.innings).toHaveLength(1);
    expect(match.result).toBeNull();
  });

  it("uses standard T20 configuration", () => {
    const match = createDemoMatch();

    expect(match.config).toEqual(T20_CONFIG);
  });

  it("supports shorter test matches", () => {
    const match = createDemoMatch({
      config: {
        ...T20_CONFIG,
        oversPerInnings: 2,
      },
    });

    expect(
      match.config.oversPerInnings
    ).toBe(2);
  });

  it("preserves cycle and sequence", () => {
    const match = createDemoMatch({
      cycle: 2,
      sequence: 250,
    });

    expect(match.cycle).toBe(2);
    expect(match.sequence).toBe(250);
    expect(match.innings[0].runs).toBe(0);
  });

  it("supports deterministic timestamps", () => {
    const now = 100000;

    const match = createDemoMatch({ now });

    expect(match.startedAt).toBe(now);
    expect(match.updatedAt).toBe(now);
    expect(match.completedAt).toBeNull();
  });

  it("rejects an invalid match cycle", () => {
    expect(() =>
      createDemoMatch({ cycle: 0 })
    ).toThrow();
  });

  it("rejects a negative sequence", () => {
    expect(() =>
      createDemoMatch({ sequence: -1 })
    ).toThrow();
  });

  it("rejects an empty match ID", () => {
    expect(() =>
      createDemoMatch({ id: " " })
    ).toThrow();
  });

  it("rejects more than twenty overs", () => {
    expect(() =>
      createDemoMatch({
        config: {
          ...T20_CONFIG,
          oversPerInnings: 21,
        },
      })
    ).toThrow();
  });

  it("rejects invalid balls per over", () => {
    expect(() =>
      createDemoMatch({
        config: {
          ...T20_CONFIG,
          ballsPerOver: 5,
        },
      })
    ).toThrow();
  });

  it("rejects an interval above three seconds", () => {
    expect(() =>
      createDemoMatch({
        config: {
          ...T20_CONFIG,
          deliveryIntervalMs: 4000,
        },
      })
    ).toThrow();
  });

  it("creates independent match states", () => {
    const first = createDemoMatch();
    const second = createDemoMatch();

    first.innings[0].runs = 50;

    expect(second.innings[0].runs).toBe(0);
  });

  it("does not mutate the default config", () => {
    const match = createDemoMatch();

    match.config.oversPerInnings = 2;

    expect(
      T20_CONFIG.oversPerInnings
    ).toBe(20);
  });
});

describe("Match state utilities", () => {
  it("retrieves the current innings", () => {
    const match = createDemoMatch();

    expect(
      getCurrentInnings(match).number
    ).toBe(1);
  });

  it("retrieves the batting team", () => {
    const match = createDemoMatch();

    expect(
      getBattingTeam(match).id
    ).toBe("hyh");
  });

  it("retrieves the bowling team", () => {
    const match = createDemoMatch();

    expect(
      getBowlingTeam(match).id
    ).toBe("mbt");
  });

  it("rejects a missing current innings", () => {
    const match = createDemoMatch();

    match.currentInnings = 2;

    expect(() =>
      getCurrentInnings(match)
    ).toThrow();
  });

  it("creates an empty score snapshot", () => {
    const match = createDemoMatch();

    const innings = getCurrentInnings(match);

    expect(
      createScoreSnapshot(innings)
    ).toEqual({
      runs: 0,
      wickets: 0,
      legalBalls: 0,
      overs: "0.0",
      extras: 0,
      target: null,
    });
  });

  it("creates a snapshot of an updated score", () => {
    const match = createDemoMatch();

    const innings = getCurrentInnings(match);

    innings.runs = 85;
    innings.wickets = 3;
    innings.legalBalls = 62;
    innings.extras.total = 5;

    expect(
      createScoreSnapshot(innings)
    ).toEqual({
      runs: 85,
      wickets: 3,
      legalBalls: 62,
      overs: "10.2",
      extras: 5,
      target: null,
    });
  });
});
