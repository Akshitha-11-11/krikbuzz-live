
import { describe, it, expect } from "vitest";

import {
  commentaryEntrySchema,
  commentaryBatchSchema,
} from "../src/server/validation/commentary.schema";

import {
  toCommentaryBatchRecord,
  fromCommentaryBatchRecord,
} from "../src/server/db/commentary.mapper";

import type {
  CommentaryBatch,
} from "../src/server/types/commentary";

function createBatch(): CommentaryBatch {
  return {
    firstSeq: 1,
    lastSeq: 8,
    createdAt: 1000,

    entries: Array.from(
      { length: 8 },
      (_, index) => ({
        seq: index + 1,
        text: `Delivery ${index + 1} commentary.`,
        status: "ready",
      })
    ),
  };
}

describe("Commentary entry validation", () => {
  it("accepts valid commentary", () => {
    expect(
      commentaryEntrySchema.safeParse({
        seq: 1,
        text: "Four runs scored.",
        status: "ready",
      }).success
    ).toBe(true);
  });

  it("accepts fallback commentary", () => {
    expect(
      commentaryEntrySchema.safeParse({
        seq: 1,
        text: "Dot ball.",
        status: "fallback",
      }).success
    ).toBe(true);
  });

  it.each(["", "   ", "a".repeat(281), "Line 1\nLine 2"])(
    "rejects invalid commentary text",
    (text) => {
      expect(
        commentaryEntrySchema.safeParse({
          seq: 1,
          text,
          status: "ready",
        }).success
      ).toBe(false);
    }
  );

  it("rejects pending commentary", () => {
    expect(
      commentaryEntrySchema.safeParse({
        seq: 1,
        text: "Dot ball.",
        status: "pending",
      }).success
    ).toBe(false);
  });

  it.each([0, -1, 1.5])(
    "rejects invalid sequence %s",
    (seq) => {
      expect(
        commentaryEntrySchema.safeParse({
          seq,
          text: "Dot ball.",
          status: "ready",
        }).success
      ).toBe(false);
    }
  );
});

describe("Commentary batch validation", () => {
  it("accepts a complete batch", () => {
    expect(
      commentaryBatchSchema.safeParse(
        createBatch()
      ).success
    ).toBe(true);
  });

  it("accepts a partial batch", () => {
    const batch = createBatch();

    batch.lastSeq = 3;
    batch.entries = batch.entries.slice(0, 3);

    expect(
      commentaryBatchSchema.safeParse(batch).success
    ).toBe(true);
  });

  it("rejects duplicate sequences", () => {
    const batch = createBatch();

    batch.entries[1].seq = 1;

    expect(
      commentaryBatchSchema.safeParse(batch).success
    ).toBe(false);
  });

  it("rejects missing sequences", () => {
    const batch = createBatch();

    batch.entries.splice(3, 1);

    expect(
      commentaryBatchSchema.safeParse(batch).success
    ).toBe(false);
  });

  it("rejects entries outside the batch range", () => {
    const batch = createBatch();

    batch.entries[7].seq = 9;

    expect(
      commentaryBatchSchema.safeParse(batch).success
    ).toBe(false);
  });

  it("rejects a misaligned batch start", () => {
    const batch = createBatch();

    batch.firstSeq = 2;

    expect(
      commentaryBatchSchema.safeParse(batch).success
    ).toBe(false);
  });

  it("rejects batches larger than eight", () => {
    const batch = createBatch();

    batch.lastSeq = 9;

    batch.entries.push({
      seq: 9,
      text: "Single scored.",
      status: "ready",
    });

    expect(
      commentaryBatchSchema.safeParse(batch).success
    ).toBe(false);
  });

  it("rejects empty batches", () => {
    const batch = createBatch();

    batch.entries = [];

    expect(
      commentaryBatchSchema.safeParse(batch).success
    ).toBe(false);
  });

  it("rejects negative timestamps", () => {
    const batch = createBatch();

    batch.createdAt = -1;

    expect(
      commentaryBatchSchema.safeParse(batch).success
    ).toBe(false);
  });
});

describe("Commentary database mapper", () => {
  it("serializes commentary into a database record", () => {
    const record = toCommentaryBatchRecord(
      createBatch()
    );

    expect(record.first_seq).toBe(1);
    expect(record.last_seq).toBe(8);
    expect(record.created_at).toBe(1000);

    expect(
      Object.keys(JSON.parse(record.entries_json))
    ).toHaveLength(8);
  });

  it("restores the original batch", () => {
    const original = createBatch();

    const record =
      toCommentaryBatchRecord(original);

    expect(
      fromCommentaryBatchRecord(record)
    ).toEqual(original);
  });

  it("preserves fallback status", () => {
    const batch = createBatch();

    batch.entries[0].status = "fallback";

    const restored = fromCommentaryBatchRecord(
      toCommentaryBatchRecord(batch)
    );

    expect(restored.entries[0].status).toBe(
      "fallback"
    );
  });

  it("rejects malformed stored JSON", () => {
    const record = toCommentaryBatchRecord(
      createBatch()
    );

    record.entries_json = "{invalid";

    expect(() =>
      fromCommentaryBatchRecord(record)
    ).toThrow();
  });

  it("rejects invalid stored entry objects", () => {
    const record = toCommentaryBatchRecord(
      createBatch()
    );

    record.entries_json = "[]";

    expect(() =>
      fromCommentaryBatchRecord(record)
    ).toThrow();
  });

  it("rejects mismatched sequence keys", () => {
    const record = toCommentaryBatchRecord(
      createBatch()
    );

    const entries = JSON.parse(record.entries_json);

    entries["1"].seq = 2;

    record.entries_json = JSON.stringify(entries);

    expect(() =>
      fromCommentaryBatchRecord(record)
    ).toThrow("Commentary sequence key mismatch");
  });

  it("rejects inconsistent stored metadata", () => {
    const record = toCommentaryBatchRecord(
      createBatch()
    );

    record.last_seq = 7;

    expect(() =>
      fromCommentaryBatchRecord(record)
    ).toThrow();
  });
});
