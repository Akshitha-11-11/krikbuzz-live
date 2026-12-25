
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
} from "vitest";

import { DatabaseSync } from "node:sqlite";

import {
  createSQLiteAdapter,
  createTransactionRunner,
} from "./helpers/sqlite";

import {
  AI_BUDGET_SCHEMA,
} from "../src/server/db/ai-budget.schema";

import {
  AIBudgetRepository,
} from "../src/server/db/ai-budget.repository";

import {
  AI_TASK_BUDGETS,
  AI_TASK_RESERVATIONS,
  AI_BUDGET_CONFIG,
  neuronsToUnits,
  unitsToNeurons,
  getAIBudgetDayStart,
  getAIBudgetResetAt,
} from "../src/server/services/ai/ai-budget.config";

import type {
  AITask,
} from "../src/server/services/ai/ai.config";

const NOW = Date.UTC(2026, 11, 25, 12);

const TASKS: AITask[] = [
  "commentary",
  "moderation",
  "ask",
  "summary",
];

describe("AI budget configuration", () => {
  it("allocates the full application budget", () => {
    const total = Object.values(
      AI_TASK_BUDGETS
    ).reduce((a, b) => a + b, 0);

    expect(total).toBe(
      AI_BUDGET_CONFIG.dailyApplicationLimit
    );
  });

  it("preserves the safety reserve", () => {
    expect(
      AI_BUDGET_CONFIG.dailyApplicationLimit +
        AI_BUDGET_CONFIG.safetyReserve
    ).toBe(
      AI_BUDGET_CONFIG.dailyProviderLimit
    );
  });

  it("rounds fractional neurons upward", () => {
    expect(
      neuronsToUnits(0.9001057744)
    ).toBe(900106);
  });

  it("converts units back to neurons", () => {
    expect(
      unitsToNeurons(900106)
    ).toBe(0.900106);
  });

  it.each([
    -1,
    NaN,
    Infinity,
    -Infinity,
    Number.MAX_SAFE_INTEGER,
  ])("rejects invalid neuron amount %s", (value) => {
    expect(() =>
      neuronsToUnits(value)
    ).toThrow();
  });

  it.each([-1, 1.5, NaN, Infinity])(
    "rejects invalid units %s",
    (value) => {
      expect(() =>
        unitsToNeurons(value)
      ).toThrow();
    }
  );

  it("calculates UTC day start", () => {
    expect(
      getAIBudgetDayStart(NOW)
    ).toBe(Date.UTC(2026, 11, 25));
  });

  it("calculates the next UTC reset", () => {
    expect(
      getAIBudgetResetAt(NOW)
    ).toBe(Date.UTC(2026, 11, 26));
  });
});

