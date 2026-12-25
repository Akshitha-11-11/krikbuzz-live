
import { z } from "zod";

export const MAX_CHAT_LENGTH = 280;

export const chatSchema = z.object({
  text: z.string()
    .trim()
    .min(1)
    .max(MAX_CHAT_LENGTH)
    .refine(
      text =>
        !/[\u0000-\u001F\u007F-\u009F\u202A-\u202E\u2066-\u2069]/u
          .test(text),
      "Unsupported control characters"
    ),
}).strict();
