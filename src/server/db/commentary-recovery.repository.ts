
import type {
  TransactionRunner,
} from "./transaction";

import type {
  CommentaryRecoveryRecord,
  CommentaryRecoveryState,
} from "../types/commentary-recovery";

import {
  COMMENTARY_BATCH_SIZE,
} from "./commentary.config";

import {
  calculateInitialCutoff,
} from "../services/ai/commentary/commentary-recovery.config";

export class CommentaryRecoveryRepository {
  constructor(
    private readonly sql: SqlStorage,
    private readonly transaction:
      TransactionRunner
  ) {}

  private validateSequence(
    sequence: number
  ): void {
    if (
      !Number.isSafeInteger(sequence) ||
      sequence < 0
    ) {
      throw new Error(
        "Invalid recovery sequence"
      );
    }
  }

  private validateTimestamp(
    now: number
  ): void {
    if (
      !Number.isSafeInteger(now) ||
      now < 0
    ) {
      throw new Error(
        "Invalid recovery timestamp"
      );
    }
  }

  getState():
    CommentaryRecoveryState | null {
    const record = this.sql
      .exec<CommentaryRecoveryRecord>(
        `SELECT *
         FROM commentary_recovery
         WHERE id = 'global'`
      )
      .toArray()[0];

    if (!record) {
      return null;
    }

    return {
      initialCutoffSequence:
        record.initial_cutoff_seq,

      fallbackThroughSequence:
        record.fallback_through_seq,

      createdAt:
        record.created_at,

      updatedAt:
        record.updated_at,
    };
  }

  initialize(
    latestSequence: number,
    now: number = Date.now()
  ): CommentaryRecoveryState {
    this.validateSequence(latestSequence);
    this.validateTimestamp(now);

    return this.transaction(() => {
      const existing = this.getState();

      if (existing) {
        return existing;
      }

      const cutoff =
        calculateInitialCutoff(
          latestSequence
        );

      this.sql.exec(
        `INSERT INTO commentary_recovery (
           id,
           initial_cutoff_seq,
           fallback_through_seq,
           created_at,
           updated_at
         )
         VALUES ('global', ?, ?, ?, ?)`,
        cutoff,
        cutoff,
        now,
        now
      );

      const state = this.getState();

      if (!state) {
        throw new Error(
          "Recovery initialization failed"
        );
      }

      return state;
    });
  }

  advanceFallbackThrough(
    sequence: number,
    latestSequence: number,
    now: number = Date.now()
  ): CommentaryRecoveryState {
    this.validateSequence(sequence);
    this.validateSequence(latestSequence);
    this.validateTimestamp(now);

    if (sequence > latestSequence) {
      throw new Error(
        "Recovery cutoff exceeds match history"
      );
    }

    if (
      sequence %
        COMMENTARY_BATCH_SIZE !== 0
    ) {
      throw new Error(
        "Recovery cutoff must be batch aligned"
      );
    }

    return this.transaction(() => {
      const current = this.getState();

      if (!current) {
        throw new Error(
          "Recovery state not initialized"
        );
      }

      if (
        sequence <
        current.fallbackThroughSequence
      ) {
        throw new Error(
          "Recovery cutoff cannot move backward"
        );
      }

      if (now < current.updatedAt) {
        throw new Error(
          "Recovery timestamp cannot move backward"
        );
      }

      if (
        sequence ===
        current.fallbackThroughSequence
      ) {
        return current;
      }

      this.sql.exec(
        `UPDATE commentary_recovery
         SET
           fallback_through_seq = ?,
           updated_at = ?
         WHERE id = 'global'`,
        sequence,
        now
      );

      const updated = this.getState();

      if (!updated) {
        throw new Error(
          "Recovery update failed"
        );
      }

      return updated;
    });
  }

  isHistorical(
    sequence: number
  ): boolean {
    this.validateSequence(sequence);

    if (sequence === 0) {
      return false;
    }

    const state = this.getState();

    return (
      state !== null &&
      sequence <=
        state.fallbackThroughSequence
    );
  }
}
