import type {
  ReplayBudgetRecord,
  ReplayBudgetResult,
} from "../types/replay-budget";

import type {
  TransactionRunner,
} from "./transaction";

import {
  DAILY_REPLAY_ROW_BUDGET,
  UTC_DAY_MS,
  getUtcDayStart,
  getReplayRetryAfter,
  calculateReplayReservation,
} from "../services/cricket/replay-budget.config";

export class ReplayBudgetRepository {
  constructor(
    private readonly sql: SqlStorage,
    private readonly transaction: TransactionRunner,
    private readonly dailyBudget: number =
      DAILY_REPLAY_ROW_BUDGET
  ) {
    if (
      !Number.isSafeInteger(dailyBudget) ||
      dailyBudget <= 0
    ) {
      throw new Error("Invalid daily replay budget");
    }
  }

  private getRecord(): ReplayBudgetRecord | null {
    const rows = this.sql
      .exec<ReplayBudgetRecord>(
        `SELECT id, day_start, reserved_rows
         FROM replay_budget
         WHERE id = ?`,
        "global"
      )
      .toArray();

    return rows[0] ?? null;
  }

  reserve(
    deliveries: number,
    now: number = Date.now()
  ): ReplayBudgetResult {
    if (!Number.isSafeInteger(now) || now < 0) {
      throw new Error("Invalid reservation timestamp");
    }

    const requestedRows =
  calculateReplayReservation(deliveries);

    const dayStart = getUtcDayStart(now);
    const resetAt = dayStart + UTC_DAY_MS;

    return this.transaction(() => {
      const record = this.getRecord();

      if (record && record.day_start > dayStart) {
        throw new Error("Replay budget clock moved backwards");
      }

      const usedRows =
        record?.day_start === dayStart
          ? record.reserved_rows
          : 0;

      const remainingRows = Math.max(
        0,
        this.dailyBudget - usedRows
      );

      // Reject requests exceeding the available budget.
      if (requestedRows > remainingRows) {
        return {
          allowed: false,
          requestedRows,
          usedRows,
          remainingRows,
          retryAfter: getReplayRetryAfter(now),
          resetAt,
        };
      }

      const updatedRows = usedRows + requestedRows;

      // Avoid unnecessary writes for empty replays.
      if (requestedRows > 0) {
        this.sql.exec(
          `INSERT INTO replay_budget (
             id,
             day_start,
             reserved_rows
           )
           VALUES (?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET
             day_start = excluded.day_start,
             reserved_rows = excluded.reserved_rows`,
          "global",
          dayStart,
          updatedRows
        );
      }

      return {
        allowed: true,
        requestedRows,
        usedRows: updatedRows,
        remainingRows: Math.max(
          0,
          this.dailyBudget - updatedRows
        ),
        retryAfter: 0,
        resetAt,
      };
    });
  }
}