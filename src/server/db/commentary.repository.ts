import type {
  CommentaryBatch,
  CommentaryBatchRecord,
  CommentaryEntry,
} from "../types/commentary";

import type {
  TransactionRunner,
} from "./transaction";

import {
  COMMENTARY_BATCH_SIZE,
  getCommentaryBatchStart,
} from "./commentary.config";

import {
  toCommentaryBatchRecord,
  fromCommentaryBatchRecord,
} from "./commentary.mapper";
import {
  CommentaryRecoveryRepository,
} from "./commentary-recovery.repository";

import {
  extractCommentaryFacts,
} from "../services/ai/commentary/commentary-facts";

import {
  generateFallbackCommentary,
} from "../services/ai/commentary/commentary-fallback";

import type {
  BallEventRecord,
  StoredBallEvent,
} from "../types/match-record";

import {
  fromBallEventRecord,
} from "./match.mapper";

export class CommentaryRepository {
  constructor(
  private readonly sql: SqlStorage,
  private readonly transaction: TransactionRunner,
  private readonly recovery?: CommentaryRecoveryRepository
) {}

  getLatestCommentarySequence(): number {
  const records = this.sql
    .exec<{ last_seq: number }>(
      `
      SELECT last_seq
      FROM commentary_batches
      ORDER BY first_seq DESC
      LIMIT 1
      `
    )
    .toArray();

  return records[0]?.last_seq ?? 0;
}
getNextCommentarySequence(): number {
  const latestSaved =
    this.getLatestCommentarySequence();

  const historicalCutoff =
    this.recovery?.getState()
      ?.fallbackThroughSequence ?? 0;

  return Math.max(
    latestSaved,
    historicalCutoff
  ) + 1;
}
getProcessedCommentarySequence(): number {
  return this.getNextCommentarySequence() - 1;
}

getPendingDeliveries(): StoredBallEvent[] {
  const nextSequence =
    this.getNextCommentarySequence();

  const firstSeq =
    getCommentaryBatchStart(nextSequence);

  const lastSeq = Math.min(
    firstSeq + COMMENTARY_BATCH_SIZE - 1,
    Number.MAX_SAFE_INTEGER
  );

  const records = this.sql
    .exec<BallEventRecord>(
      `
      SELECT *
      FROM ball_events
      WHERE seq BETWEEN ? AND ?
      ORDER BY seq ASC
      LIMIT ?
      `,
      nextSequence,
      lastSeq,
      COMMENTARY_BATCH_SIZE
    )
    .toArray();

  const deliveries = records.map(
    fromBallEventRecord
  );

  for (let i = 0; i < deliveries.length; i++) {
    if (
      deliveries[i].seq !== nextSequence + i
    ) {
      throw new Error(
        "Pending commentary delivery sequence gap"
      );
    }
  }

  return deliveries;
}


  getBatch(firstSeq: number): CommentaryBatch | null {
    if (
      getCommentaryBatchStart(firstSeq) !== firstSeq
    ) {
      throw new Error("Invalid batch start sequence");
    }

    const records = this.sql
      .exec<CommentaryBatchRecord>(
        `
        SELECT *
        FROM commentary_batches
        WHERE first_seq = ?
        `,
        firstSeq
      )
      .toArray();

    if (records.length === 0) {
      return null;
    }

    return fromCommentaryBatchRecord(records[0]);
  }

