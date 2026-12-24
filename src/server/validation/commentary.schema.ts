
import { z } from "zod";

import {
  COMMENTARY_BATCH_SIZE,
  MAX_COMMENTARY_LENGTH,
  getCommentaryBatchStart,
} from "../db/commentary.config";

export const commentaryEntrySchema = z
  .object({
    seq: z.number()
      .int()
      .positive()
      .max(Number.MAX_SAFE_INTEGER),

    text: z.string()
      .trim()
      .min(1)
      .max(MAX_COMMENTARY_LENGTH)
      .refine(
        (text) => !/[\r\n]/.test(text),
        "Commentary must be a single line"
      ),

    status: z.enum(["ready", "fallback"]),
  })
  .strict();

export const commentaryBatchSchema = z
  .object({
    firstSeq: z.number()
      .int()
      .positive()
      .max(Number.MAX_SAFE_INTEGER),

    lastSeq: z.number()
      .int()
      .positive()
      .max(Number.MAX_SAFE_INTEGER),

    entries: z.array(commentaryEntrySchema)
      .min(1)
      .max(COMMENTARY_BATCH_SIZE),

    createdAt: z.number()
      .int()
      .nonnegative()
      .max(Number.MAX_SAFE_INTEGER),
  })
  .strict()
  .superRefine((batch, ctx) => {
    if (
      getCommentaryBatchStart(batch.firstSeq) !==
      batch.firstSeq
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["firstSeq"],
        message: "Invalid batch start sequence",
      });
    }

    if (
      batch.lastSeq < batch.firstSeq ||
      batch.lastSeq - batch.firstSeq >=
        COMMENTARY_BATCH_SIZE
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["lastSeq"],
        message: "Invalid batch sequence range",
      });
    }

    const sequences = new Set<number>();

    for (const entry of batch.entries) {
      if (
        entry.seq < batch.firstSeq ||
        entry.seq > batch.lastSeq
      ) {
        ctx.addIssue({
          code: "custom",
          path: ["entries"],
          message: "Entry outside batch range",
        });
      }

      if (sequences.has(entry.seq)) {
        ctx.addIssue({
          code: "custom",
          path: ["entries"],
          message: "Duplicate commentary sequence",
        });
      }

      sequences.add(entry.seq);
    }

    if (
      batch.entries.length !==
      batch.lastSeq - batch.firstSeq + 1
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["entries"],
        message: "Incomplete commentary sequence range",
      });
    }
  });
