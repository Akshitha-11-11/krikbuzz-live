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
} from "../src/server/services/cricket/replay-budget.config";

import {
  REPLAY_BUDGET_SCHEMA,
} from "../src/server/db/replay-budget.schema";

import {
  ReplayBudgetRepository,
} from "../src/server/db/replay-budget.repository";

import {
  UTC_DAY_MS,
  getUtcDayStart,
  getReplayRetryAfter,
  estimateReplayReads,
} from "../src/server/services/cricket/replay-budget.config";

const NOW = Date.UTC(2026, 11, 24, 12);

describe("Replay budget configuration", () => {
  it("calculates estimated reads", () => {
    expect(estimateReplayReads(100)).toBe(200);
  });

  it("handles zero deliveries", () => {
    expect(estimateReplayReads(0)).toBe(0);
  });

  it.each([-1, 1.5, NaN, Infinity, Number.MAX_SAFE_INTEGER])(
    "rejects invalid delivery count %s",
    (value) => {
      expect(() => estimateReplayReads(value)).toThrow();
    }
  );

  it("calculates UTC day start", () => {
    expect(getUtcDayStart(NOW)).toBe(
      Date.UTC(2026, 11, 24)
    );
  });

  it("calculates retry time until midnight", () => {
    expect(getReplayRetryAfter(NOW)).toBe(43200);
  });

  it("handles the final second of the day", () => {
    const midnight = getUtcDayStart(NOW) + UTC_DAY_MS;

    expect(getReplayRetryAfter(midnight - 500)).toBe(1);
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
      1000
    );
  });

  afterEach(() => {
    db.close();
  });

  it("allows a valid reservation", () => {
    const result = repository.reserve(100, NOW);

    expect(result.allowed).toBe(true);
    expect(result.requestedRows).toBe(200);
    expect(result.usedRows).toBe(200);
    expect(result.remainingRows).toBe(800);
    expect(result.retryAfter).toBe(0);
  });

  it("accumulates multiple reservations", () => {
    repository.reserve(100, NOW);

    const result = repository.reserve(150, NOW);

    expect(result.usedRows).toBe(500);
    expect(result.remainingRows).toBe(500);
  });

  it("allows the exact remaining budget", () => {
    repository.reserve(400, NOW);

    const result = repository.reserve(100, NOW);

    expect(result.allowed).toBe(true);
    expect(result.remainingRows).toBe(0);
  });

  it("rejects requests exceeding the budget", () => {
    const result = repository.reserve(501, NOW);

    expect(result.allowed).toBe(false);
    expect(result.usedRows).toBe(0);
    expect(result.remainingRows).toBe(1000);
    expect(result.retryAfter).toBe(43200);
  });

  it("rejects requests after exhaustion", () => {
    repository.reserve(500, NOW);

    const result = repository.reserve(1, NOW);

    expect(result.allowed).toBe(false);
    expect(result.remainingRows).toBe(0);
  });

  it("does not charge rejected reservations", () => {
    repository.reserve(100, NOW);
    repository.reserve(1000, NOW);

    const result = repository.reserve(50, NOW);

    expect(result.usedRows).toBe(400);
  });

  it("allows empty replay requests", () => {
    repository.reserve(500, NOW);

    const result = repository.reserve(0, NOW);

    expect(result.allowed).toBe(true);
    expect(result.usedRows).toBe(1000);
  });

  it("does not create a record for an empty replay", () => {
    repository.reserve(0, NOW);

    const row = db.prepare(
      "SELECT COUNT(*) AS count FROM replay_budget"
    ).get();

    expect(row?.count).toBe(0);
  });

  it("resets the budget on the next UTC day", () => {
    repository.reserve(500, NOW);

    const result = repository.reserve(
      100,
      NOW + UTC_DAY_MS
    );

    expect(result.allowed).toBe(true);
    expect(result.usedRows).toBe(200);
    expect(result.remainingRows).toBe(800);
  });

  it("does not reset within the same UTC day", () => {
    repository.reserve(100, NOW);

    const result = repository.reserve(
      100,
      NOW + 3600000
    );

    expect(result.usedRows).toBe(400);
  });

  it("preserves usage across repository recreation", () => {
    repository.reserve(100, NOW);

    const recreated = new ReplayBudgetRepository(
      createSQLiteAdapter(db),
      createTransactionRunner(db),
      1000
    );

    const result = recreated.reserve(50, NOW);

    expect(result.usedRows).toBe(400);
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
      repository.reserve(100, NOW - UTC_DAY_MS)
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
  it("defines a minimum charge of 200", () => {
    expect(MIN_REPLAY_RESERVATION).toBe(200);
  });

  it.each([
    [0, 0],
    [1, 200],
    [10, 200],
    [50, 200],
    [99, 200],
    [100, 200],
    [101, 202],
    [500, 1000],
    [1000, 2000],
  ])(
    "charges %i deliveries as %i budget units",
    (deliveries, expected) => {
      expect(
        calculateReplayReservation(deliveries)
      ).toBe(expected);
    }
  );

  it("rejects negative delivery counts", () => {
    expect(() =>
      calculateReplayReservation(-1)
    ).toThrow();
  });

  it("rejects fractional delivery counts", () => {
    expect(() =>
      calculateReplayReservation(1.5)
    ).toThrow();
  });
});