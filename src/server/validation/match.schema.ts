import { z } from "zod";
import {
  MAX_REPLAY_PAGE_SIZE,
} from "../services/cricket/replay-budget.config";

export const matchIdSchema = z.literal("demo");

export const sinceSchema = z
  .string()
  .regex(/^\d+$/)
  .transform(Number)
  .pipe(
    z.number()
      .int()
      .nonnegative()
      .max(Number.MAX_SAFE_INTEGER)
  );
export const replayLimitSchema = z
  .string()
  .regex(/^\d+$/)
  .transform(Number)
  .pipe(
    z.number()
      .int()
      .min(1)
      .max(MAX_REPLAY_PAGE_SIZE)
  )
  .optional();