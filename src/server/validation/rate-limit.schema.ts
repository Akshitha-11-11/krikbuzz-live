import { z } from "zod";

export const rateLimitSchema = z.object({
  operation: z.enum([
    "login",
    "login-account",
    "signup",
    "provision-admin"
  ]),

  clientKey: z.string()
    .min(1)
    .max(128)

}).strict();