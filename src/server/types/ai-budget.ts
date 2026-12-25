
import type { AITask } from "../services/ai/ai.config";

export type AIReservationStatus =
  | "pending"
  | "settled"
  | "unknown";

export interface AIDailyUsageRecord
  extends Record<string, SqlStorageValue> {
  day_start: number;
  task: AITask;
  consumed_units: number;
  reserved_units: number;
  request_count: number;
}

export interface AIReservationRecord
  extends Record<string, SqlStorageValue> {
  id: string;
  day_start: number;
  task: AITask;
  reserved_units: number;
  actual_units: number | null;
  status: AIReservationStatus;
  created_at: number;
  settled_at: number | null;
}

export type AIReservationResult =
  | {
      allowed: true;
      reservationId: string;
      reservedUnits: number;
      resetAt: number;
    }
  | {
      allowed: false;
      reason:
        | "TASK_BUDGET_EXCEEDED"
        | "GLOBAL_BUDGET_EXCEEDED";
      resetAt: number;
    };

export interface AIBudgetSnapshot {
  dayStart: number;
  resetAt: number;
  consumedUnits: number;
  reservedUnits: number;
  remainingUnits: number;
  tasks: AIDailyUsageRecord[];
}
