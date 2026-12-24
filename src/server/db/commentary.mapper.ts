
import type {
  CommentaryBatch,
  CommentaryBatchRecord,
  CommentaryEntry,
} from "../types/commentary";

import {
  commentaryBatchSchema,
} from "../validation/commentary.schema";

export function toCommentaryBatchRecord(
  batch: CommentaryBatch
): CommentaryBatchRecord {
  const validated =
    commentaryBatchSchema.parse(batch);

  const entries: Record<
    string,
    CommentaryEntry
  > = {};

  for (const entry of validated.entries) {
    entries[String(entry.seq)] = entry;
  }

  return {
    first_seq: validated.firstSeq,
    last_seq: validated.lastSeq,
    entries_json: JSON.stringify(entries),
    created_at: validated.createdAt,
  };
}

export function fromCommentaryBatchRecord(
  record: CommentaryBatchRecord
): CommentaryBatch {
  const parsed = JSON.parse(
    record.entries_json
  );

  if (
    parsed === null ||
    typeof parsed !== "object" ||
    Array.isArray(parsed)
  ) {
    throw new Error(
      "Invalid stored commentary entries"
    );
  }

  const entries: CommentaryEntry[] = [];

  for (const [key, value] of Object.entries(parsed)) {
    const entry = value as CommentaryEntry;

    if (
      !entry ||
      String(entry.seq) !== key
    ) {
      throw new Error(
        "Commentary sequence key mismatch"
      );
    }

    entries.push(entry);
  }

  entries.sort((a, b) => a.seq - b.seq);

  return commentaryBatchSchema.parse({
    firstSeq: record.first_seq,
    lastSeq: record.last_seq,
    entries,
    createdAt: record.created_at,
  });
}
