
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
  calculateReplayReservation,
  MIN_REPLAY_RESERVATION,
  UTC_DAY_MS,
  getUtcDayStart,
  getReplayRetryAfter,
  estimateReplayReads,
} from "../src/server/services/cricket/replay-budget.config";

import {
  REPLAY_BUDGET_SCHEMA,
} from "../src/server/db/replay-budget.schema";

import {
  ReplayBudgetRepository,
} from "../src/server/db/replay-budget.repository";

const NOW = Date.UTC(2026, 11, 24, 12);

const TEST_DAILY_BUDGET = 5000;

describe("Replay budget configuration", () => {
  it("calculates estimated reads", () => {
    expect(estimateReplayReads(100)).toBe(200);
  });

  it("handles zero deliveries", () => {
    expect(estimateReplayReads(0)).toBe(0);
  });

  it.each([
    -1,
    1.5,
    NaN,
    Infinity,
    Number.MAX_SAFE_INTEGER,
  ])(
    "rejects invalid delivery count %s",
    (value) => {
      expect(() =>
        estimateReplayReads(value)
      ).toThrow();
    }
  );

  it("calculates UTC day start", () => {
    expect(getUtcDayStart(NOW)).toBe(
      Date.UTC(2026, 11, 24)
    );
  });

  it("calculates retry time until midnight", () => {
    expect(
      getReplayRetryAfter(NOW)
    ).toBe(43200);
  });

  it("handles the final second of the day", () => {
    const midnight =
      getUtcDayStart(NOW) + UTC_DAY_MS;

    expect(
      getReplayRetryAfter(midnight - 500)
    ).toBe(1);
  });

  it("uses the optimized minimum reservation", () => {
    expect(MIN_REPLAY_RESERVATION).toBe(1000);
  });
});

