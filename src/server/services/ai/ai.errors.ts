
export type AIErrorCode =
  | "INVALID_REQUEST"
  | "INVALID_RESPONSE"
  | "TIMEOUT"
  | "RATE_LIMITED"
  | "QUOTA_EXCEEDED"
  | "MODEL_UNAVAILABLE"
  | "PROVIDER_ERROR";

export class AIError extends Error {
  constructor(
    public readonly code: AIErrorCode,
    message: string,
    public readonly retryable: boolean = false
  ) {
    super(message);
    this.name = "AIError";
  }
}

export function isAIError(
  error: unknown
): error is AIError {
  return error instanceof AIError;
}
