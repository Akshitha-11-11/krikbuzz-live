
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
  SUMMARY_SCHEMA,
} from "../src/server/db/summary.schema";

import {
  SummaryRepository,
} from "../src/server/db/summary.repository";

import {
  buildSummaryCandidates,
} from "../src/server/services/ai/summary/summary-prompt";

import {
  selectFallbackHighlights,
} from "../src/server/services/ai/summary/summary.service";

import type {
  SummaryFacts,
} from "../src/server/types/summary";

const facts: SummaryFacts = {
  matchId: "demo",
  cycle: 1,
  innings: 1,
  asOfSequence: 130,

  battingTeam: "Hyderabad Hawks",
  bowlingTeam: "Mumbai Titans",

  runs: 180,
  wickets: 5,
  legalBalls: 120,
  overs: "20.0",
  extras: 8,
  runRate: 9,

  fours: 12,
  sixes: 6,
  target: null,

  topBatters: [
    {
      name: "Arjun Varma",
      runs: 80,
      balls: 50,
      fours: 8,
      sixes: 3,
      strikeRate: 160,
    },
  ],

  topBowlers: [
    {
      name: "Varun Das",
      wickets: 3,
      runsConceded: 24,
      legalBalls: 24,
      economy: 6,
    },
  ],

  result: null,
};

const highlights =
  selectFallbackHighlights(
    buildSummaryCandidates(facts)
  );

describe("SummaryRepository", () => {
  let db: DatabaseSync;
  let repository: SummaryRepository;
  let transaction: ReturnType<
    typeof createTransactionRunner
  >;

  beforeEach(() => {
    db = new DatabaseSync(":memory:");

    const sql = createSQLiteAdapter(db);

    sql.exec(SUMMARY_SCHEMA);

    transaction = createTransactionRunner(db);

    repository = new SummaryRepository(
      sql,
      transaction
    );
  });

  afterEach(() => {
    db.close();
  });

  it("creates a pending summary", () => {
    expect(
      repository.enqueue(facts, 1000)
    ).toBe(true);

    const summary =
      repository.getSummary("demo", 1, 1);

    expect(summary?.status).toBe("pending");
    expect(summary?.highlights).toEqual([]);
    expect(summary?.facts).toEqual(facts);
    expect(summary?.generatedAt).toBeNull();
  });

  it("prevents duplicate summary jobs", () => {
    repository.enqueue(facts, 1000);

    expect(
      repository.enqueue(facts, 2000)
    ).toBe(false);

    expect(
      repository.getCycleSummaries("demo", 1)
    ).toHaveLength(1);
  });

  it("does not overwrite the original facts", () => {
    repository.enqueue(facts, 1000);

    repository.enqueue({
      ...facts,
      runs: 999,
    }, 2000);

    expect(
      repository.getSummary("demo", 1, 1)
        ?.facts.runs
    ).toBe(180);
  });

  it("retrieves the oldest pending job", () => {
    repository.enqueue({
      ...facts,
      cycle: 2,
    }, 2000);

    repository.enqueue(facts, 1000);

    expect(
      repository.getNextPending()?.cycle
    ).toBe(1);
  });

  it("stores completed AI summaries", () => {
    repository.enqueue(facts, 1000);

    expect(
      repository.complete(
        "demo",
        1,
        1,
        highlights,
        "ready",
        "test-model",
        2000
      )
    ).toBe(true);

    const summary =
      repository.getSummary("demo", 1, 1);

    expect(summary?.status).toBe("ready");
    expect(summary?.model).toBe("test-model");
    expect(summary?.highlights).toEqual(highlights);
    expect(summary?.generatedAt).toBe(2000);
  });

  it("stores fallback summaries", () => {
    repository.enqueue(facts, 1000);

    repository.complete(
      "demo",
      1,
      1,
      highlights,
      "fallback",
      null,
      2000
    );

    const summary =
      repository.getSummary("demo", 1, 1);

    expect(summary?.status).toBe("fallback");
    expect(summary?.model).toBeNull();
  });

  it("makes completion idempotent", () => {
    repository.enqueue(facts, 1000);

    repository.complete(
      "demo",
      1,
      1,
      highlights,
      "ready",
      "original-model",
      2000
    );

    expect(
      repository.complete(
        "demo",
        1,
        1,
        highlights,
        "ready",
        "different-model",
        3000
      )
    ).toBe(false);

    const summary =
      repository.getSummary("demo", 1, 1);

    expect(summary?.model).toBe("original-model");
    expect(summary?.generatedAt).toBe(2000);
  });

  it("excludes completed jobs from pending retrieval", () => {
    repository.enqueue(facts, 1000);

    repository.complete(
      "demo",
      1,
      1,
      highlights,
      "fallback",
      null,
      2000
    );

    expect(
      repository.getNextPending()
    ).toBeNull();
  });

  it("rejects fewer than three highlights", () => {
    repository.enqueue(facts, 1000);

    expect(() =>
      repository.complete(
        "demo",
        1,
        1,
        highlights.slice(0, 2),
        "fallback",
        null,
        2000
      )
    ).toThrow();

    expect(
      repository.getNextPending()?.status
    ).toBe("pending");
  });

  it("rejects duplicate highlights", () => {
    repository.enqueue(facts, 1000);

    expect(() =>
      repository.complete(
        "demo",
        1,
        1,
        [
          highlights[0],
          highlights[0],
          highlights[0],
        ],
        "fallback",
        null,
        2000
      )
    ).toThrow();
  });

  it("requires a model for AI-ready summaries", () => {
    repository.enqueue(facts, 1000);

    expect(() =>
      repository.complete(
        "demo",
        1,
        1,
        highlights,
        "ready",
        null,
        2000
      )
    ).toThrow();
  });

  it("rejects completion of missing jobs", () => {
    expect(() =>
      repository.complete(
        "demo",
        1,
        1,
        highlights,
        "fallback",
        null,
        2000
      )
    ).toThrow();
  });

  it("isolates historical match cycles", () => {
    repository.enqueue(facts, 1000);

    repository.enqueue({
      ...facts,
      cycle: 2,
      asOfSequence: 400,
    }, 2000);

    expect(
      repository.getCycleSummaries("demo", 1)
    ).toHaveLength(1);

    expect(
      repository.getCycleSummaries("demo", 2)
    ).toHaveLength(1);
  });

  it("retrieves both innings in order", () => {
    repository.enqueue({
      ...facts,
      innings: 2,
      asOfSequence: 260,
    }, 2000);

    repository.enqueue(facts, 1000);

    const summaries =
      repository.getCycleSummaries("demo", 1);

    expect(
      summaries.map(item => item.innings)
    ).toEqual([1, 2]);
  });

  it("rolls back summary creation on transaction failure", () => {
    expect(() =>
      transaction(() => {
        repository.enqueue(facts, 1000);

        throw new Error(
          "Simulated transaction failure"
        );
      })
    ).toThrow("Simulated transaction failure");

    expect(
      repository.getSummary("demo", 1, 1)
    ).toBeNull();
  });

  it("preserves the pending job after failed completion", () => {
    repository.enqueue(facts, 1000);

    expect(() =>
      repository.complete(
        "demo",
        1,
        1,
        highlights,
        "fallback",
        null,
        500
      )
    ).toThrow();

    expect(
      repository.getNextPending()?.status
    ).toBe("pending");
  });
});
