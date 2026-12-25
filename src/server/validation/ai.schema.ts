
import { z } from "zod";

import {
  AI_TASK_CONFIG,
} from "../services/ai/ai.config";

export const aiTaskSchema = z.enum([
  "commentary",
  "moderation",
  "ask",
  "summary",
]);

export const aiMessageSchema = z
  .object({
    role: z.enum([
      "system",
      "user",
      "assistant",
    ]),

    content: z
      .string()
      .trim()
      .min(1)
      .max(12_000),
  })
  .strict();

export const aiRequestSchema = z
  .object({
    task: aiTaskSchema,

    messages: z
      .array(aiMessageSchema)
      .min(1)
      .max(8),

    maxTokens: z
      .number()
      .int()
      .positive()
      .optional(),

    temperature: z
      .number()
      .min(0)
      .max(1)
      .optional(),
  })
  .strict()
  .superRefine((request, context) => {
    const config =
      AI_TASK_CONFIG[request.task];

    if (
      request.maxTokens !== undefined &&
      request.maxTokens > config.maxTokens
    ) {
      context.addIssue({
        code: "custom",
        path: ["maxTokens"],
        message:
          "Token limit exceeds task allowance",
      });
    }

    const totalCharacters =
      request.messages.reduce(
        (total, message) =>
          total + message.content.length,
        0
      );

    if (totalCharacters > 16_000) {
      context.addIssue({
        code: "custom",
        path: ["messages"],
        message:
          "AI request exceeds input allowance",
      });
    }
  });
