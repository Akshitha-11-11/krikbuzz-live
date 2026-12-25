
import { z } from "zod";

export const summaryCycleSchema = z.string()
  .regex(/^[1-9]\d*$/)
  .transform(Number)
  .pipe(
    z.number()
      .int()
      .positive()
      .max(Number.MAX_SAFE_INTEGER)
  );

export const summaryHighlightSchema = z.object({
  category: z.enum([
    "batting",
    "bowling",
    "scoring",
    "boundaries",
    "milestone",
    "result",
  ]),

  text: z.string()
    .trim()
    .min(1)
    .max(280)
    .refine(
      text =>
        !/[\u0000-\u001F\u007F-\u009F\u202A-\u202E\u2066-\u2069<>]/u
          .test(text),
      "Invalid highlight characters"
    ),
}).strict();

export const summaryCompletionSchema = z.object({
  matchId: z.literal("demo"),

  cycle: z.number()
    .int()
    .positive()
    .max(Number.MAX_SAFE_INTEGER),

  innings: z.union([
    z.literal(1),
    z.literal(2),
  ]),

  highlights: z.array(
    summaryHighlightSchema
  ).length(3),

  status: z.enum([
    "ready",
    "fallback",
  ]),

  model: z.string()
    .trim()
    .min(1)
    .max(200)
    .nullable(),
}).strict().superRefine((value, ctx) => {
  if (
    value.status === "ready" &&
    value.model === null
  ) {
    ctx.addIssue({
      code: "custom",
      path: ["model"],
      message: "AI model is required",
    });
  }

  if (
    value.status === "fallback" &&
    value.model !== null
  ) {
    ctx.addIssue({
      code: "custom",
      path: ["model"],
      message: "Fallback must not claim an AI model",
    });
  }

  const texts = value.highlights.map(
    item => item.text.toLowerCase()
  );

  if (new Set(texts).size !== 3) {
    ctx.addIssue({
      code: "custom",
      path: ["highlights"],
      message: "Duplicate highlights",
    });
  }
});