describe("AI budget repository", () => {
  let db: DatabaseSync;
  let repository: AIBudgetRepository;

  beforeEach(() => {
    db = new DatabaseSync(":memory:");

    db.exec(AI_BUDGET_SCHEMA);

    repository = new AIBudgetRepository(
      createSQLiteAdapter(db),
      createTransactionRunner(db)
    );
  });

  afterEach(() => {
    db.close();
  });

  function reserve(
    task: AITask = "commentary",
    now = NOW
  ) {
    const result =
      repository.reserve(task, now);

    if (!result.allowed) {
      throw new Error(
        "Expected reservation to succeed"
      );
    }

    return result;
  }

  it("starts with an empty budget", () => {
    const snapshot =
      repository.getSnapshot(NOW);

    expect(snapshot.consumedUnits).toBe(0);
    expect(snapshot.reservedUnits).toBe(0);
    expect(snapshot.remainingUnits).toBe(
      neuronsToUnits(8000)
    );
  });

  it.each(TASKS)(
    "reserves budget for %s",
    (task) => {
      const result = reserve(task);

      expect(result.reservedUnits).toBe(
        neuronsToUnits(
          AI_TASK_RESERVATIONS[task]
        )
      );

      const record =
        repository.getReservation(
          result.reservationId
        );

      expect(record?.task).toBe(task);
      expect(record?.status).toBe("pending");
    }
  );

  it("releases unused reserved units", () => {
    const result = reserve();

    expect(
      repository.reconcile(
        result.reservationId,
        0.9001057744,
        NOW + 1000
      )
    ).toBe(true);

    const snapshot =
      repository.getSnapshot(NOW);

    expect(snapshot.reservedUnits).toBe(0);

    expect(snapshot.consumedUnits).toBe(
      900106
    );
  });

  it("accounts for usage above reservation", () => {
    const result = reserve();

    repository.reconcile(
      result.reservationId,
      3.5,
      NOW + 1000
    );

    expect(
      repository.getSnapshot(NOW)
        .consumedUnits
    ).toBe(neuronsToUnits(3.5));
  });

  it("charges full reservation for unknown usage", () => {
    const result = reserve();

    repository.reconcile(
      result.reservationId,
      null,
      NOW + 1000
    );

    const record =
      repository.getReservation(
        result.reservationId
      );

    expect(record?.status).toBe("unknown");
    expect(record?.actual_units).toBeNull();

    expect(
      repository.getSnapshot(NOW)
        .consumedUnits
    ).toBe(result.reservedUnits);
  });

  it("accepts known zero consumption", () => {
    const result = reserve();

    repository.reconcile(
      result.reservationId,
      0,
      NOW + 1000
    );

    const snapshot =
      repository.getSnapshot(NOW);

    expect(snapshot.consumedUnits).toBe(0);
    expect(snapshot.reservedUnits).toBe(0);
  });

  it("prevents duplicate reconciliation", () => {
    const result = reserve();

    expect(
      repository.reconcile(
        result.reservationId,
        1,
        NOW + 1000
      )
    ).toBe(true);

    expect(
      repository.reconcile(
        result.reservationId,
        1,
        NOW + 2000
      )
    ).toBe(false);

    expect(
      repository.getSnapshot(NOW)
        .consumedUnits
    ).toBe(neuronsToUnits(1));
  });

  it("rejects unknown reservation IDs", () => {
    expect(() =>
      repository.reconcile(
        "missing",
        1,
        NOW
      )
    ).toThrow();
  });

  it("rejects invalid actual consumption", () => {
    const result = reserve();

    expect(() =>
      repository.reconcile(
        result.reservationId,
        -1,
        NOW + 1000
      )
    ).toThrow();

    expect(
      repository.getReservation(
        result.reservationId
      )?.status
    ).toBe("pending");
  });

  it("rejects backward reconciliation timestamps", () => {
    const result = reserve();

    expect(() =>
      repository.reconcile(
        result.reservationId,
        1,
        NOW - 1
      )
    ).toThrow();
  });

  it("enforces task-specific limits", () => {
    const result = reserve();

    repository.reconcile(
      result.reservationId,
      AI_TASK_BUDGETS.commentary,
      NOW + 1000
    );

    expect(
      repository.reserve(
        "commentary",
        NOW + 2000
      )
    ).toMatchObject({
      allowed: false,
      reason: "TASK_BUDGET_EXCEEDED",
    });

    expect(
      repository.reserve(
        "ask",
        NOW + 2000
      ).allowed
    ).toBe(true);
  });

  it("enforces the global limit", () => {
    const result = reserve();

    repository.reconcile(
      result.reservationId,
      8000,
      NOW + 1000
    );

    expect(
      repository.reserve(
        "ask",
        NOW + 2000
      )
    ).toMatchObject({
      allowed: false,
      reason: "GLOBAL_BUDGET_EXCEEDED",
    });
  });

  it("includes outstanding reservations in limits", () => {
    const result = reserve("summary");

    repository.reconcile(
      result.reservationId,
      496,
      NOW + 1000
    );

    reserve("summary", NOW + 2000);

    expect(
      repository.reserve(
        "summary",
        NOW + 3000
      ).allowed
    ).toBe(false);
  });

  it("starts a fresh budget on the next UTC day", () => {
    const result = reserve();

    repository.reconcile(
      result.reservationId,
      4000,
      NOW + 1000
    );

    const tomorrow =
      getAIBudgetResetAt(NOW);

    expect(
      repository.getSnapshot(tomorrow)
        .consumedUnits
    ).toBe(0);

    expect(
      repository.reserve(
        "commentary",
        tomorrow
      ).allowed
    ).toBe(true);
  });

  it("reconciles against the original reservation day", () => {
    const result = reserve();

    const tomorrow =
      getAIBudgetResetAt(NOW);

    repository.reconcile(
      result.reservationId,
      1,
      tomorrow
    );

    expect(
      repository.getSnapshot(NOW)
        .consumedUnits
    ).toBe(neuronsToUnits(1));

    expect(
      repository.getSnapshot(tomorrow)
        .consumedUnits
    ).toBe(0);
  });

  it("preserves budget across repository recreation", () => {
    const result = reserve();

    const recreated =
      new AIBudgetRepository(
        createSQLiteAdapter(db),
        createTransactionRunner(db)
      );

    expect(
      recreated.getReservation(
        result.reservationId
      )?.status
    ).toBe("pending");

    expect(
      recreated.getSnapshot(NOW)
        .reservedUnits
    ).toBe(result.reservedUnits);
  });

  it("counts accepted requests", () => {
    reserve();
    reserve();
    reserve();

    const snapshot =
      repository.getSnapshot(NOW);

    expect(
      snapshot.tasks[0].request_count
    ).toBe(3);
  });

  it("rejects unsupported task names", () => {
    expect(() =>
      repository.reserve(
        "invalid" as AITask,
        NOW
      )
    ).toThrow();
  });
});
