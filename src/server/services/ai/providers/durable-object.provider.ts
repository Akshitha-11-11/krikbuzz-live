
import type { AIProvider } from "./ai-provider";

import type {
  AIRequest,
  AIResponse,
} from "../ai.types";

import {
  AIError,
  type AIErrorCode,
} from "../ai.errors";

const VALID_ERROR_CODES = new Set<string>([
  "INVALID_REQUEST",
  "INVALID_RESPONSE",
  "TIMEOUT",
  "RATE_LIMITED",
  "QUOTA_EXCEEDED",
  "MODEL_UNAVAILABLE",
  "PROVIDER_ERROR",
]);

export class DurableObjectAIProvider
  implements AIProvider {

  readonly name = "cloudflare-workers-ai";

  constructor(
    private readonly namespace: Env["AI_MANAGER"]
  ) {}

  async generate(
    request: AIRequest
  ): Promise<AIResponse> {
    const id = this.namespace.idFromName(
      "global-ai-manager"
    );

    const stub = this.namespace.get(id);

    let response: Response;

    try {
      response = await stub.fetch(
        "https://ai.internal/generate",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(request),
        }
      );
    } catch {
      throw new AIError(
        "PROVIDER_ERROR",
        "AI Manager unavailable",
        true
      );
    }

    let body: unknown;

    try {
      body = await response.json();
    } catch {
      throw new AIError(
        "INVALID_RESPONSE",
        "Invalid AI Manager response"
      );
    }

    if (
      typeof body !== "object" ||
      body === null
    ) {
      throw new AIError(
        "INVALID_RESPONSE",
        "Invalid AI response body"
      );
    }

    const data = body as Record<string, unknown>;

    if (!response.ok) {
      const code =
        typeof data.code === "string" &&
        VALID_ERROR_CODES.has(data.code)
          ? data.code as AIErrorCode
          : "PROVIDER_ERROR";

      throw new AIError(
        code,
        typeof data.error === "string"
          ? data.error
          : "AI request failed",
        data.retryable === true
      );
    }

    if (
      typeof data.text !== "string" ||
      !data.text.trim() ||
      typeof data.model !== "string" ||
      typeof data.provider !== "string" ||
      typeof data.durationMs !== "number" ||
      !Number.isFinite(data.durationMs) ||
      data.durationMs < 0 ||
      typeof data.usage !== "object" ||
      data.usage === null
    ) {
      throw new AIError(
        "INVALID_RESPONSE",
        "Malformed AI response"
      );
    }

    const usage =
      data.usage as Record<string, unknown>;

    for (const key of [
      "inputTokens",
      "outputTokens",
      "totalTokens",
      "neurons",
    ]) {
      const value = usage[key];

      if (
        value !== null &&
        (
          typeof value !== "number" ||
          !Number.isFinite(value) ||
          value < 0
        )
      ) {
        throw new AIError(
          "INVALID_RESPONSE",
          "Invalid AI usage metrics"
        );
      }
    }

    return body as AIResponse;
  }
}