describe("ReplayBudgetRepository", () => {
  let db: DatabaseSync;
  let repository: ReplayBudgetRepository;

  beforeEach(() => {
    db = new DatabaseSync(":memory:");

    db.exec(REPLAY_BUDGET_SCHEMA);

    repository = new ReplayBudgetRepository(
      createSQLiteAdapter(db),
      createTransactionRunner(db),
      TEST_DAILY_BUDGET
    );
  });

  afterEach(() => {
    db.close();
  });

  it("allows a valid reservation", () => {
    const result = repository.reserve(100, NOW);

    expect(result.allowed).toBe(true);
    expect(result.requestedRows).toBe(1000);
    expect(result.usedRows).toBe(1000);
    expect(result.remainingRows).toBe(4000);
    expect(result.retryAfter).toBe(0);
  });

  it("accumulates multiple reservations", () => {
    repository.reserve(100, NOW);

    const result = repository.reserve(150, NOW);

    expect(result.allowed).toBe(true);
    expect(result.usedRows).toBe(2000);
    expect(result.remainingRows).toBe(3000);
  });

  it("charges actual estimated reads above the minimum", () => {
    const result = repository.reserve(750, NOW);

    expect(result.allowed).toBe(true);
    expect(result.requestedRows).toBe(1500);
    expect(result.usedRows).toBe(1500);
    expect(result.remainingRows).toBe(3500);
  });

  it("allows the exact remaining budget", () => {
    repository.reserve(1000, NOW);
    repository.reserve(1000, NOW);

    const result = repository.reserve(100, NOW);

    expect(result.allowed).toBe(true);
    expect(result.usedRows).toBe(5000);
    expect(result.remainingRows).toBe(0);
  });

  it("rejects requests exceeding the budget", () => {
    const result = repository.reserve(2501, NOW);

    expect(result.allowed).toBe(false);
    expect(result.usedRows).toBe(0);
    expect(result.remainingRows).toBe(5000);
    expect(result.retryAfter).toBe(43200);
  });

  it("rejects requests after exhaustion", () => {
    for (let i = 0; i < 5; i++) {
      expect(
        repository.reserve(500, NOW).allowed
      ).toBe(true);
    }

    const result = repository.reserve(1, NOW);

    expect(result.allowed).toBe(false);
    expect(result.usedRows).toBe(5000);
    expect(result.remainingRows).toBe(0);
  });

  it("does not charge rejected reservations", () => {
    repository.reserve(100, NOW);

    const rejected =
      repository.reserve(3000, NOW);

    expect(rejected.allowed).toBe(false);
    expect(rejected.usedRows).toBe(1000);

    const result = repository.reserve(50, NOW);

    expect(result.allowed).toBe(true);
    expect(result.usedRows).toBe(2000);
    expect(result.remainingRows).toBe(3000);
  });

  it("rejects requests when remaining budget is below the minimum", () => {
    repository.reserve(1000, NOW);
    repository.reserve(1000, NOW);
    repository.reserve(0, NOW);

    const result = repository.reserve(501, NOW);

    expect(result.allowed).toBe(false);
    expect(result.remainingRows).toBe(1000);

    const accepted = repository.reserve(1, NOW);

    expect(accepted.allowed).toBe(true);
    expect(accepted.remainingRows).toBe(0);
  });

  it("rejects small replays when less than 1000 units remain", () => {
    repository.reserve(1000, NOW);
    repository.reserve(1000, NOW);

    // Use a separate repository with a
    // deliberately smaller test budget.
    const smallerRepository =
      new ReplayBudgetRepository(
        createSQLiteAdapter(db),
        createTransactionRunner(db),
        4500
      );

    const result =
      smallerRepository.reserve(1, NOW);

    expect(result.allowed).toBe(false);
    expect(result.usedRows).toBe(4000);
    expect(result.remainingRows).toBe(500);
  });

  it("allows empty replay requests", () => {
    for (let i = 0; i < 5; i++) {
      repository.reserve(500, NOW);
    }

    const result = repository.reserve(0, NOW);

    expect(result.allowed).toBe(true);
    expect(result.requestedRows).toBe(0);
    expect(result.usedRows).toBe(5000);
  });

  it("does not create a record for an empty replay", () => {
    repository.reserve(0, NOW);

    const row = db.prepare(
      "SELECT COUNT(*) AS count FROM replay_budget"
    ).get();

    expect(row?.count).toBe(0);
  });

  it("resets the budget on the next UTC day", () => {
    repository.reserve(1000, NOW);

    const result = repository.reserve(
      100,
      NOW + UTC_DAY_MS
    );

    expect(result.allowed).toBe(true);
    expect(result.usedRows).toBe(1000);
    expect(result.remainingRows).toBe(4000);
  });

  it("does not reset within the same UTC day", () => {
    repository.reserve(100, NOW);

    const result = repository.reserve(
      100,
      NOW + 3600000
    );

    expect(result.usedRows).toBe(2000);
  });

  it("preserves usage across repository recreation", () => {
    repository.reserve(100, NOW);

    const recreated = new ReplayBudgetRepository(
      createSQLiteAdapter(db),
      createTransactionRunner(db),
      TEST_DAILY_BUDGET
    );

    const result = recreated.reserve(50, NOW);

    expect(result.usedRows).toBe(2000);
    expect(result.remainingRows).toBe(3000);
  });

  it("returns the correct reset timestamp", () => {
    const result = repository.reserve(100, NOW);

    expect(result.resetAt).toBe(
      getUtcDayStart(NOW) + UTC_DAY_MS
    );
  });

  it("rejects a backwards UTC day", () => {
    repository.reserve(100, NOW);

    expect(() =>
      repository.reserve(
        100,
        NOW - UTC_DAY_MS
      )
    ).toThrow();
  });

  it.each([-1, NaN, Infinity, 1.5])(
    "rejects invalid timestamp %s",
    (timestamp) => {
      expect(() =>
        repository.reserve(100, timestamp)
      ).toThrow();
    }
  );

  it.each([0, -1, NaN, Infinity, 1.5])(
    "rejects invalid daily budget %s",
    (budget) => {
      expect(() =>
        new ReplayBudgetRepository(
          createSQLiteAdapter(db),
          createTransactionRunner(db),
          budget
        )
      ).toThrow();
    }
  );
});

describe("Minimum replay reservation", () => {
  it.each([
    [0, 0],
    [1, 1000],
    [50, 1000],
    [99, 1000],
    [100, 1000],
    [101, 1000],
    [499, 1000],
    [500, 1000],
    [501, 1002],
    [750, 1500],
    [1000, 2000],
  ])(
    "charges %i deliveries as %i budget units",
    (deliveries, expected) => {
      expect(
        calculateReplayReservation(deliveries)
      ).toBe(expected);
    }
  );
});
