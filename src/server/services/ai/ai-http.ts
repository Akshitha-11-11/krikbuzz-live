
import {
  AIError,
  isAIError,
} from "./ai.errors";

import type {
  AIErrorCode,
} from "./ai.errors";

export function getAIErrorStatus(
  code: AIErrorCode
): number {
  switch (code) {
    case "INVALID_REQUEST":
      return 400;

    case "QUOTA_EXCEEDED":
    case "RATE_LIMITED":
      return 429;

    case "TIMEOUT":
      return 504;

    case "MODEL_UNAVAILABLE":
      return 503;

    case "INVALID_RESPONSE":
    case "PROVIDER_ERROR":
      return 502;

    default:
      return 500;
  }
}

export function createAIErrorResponse(
  error: unknown
): Response {
  const normalized = isAIError(error)
    ? error
    : new AIError(
        "PROVIDER_ERROR",
        "AI execution failed",
        false
      );

  return Response.json(
    {
      error: normalized.message,
      code: normalized.code,
      retryable: normalized.retryable,
    },
    {
      status: getAIErrorStatus(
        normalized.code
      ),
      headers: {
        "Cache-Control": "no-store",
      },
    }
  );
}
