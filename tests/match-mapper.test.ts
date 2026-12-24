
import {
  describe,
  expect,
  it,
} from "vitest";

import type {
  BallEvent,
  MatchState,
} from "../src/server/types/cricket";

import {
  createDemoMatch,
} from "../src/server/services/cricket/match";

import {
  toSQLiteBoolean,
  fromSQLiteBoolean,
  toMatchStateRecord,
  fromMatchStateRecord,
  toBallEventRecord,
  fromBallEventRecord,
  toMatchCycleRecord,
  fromMatchCycleRecord,
} from "../src/server/db/match.mapper";

// Reusable fictional delivery for testing.

function createTestBall(): BallEvent {
  return {
    type: "ball",

    matchId: "demo",
    cycle: 1,
    seq: 1,

    innings: 1,
    over: 1,
    ball: 1,

    batterId: "hyh-01",
    nonStrikerId: "hyh-02",
    bowlerId: "mbt-08",

    outcome: {
      type: "normal",
      batterRuns: 4,
      extraRuns: 0,
      wicket: null,
    },

    totalRuns: 4,
    isLegal: true,
    isFreeHit: false,

    score: {
      runs: 4,
      wickets: 0,
      legalBalls: 1,
      overs: "0.1",
      extras: 0,
      target: null,
    },

    inningsCompleted: false,
    matchCompleted: false,

    timestamp: 102800,
  };
}

// Archive metadata fixture.
// Full match progression is tested later.

function createCompletedMatch(): MatchState {
  const match = createDemoMatch({
    now: 100000,
  });

  match.status = "completed";
  match.sequence = 250;

  match.result = {
    type: "win",
    winnerTeamId: "hyh",
    marginType: "runs",
    margin: 10,
  };

  match.completedAt = 800000;
  match.updatedAt = 800000;

  return match;
}

describe("SQLite boolean conversion", () => {
  it("converts true to one", () => {
    expect(toSQLiteBoolean(true)).toBe(1);
  });

  it("converts false to zero", () => {
    expect(toSQLiteBoolean(false)).toBe(0);
  });

  it("converts one to true", () => {
    expect(fromSQLiteBoolean(1)).toBe(true);
  });

  it("converts zero to false", () => {
    expect(fromSQLiteBoolean(0)).toBe(false);
  });
});

describe("Match state mapping", () => {
  it("serializes match state", () => {
    const match = createDemoMatch({
      now: 100000,
    });

    const record = toMatchStateRecord(match);

    expect(record.id).toBe("demo");
    expect(record.cycle).toBe(1);
    expect(record.sequence).toBe(0);
    expect(record.status).toBe("live");
    expect(record.updated_at).toBe(100000);
    expect(typeof record.state_json).toBe(
      "string"
    );
  });

  it("restores the complete match state", () => {
    const match = createDemoMatch();

    const record = toMatchStateRecord(match);

    expect(
      fromMatchStateRecord(record)
    ).toEqual(match);
  });

  it("rejects inconsistent sequence values", () => {
    const record = toMatchStateRecord(
      createDemoMatch()
    );

    record.sequence = 100;

    expect(() =>
      fromMatchStateRecord(record)
    ).toThrow("inconsistent");
  });

  it("rejects inconsistent cycle values", () => {
    const record = toMatchStateRecord(
      createDemoMatch()
    );

    record.cycle = 2;

    expect(() =>
      fromMatchStateRecord(record)
    ).toThrow("inconsistent");
  });

  it("rejects malformed match JSON", () => {
    const record = toMatchStateRecord(
      createDemoMatch()
    );

    record.state_json = "invalid-json";

    expect(() =>
      fromMatchStateRecord(record)
    ).toThrow();
  });
});

