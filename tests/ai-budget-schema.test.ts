
import {
  describe,
  it,
  expect,
  beforeEach,
  afterEach,
} from "vitest";

import { DatabaseSync } from "node:sqlite";

import {
  AI_BUDGET_SCHEMA,
} from "../src/server/db/ai-budget.schema";

describe("Optimized AI budget schema", () => {
  let db: DatabaseSync;

  beforeEach(() => {
    db = new DatabaseSync(":memory:");
    db.exec(AI_BUDGET_SCHEMA);
  });

  afterEach(() => {
    db.close();
  });

  it("uses WITHOUT ROWID for daily usage", () => {
    const table = db.prepare(
      `SELECT wr
       FROM pragma_table_list
       WHERE name = ?`
    ).get("ai_daily_usage");

    expect(table?.wr).toBe(1);
  });

  it("uses WITHOUT ROWID for reservations", () => {
    const table = db.prepare(
      `SELECT wr
       FROM pragma_table_list
       WHERE name = ?`
    ).get("ai_reservations");

    expect(table?.wr).toBe(1);
  });

  it("preserves unique daily task identity", () => {
    const insert = db.prepare(
      `INSERT INTO ai_daily_usage (
         day_start,
         task
       ) VALUES (?, ?)`
    );

    insert.run(0, "commentary");

    expect(() =>
      insert.run(0, "commentary")
    ).toThrow();
  });

  it("preserves unique reservation identity", () => {
    const insert = db.prepare(
      `INSERT INTO ai_reservations (
         id,
         day_start,
         task,
         reserved_units,
         created_at
       ) VALUES (?, ?, ?, ?, ?)`
    );

    insert.run(
      "reservation-1",
      0,
      "commentary",
      2_000_000,
      1000
    );

    expect(() =>
      insert.run(
        "reservation-1",
        0,
        "commentary",
        2_000_000,
        1000
      )
    ).toThrow();
  });

  it("preserves nonnegative usage constraints", () => {
    expect(() =>
      db.prepare(
        `INSERT INTO ai_daily_usage (
           day_start,
           task,
           consumed_units
         ) VALUES (?, ?, ?)`
      ).run(0, "commentary", -1)
    ).toThrow();
  });

  it("preserves valid task constraints", () => {
    expect(() =>
      db.prepare(
        `INSERT INTO ai_daily_usage (
           day_start,
           task
         ) VALUES (?, ?)`
      ).run(0, "invalid-task")
    ).toThrow();
  });

  it("supports repeated schema initialization", () => {
    expect(() =>
      db.exec(AI_BUDGET_SCHEMA)
    ).not.toThrow();
  });
});
