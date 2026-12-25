
import {
  describe,
  it,
  expect,
  beforeEach,
  afterEach,
} from "vitest";

import { DatabaseSync } from "node:sqlite";

import {
  createSQLiteAdapter,
  createTransactionRunner,
} from "./helpers/sqlite";

import {
  MATCH_SCHEMA,
} from "../src/server/db/match.schema";

import {
  PREDICTION_SCHEMA,
} from "../src/server/db/prediction.schema";

import {
  PredictionRepository,
  PredictionError,
} from "../src/server/db/prediction.repository";

import {
  MatchRepository,
} from "../src/server/db/match.repository";

import {
  createDemoMatch,
} from "../src/server/services/cricket/match";

import {
  processDelivery,
} from "../src/server/services/cricket/delivery-processor";

import type {
  MatchState,
  DeliveryOutcome,
  BallEvent,
} from "../src/server/types/cricket";

describe("Prediction repository", () => {
  let db: DatabaseSync;
  let predictions: PredictionRepository;
  let matches: MatchRepository;
  let match: MatchState;

  beforeEach(() => {
    db = new DatabaseSync(":memory:");

    db.exec(MATCH_SCHEMA);
    db.exec(PREDICTION_SCHEMA);

    const sql = createSQLiteAdapter(db);
    const transaction = createTransactionRunner(db);

    predictions = new PredictionRepository(sql);

    matches = new MatchRepository(
      sql,
      transaction
    );

    match = matches.initializeMatch(
      createDemoMatch()
    );
  });

  afterEach(() => {
    db.close();
  });

  function submit(
    userId = "fan-1",
    over = 1,
    bucket: "0-5" | "6-10" | "11+" = "6-10",
    innings: 1 | 2 = 1
  ) {
    return predictions.createPrediction(
      match,
      userId,
      `Fan ${userId}`,
      { innings, over, bucket }
    );
  }

  function deliver(
    type: DeliveryOutcome["type"] = "normal",
    batterRuns = 0,
    extraRuns = 0
  ): BallEvent {
    const outcome: DeliveryOutcome = {
      type,
      batterRuns,
      extraRuns,
      wicket: null,
    };

    const { event, nextState } =
      processDelivery(
        match,
        outcome,
        match.updatedAt + 1
      );

    matches.persistDelivery(
      event,
      nextState
    );

    match = nextState;

    return event;
  }

  it("accepts predictions before an over starts", () => {
    const prediction = submit();

    expect(prediction.status).toBe("pending");
    expect(prediction.over).toBe(1);
    expect(prediction.bucket).toBe("6-10");
  });

  it("rejects duplicate predictions", () => {
    submit();

    expect(() => submit()).toThrow(
      PredictionError
    );
  });

  it("allows different fans to predict the same over", () => {
    const first = submit("fan-1");
    const second = submit("fan-2");

    expect(first.id).not.toBe(second.id);
  });

  it("locks an over after its first legal delivery", () => {
    deliver("normal", 0);

    expect(() => submit()).toThrow(
      "Prediction window is closed"
    );
  });

  it("locks an over after a wide", () => {
    deliver("wide", 0, 1);

    expect(match.innings[0].legalBalls).toBe(0);

    expect(() => submit()).toThrow(
      "Prediction window is closed"
    );
  });

  it("locks an over after a no-ball", () => {
    deliver("no-ball", 0, 1);

    expect(match.innings[0].legalBalls).toBe(0);

    expect(() => submit()).toThrow(
      "Prediction window is closed"
    );
  });

  it("allows predictions for a future over", () => {
    deliver("normal", 4);

    const prediction = submit("fan-1", 2);

    expect(prediction.status).toBe("pending");
    expect(prediction.over).toBe(2);
  });

  it("allows predictions for the second innings", () => {
    const prediction = submit(
      "fan-1",
      1,
      "6-10",
      2
    );

    expect(prediction.innings).toBe(2);
    expect(prediction.status).toBe("pending");
  });

  it("rejects predictions for completed overs", () => {
    for (let i = 0; i < 6; i++) {
      deliver();
    }

    expect(() => submit()).toThrow(
      "Prediction window is closed"
    );
  });

  it("accepts the next over before its first delivery", () => {
    for (let i = 0; i < 6; i++) {
      deliver();
    }

    expect(
      submit("fan-1", 2).status
    ).toBe("pending");
  });

  it("rejects overs outside the match configuration", () => {
    expect(() =>
      submit("fan-1", 21)
    ).toThrow("Invalid over number");
  });

  it("settles predictions using runs including extras", () => {
    submit("fan-1", 1, "6-10");
    submit("fan-2", 1, "0-5");
    submit("fan-3", 1, "11+");

    deliver("wide", 0, 1);
    deliver("no-ball", 0, 1);

    for (let i = 0; i < 5; i++) {
      deliver("normal", 1);
    }

    const final = deliver("normal", 1);

    // Six batter runs + two extras = eight.
    expect(
      predictions.settleOver(final)
    ).toBe(3);

    const rows = db.prepare(`
      SELECT user_id, actual_runs, points, status
      FROM predictions
      ORDER BY user_id
    `).all();

    expect(rows).toEqual([
      {
        user_id: "fan-1",
        actual_runs: 8,
        points: 10,
        status: "settled",
      },
      {
        user_id: "fan-2",
        actual_runs: 8,
        points: 3,
        status: "settled",
      },
      {
        user_id: "fan-3",
        actual_runs: 8,
        points: 3,
        status: "settled",
      },
    ]);
  });

  it("does not settle the same prediction twice", () => {
    submit();

    for (let i = 0; i < 5; i++) {
      deliver();
    }

    const final = deliver();

    expect(predictions.settleOver(final)).toBe(1);
    expect(predictions.settleOver(final)).toBe(0);
  });

  it("excludes pending predictions from the leaderboard", () => {
    submit();

    expect(
      predictions.getLeaderboard(match.id)
    ).toEqual([]);
  });

  it("ranks fans according to awarded points", () => {
    submit("fan-1", 1, "0-5");
    submit("fan-2", 1, "6-10");
    submit("fan-3", 1, "11+");

    for (let i = 0; i < 5; i++) {
      deliver();
    }

    const final = deliver();

    predictions.settleOver(final);

    const leaderboard =
      predictions.getLeaderboard(match.id);

    expect(
      leaderboard.map(entry => ({
        userId: entry.userId,
        points: entry.points,
        rank: entry.rank,
      }))
    ).toEqual([
      { userId: "fan-1", points: 10, rank: 1 },
      { userId: "fan-2", points: 3, rank: 2 },
      { userId: "fan-3", points: 0, rank: 3 },
    ]);
  });

  it("voids future unplayed overs when an innings ends", () => {
    submit("fan-1", 5);
    submit("fan-2", 10);
    submit("fan-3", 1, "6-10", 2);

    const event = deliver();

    predictions.voidUnplayedOvers({
      ...event,
      inningsCompleted: true,
    });

    const rows = db.prepare(`
      SELECT user_id, status
      FROM predictions
      ORDER BY user_id
    `).all();

    expect(rows).toEqual([
      { user_id: "fan-1", status: "void" },
      { user_id: "fan-2", status: "void" },
      { user_id: "fan-3", status: "pending" },
    ]);

    expect(
      predictions.getLeaderboard(match.id)
    ).toEqual([]);
  });

  it("rolls back settlement and delivery together", () => {
    submit("fan-1", 1, "0-5");

    for (let i = 0; i < 5; i++) {
      deliver();
    }

    const { event, nextState } =
      processDelivery(
        match,
        {
          type: "normal",
          batterRuns: 0,
          extraRuns: 0,
          wicket: null,
        },
        match.updatedAt + 1
      );

    expect(() =>
      matches.persistDelivery(
        event,
        nextState,
        persistedEvent => {
          predictions.settleOver(persistedEvent);

          throw new Error("Forced rollback");
        }
      )
    ).toThrow("Forced rollback");

    expect(matches.getBall(event.seq)).toBeFalsy();

    expect(matches.getMatch()?.sequence).toBe(
      match.sequence
    );

    const row = db.prepare(`
      SELECT status FROM predictions
    `).get();

    expect(row?.status).toBe("pending");
  });
});