describe("Ball event mapping", () => {
  it("serializes a legal delivery", () => {
    const event = createTestBall();

    const record = toBallEventRecord(event);

    expect(record.seq).toBe(1);
    expect(record.total_runs).toBe(4);
    expect(record.is_legal).toBe(1);
    expect(record.is_wicket).toBe(0);
  });

  it("initializes pending commentary", () => {
    const record = toBallEventRecord(
      createTestBall()
    );

    expect(record.commentary).toBeNull();

    expect(
      record.commentary_status
    ).toBe("pending");
  });

  it("restores the original delivery", () => {
    const event = createTestBall();

    const record = toBallEventRecord(event);

    expect(
      fromBallEventRecord(record)
    ).toEqual({
      ...event,
      commentary: null,
      commentaryStatus: "pending",
    });
  });

  it("maps generated commentary", () => {
    const record = toBallEventRecord(
      createTestBall()
    );

    record.commentary = "Arjun scores four.";
    record.commentary_status = "ready";

    const event = fromBallEventRecord(record);

    expect(event.commentary).toBe(
      "Arjun scores four."
    );

    expect(event.commentaryStatus).toBe(
      "ready"
    );
  });

  it("maps an illegal delivery", () => {
    const event = createTestBall();

    event.isLegal = false;

    event.outcome = {
      type: "wide",
      batterRuns: 0,
      extraRuns: 1,
      wicket: null,
    };

    event.totalRuns = 1;

    event.score = {
      runs: 1,
      wickets: 0,
      legalBalls: 0,
      overs: "0.0",
      extras: 1,
      target: null,
    };

    const record = toBallEventRecord(event);

    expect(record.is_legal).toBe(0);

    expect(
      fromBallEventRecord(record).isLegal
    ).toBe(false);
  });

  it("maps a wicket delivery", () => {
    const event = createTestBall();

    event.outcome = {
      type: "normal",
      batterRuns: 0,
      extraRuns: 0,

      wicket: {
        playerId: "hyh-01",
        type: "bowled",
        creditedToBowler: true,
      },
    };

    event.totalRuns = 0;

    event.score.runs = 0;
    event.score.wickets = 1;

    const record = toBallEventRecord(event);

    expect(record.is_wicket).toBe(1);
  });

  it("rejects inconsistent delivery sequences", () => {
    const record = toBallEventRecord(
      createTestBall()
    );

    record.seq = 2;

    expect(() =>
      fromBallEventRecord(record)
    ).toThrow("inconsistent");
  });

  it("rejects inconsistent delivery runs", () => {
    const record = toBallEventRecord(
      createTestBall()
    );

    record.total_runs = 6;

    expect(() =>
      fromBallEventRecord(record)
    ).toThrow("inconsistent");
  });

  it("rejects inconsistent legal-ball flags", () => {
    const record = toBallEventRecord(
      createTestBall()
    );

    record.is_legal = 0;

    expect(() =>
      fromBallEventRecord(record)
    ).toThrow("inconsistent");
  });

  it("rejects malformed delivery JSON", () => {
    const record = toBallEventRecord(
      createTestBall()
    );

    record.event_json = "invalid-json";

    expect(() =>
      fromBallEventRecord(record)
    ).toThrow();
  });
});

describe("Completed match mapping", () => {
  it("serializes a completed match", () => {
    const match = createCompletedMatch();

    const record = toMatchCycleRecord(
      match,
      1
    );

    expect(record.cycle).toBe(1);
    expect(record.first_seq).toBe(1);
    expect(record.last_seq).toBe(250);
    expect(record.started_at).toBe(100000);
    expect(record.completed_at).toBe(800000);
  });

  it("restores a completed match", () => {
    const match = createCompletedMatch();

    const record = toMatchCycleRecord(
      match,
      1
    );

    const archived =
      fromMatchCycleRecord(record);

    expect(archived.finalState).toEqual(match);
    expect(archived.result).toEqual(
      match.result
    );

    expect(archived.firstSeq).toBe(1);
    expect(archived.lastSeq).toBe(250);
  });

  it("rejects archiving a live match", () => {
    expect(() =>
      toMatchCycleRecord(
        createDemoMatch(),
        1
      )
    ).toThrow("Only completed matches");
  });

  it("rejects invalid archive sequence ranges", () => {
    const match = createCompletedMatch();

    expect(() =>
      toMatchCycleRecord(match, 251)
    ).toThrow("Invalid cycle sequence range");
  });

  it("rejects inconsistent archived sequences", () => {
    const record = toMatchCycleRecord(
      createCompletedMatch(),
      1
    );

    record.last_seq = 251;

    expect(() =>
      fromMatchCycleRecord(record)
    ).toThrow("inconsistent");
  });
});
