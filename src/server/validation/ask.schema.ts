
import { z } from "zod";

export const MAX_QUESTION_LENGTH = 300;

export const askSchema = z.object({
  question: z.string()
    .trim()
    .min(3)
    .max(MAX_QUESTION_LENGTH)
    .refine(
      question =>
        !/[\u0000-\u001F\u007F-\u009F\u202A-\u202E\u2066-\u2069]/u
          .test(question),
      "Unsupported control characters"
    ),
}).strict();
