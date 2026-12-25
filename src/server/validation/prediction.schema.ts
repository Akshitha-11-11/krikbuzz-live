
import { z } from "zod";

import {
  PREDICTION_BUCKETS,
} from "../services/cricket/constants";

export const predictionSchema = z
  .object({
    innings: z.union([
      z.literal(1),
      z.literal(2),
    ]),

    over: z.number()
      .int()
      .min(1)
      .max(20),

    bucket: z.enum(PREDICTION_BUCKETS),
  })
  .strict();
