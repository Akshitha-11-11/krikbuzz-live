
import type { TransactionRunner } from "./transaction";

import type {
  AIDailyUsageRecord,
  AIReservationRecord,
  AIReservationResult,
  AIBudgetSnapshot,
} from "../types/ai-budget";

import type {
  AITask,
} from "../services/ai/ai.config";

import {
  AI_BUDGET_CONFIG,
  AI_TASK_BUDGETS,
  AI_TASK_RESERVATIONS,
  neuronsToUnits,
  getAIBudgetDayStart,
  getAIBudgetResetAt,
} from "../services/ai/ai-budget.config";

export class AIBudgetRepository {
  constructor(
    private readonly sql: SqlStorage,
    private readonly transaction: TransactionRunner
  ) {}

  private validateTask(task: AITask): void {
    if (
      !Object.hasOwn(AI_TASK_BUDGETS, task)
    ) {
      throw new Error("Invalid AI task");
    }
  }

  private getDailyUsage(
    dayStart: number,
    task: AITask
  ): AIDailyUsageRecord | null {
    return (
      this.sql
        .exec<AIDailyUsageRecord>(
          `SELECT *
           FROM ai_daily_usage
           WHERE day_start = ?
             AND task = ?`,
          dayStart,
          task
        )
        .toArray()[0] ?? null
    );
  }

  getReservation(
    id: string
  ): AIReservationRecord | null {
    return (
      this.sql
        .exec<AIReservationRecord>(
          `SELECT *
           FROM ai_reservations
           WHERE id = ?`,
          id
        )
        .toArray()[0] ?? null
    );
  }

  getSnapshot(
    now: number = Date.now()
  ): AIBudgetSnapshot {
    const dayStart =
      getAIBudgetDayStart(now);

    const tasks = this.sql
      .exec<AIDailyUsageRecord>(
        `SELECT *
         FROM ai_daily_usage
         WHERE day_start = ?
         ORDER BY task`,
        dayStart
      )
      .toArray();

    const consumedUnits = tasks.reduce(
      (total, task) =>
        total + task.consumed_units,
      0
    );

    const reservedUnits = tasks.reduce(
      (total, task) =>
        total + task.reserved_units,
      0
    );

    const globalLimit = neuronsToUnits(
      AI_BUDGET_CONFIG.dailyApplicationLimit
    );

    return {
      dayStart,
      resetAt: getAIBudgetResetAt(now),
      consumedUnits,
      reservedUnits,
      remainingUnits: Math.max(
        0,
        globalLimit -
          consumedUnits -
          reservedUnits
      ),
      tasks,
    };
  }

  reserve(
    task: AITask,
    now: number = Date.now()
  ): AIReservationResult {
    this.validateTask(task);

    const dayStart =
      getAIBudgetDayStart(now);

    const resetAt =
      getAIBudgetResetAt(now);

    const requestedUnits = neuronsToUnits(
      AI_TASK_RESERVATIONS[task]
    );

    const taskLimit = neuronsToUnits(
      AI_TASK_BUDGETS[task]
    );

    return this.transaction(
      (): AIReservationResult => {
        const snapshot =
          this.getSnapshot(now);

        const taskUsage =
          this.getDailyUsage(dayStart, task);

        const taskUsed =
          (taskUsage?.consumed_units ?? 0) +
          (taskUsage?.reserved_units ?? 0);

        if (
          requestedUnits >
          snapshot.remainingUnits
        ) {
          return {
            allowed: false,
            reason: "GLOBAL_BUDGET_EXCEEDED",
            resetAt,
          };
        }

        if (
          taskUsed + requestedUnits >
          taskLimit
        ) {
          return {
            allowed: false,
            reason: "TASK_BUDGET_EXCEEDED",
            resetAt,
          };
        }

        const reservationId =
          crypto.randomUUID();

        this.sql.exec(
          `INSERT INTO ai_daily_usage (
             day_start,
             task,
             consumed_units,
             reserved_units,
             request_count
           )
           VALUES (?, ?, 0, ?, 1)
           ON CONFLICT(day_start, task)
           DO UPDATE SET
             reserved_units =
               reserved_units +
               excluded.reserved_units,
             request_count =
               request_count + 1`,
          dayStart,
          task,
          requestedUnits
        );

        this.sql.exec(
          `INSERT INTO ai_reservations (
             id,
             day_start,
             task,
             reserved_units,
             status,
             created_at
           )
           VALUES (?, ?, ?, ?, 'pending', ?)`,
          reservationId,
          dayStart,
          task,
          requestedUnits,
          now
        );

        return {
          allowed: true,
          reservationId,
          reservedUnits: requestedUnits,
          resetAt,
        };
      }
    );
  }

  reconcile(
    reservationId: string,
    actualNeurons: number | null,
    now: number = Date.now()
  ): boolean {
    if (
      !Number.isSafeInteger(now) ||
      now < 0
    ) {
      throw new Error(
        "Invalid reconciliation timestamp"
      );
    }

    const actualUnits =
      actualNeurons === null
        ? null
        : neuronsToUnits(actualNeurons);

    return this.transaction(() => {
      const reservation =
        this.getReservation(reservationId);

      if (!reservation) {
        throw new Error(
          "Unknown AI reservation"
        );
      }

      // Prevent duplicate charging.
      if (reservation.status !== "pending") {
        return false;
      }

      if (now < reservation.created_at) {
        throw new Error(
          "Invalid reconciliation timestamp"
        );
      }

      const chargedUnits =
        actualUnits ??
        reservation.reserved_units;

      const status =
        actualUnits === null
          ? "unknown"
          : "settled";

      const usage = this.getDailyUsage(
        reservation.day_start,
        reservation.task
      );

      if (
        !usage ||
        usage.reserved_units <
          reservation.reserved_units
      ) {
        throw new Error(
          "Inconsistent AI budget state"
        );
      }

      this.sql.exec(
        `UPDATE ai_daily_usage
         SET
           reserved_units =
             reserved_units - ?,
           consumed_units =
             consumed_units + ?
         WHERE day_start = ?
           AND task = ?`,
        reservation.reserved_units,
        chargedUnits,
        reservation.day_start,
        reservation.task
      );

      this.sql.exec(
        `UPDATE ai_reservations
         SET
           actual_units = ?,
           status = ?,
           settled_at = ?
         WHERE id = ?
           AND status = 'pending'`,
        actualUnits,
        status,
        now,
        reservationId
      );

      return true;
    });
  }
}