  getCommentary(
    sequence: number
  ): CommentaryEntry | null {
    const firstSeq =
      getCommentaryBatchStart(sequence);

    const batch = this.getBatch(firstSeq);

    if (!batch) {
      return null;
    }

    return (
      batch.entries.find(
        (entry) => entry.seq === sequence
      ) ?? null
    );
  }

getCommentaryRange(
  firstSeq: number,
  lastSeq: number
): Map<number, CommentaryEntry> {
  if (
    !Number.isSafeInteger(firstSeq) ||
    !Number.isSafeInteger(lastSeq) ||
    firstSeq < 1 ||
    lastSeq < firstSeq
  ) {
    throw new Error(
      "Invalid commentary sequence range"
    );
  }

  if (lastSeq - firstSeq >= 1000) {
    throw new Error(
      "Commentary range exceeds maximum size"
    );
  }

  const firstBatch =
    getCommentaryBatchStart(firstSeq);

  const lastBatch =
    getCommentaryBatchStart(lastSeq);

  const records = this.sql
    .exec<CommentaryBatchRecord>(
      `
      SELECT *
      FROM commentary_batches
      WHERE first_seq BETWEEN ? AND ?
      ORDER BY first_seq ASC
      `,
      firstBatch,
      lastBatch
    )
    .toArray();

  const commentary = new Map<
    number,
    CommentaryEntry
  >();

  for (const record of records) {
    const batch =
      fromCommentaryBatchRecord(record);

    for (const entry of batch.entries) {
      if (
        entry.seq >= firstSeq &&
        entry.seq <= lastSeq
      ) {
        commentary.set(entry.seq, entry);
      }
    }
  }

  return commentary;
}


enrichDeliveries(
  deliveries: readonly StoredBallEvent[]
): StoredBallEvent[] {
  if (deliveries.length === 0) {
    return [];
  }

  if (deliveries.length > 1000) {
    throw new Error(
      "Too many deliveries to enrich"
    );
  }

  for (
    let index = 1;
    index < deliveries.length;
    index++
  ) {
    if (
      deliveries[index].seq <=
      deliveries[index - 1].seq
    ) {
      throw new Error(
        "Deliveries must be in sequence order"
      );
    }
  }

  const firstSequence =
    deliveries[0].seq;

  const lastSequence =
    deliveries[deliveries.length - 1].seq;

  const commentary =
    this.getCommentaryRange(
      firstSequence,
      lastSequence
    );

  // Read the recovery watermark once
  // for the entire delivery batch.
  const historicalCutoff =
    this.recovery?.getState()
      ?.fallbackThroughSequence ?? 0;

  return deliveries.map((delivery) => {
    const saved =
      commentary.get(delivery.seq);

    // Priority 1: Stored batch commentary.
    if (saved) {
      return {
        ...delivery,
        commentary: saved.text,
        commentaryStatus: saved.status,
      };
    }

    // Priority 2: Existing legacy commentary.
    if (
      delivery.commentaryStatus !==
        "pending" &&
      delivery.commentary
    ) {
      return { ...delivery };
    }

    // Priority 3: Historical fallback.
    if (
      delivery.seq <= historicalCutoff
    ) {
      const facts =
        extractCommentaryFacts(delivery);

      const fallback =
        generateFallbackCommentary(facts);

      return {
        ...delivery,
        commentary: fallback.text,
        commentaryStatus: "fallback",
      };
    }

    // Priority 4: Await live AI processing.
    return { ...delivery };
  });
}




  saveBatch(batch: CommentaryBatch): boolean {
    const record = toCommentaryBatchRecord(batch);

    const validated =
      fromCommentaryBatchRecord(record);

    return this.transaction(() => {
      const existing =
        this.getBatch(validated.firstSeq);
        const latest =
  this.getProcessedCommentarySequence();

if (
  !existing &&
  validated.firstSeq !== latest + 1
) {
  throw new Error(
    "Commentary batches must be consecutive"
  );
}

if (
  existing &&
  validated.lastSeq > existing.lastSeq &&
  existing.lastSeq !== latest
) {
  throw new Error(
    "Cannot extend a historical commentary batch"
  );
}

      if (existing) {
        if (
          validated.lastSeq < existing.lastSeq
        ) {
          throw new Error(
            "Cannot shorten commentary batch"
          );
        }

        for (const oldEntry of existing.entries) {
          const newEntry =
            validated.entries.find(
              (entry) => entry.seq === oldEntry.seq
            );

          if (
            !newEntry ||
            newEntry.text !== oldEntry.text ||
            newEntry.status !== oldEntry.status
          ) {
            throw new Error(
              "Cannot overwrite existing commentary"
            );
          }
        }

        if (
          validated.lastSeq === existing.lastSeq
        ) {
          return false;
        }
      }

      const deliveries = this.sql
        .exec<{ seq: number }>(
          `
          SELECT seq
          FROM ball_events
          WHERE seq BETWEEN ? AND ?
          ORDER BY seq ASC
          `,
          validated.firstSeq,
          validated.lastSeq
        )
        .toArray();

      if (
        deliveries.length !==
        validated.entries.length
      ) {
        throw new Error(
          "Commentary references missing deliveries"
        );
      }

      for (
        let i = 0;
        i < deliveries.length;
        i++
      ) {
        if (
          deliveries[i].seq !==
          validated.entries[i].seq
        ) {
          throw new Error(
            "Commentary delivery sequence mismatch"
          );
        }
      }

      this.sql.exec(
        `
        INSERT INTO commentary_batches (
          first_seq,
          last_seq,
          entries_json,
          created_at
        )
        VALUES (?, ?, ?, ?)

        ON CONFLICT(first_seq) DO UPDATE SET
          last_seq = excluded.last_seq,
          entries_json = excluded.entries_json
        `,
        record.first_seq,
        record.last_seq,
        record.entries_json,
        record.created_at
      );

      return true;
    });
  }
}
