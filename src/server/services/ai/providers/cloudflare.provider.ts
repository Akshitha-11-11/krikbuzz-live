
import {
  AI_CONFIG,
  AI_MODELS,
  AI_TASK_CONFIG,
} from "../ai.config";

import { AIError, isAIError } from "../ai.errors";

import type {
  AIRequest,
  AIResponse,
  AIUsage,
} from "../ai.types";

import type { AIProvider } from "./ai-provider";

type UnknownRecord = Record<string, unknown>;

function asRecord(
  value: unknown
): UnknownRecord | null {
  if (
    typeof value !== "object" ||
    value === null ||
    Array.isArray(value)
  ) {
    return null;
  }

  return value as UnknownRecord;
}

function readNumber(
  value: unknown
): number | null {
  return typeof value === "number" &&
    Number.isFinite(value) &&
    value >= 0
    ? value
    : null;
}

export function extractAIText(
  raw: unknown
): string {
  const response = asRecord(raw);

  if (!response) {
    throw new AIError(
      "INVALID_RESPONSE",
      "Invalid AI response",
      true
    );
  }

  if (
    typeof response.response === "string" &&
    response.response.trim()
  ) {
    return response.response.trim();
  }

  if (Array.isArray(response.choices)) {
    const choice = asRecord(response.choices[0]);
    const message = asRecord(choice?.message);

    if (
      typeof message?.content === "string" &&
      message.content.trim()
    ) {
      return message.content.trim();
    }
  }

  throw new AIError(
    "INVALID_RESPONSE",
    "AI response contains no text",
    true
  );
}

export function extractAIUsage(
  raw: unknown
): AIUsage {
  const response = asRecord(raw);
  const usage = asRecord(response?.usage);

  const inputTokens = readNumber(
    usage?.prompt_tokens ?? usage?.input_tokens
  );

  const outputTokens = readNumber(
    usage?.completion_tokens ?? usage?.output_tokens
  );

  const totalTokens =
    readNumber(usage?.total_tokens) ??
    (
      inputTokens !== null &&
      outputTokens !== null
        ? inputTokens + outputTokens
        : null
    );

  return {
    inputTokens,
    outputTokens,
    totalTokens,
    neurons: readNumber(
      usage?.neurons ?? response?.neurons
    ),
  };
}

export function classifyAIError(
  error: unknown
): AIError {
  if (isAIError(error)) {
    return error;
  }

  const record = asRecord(error);

  const status =
    record?.status ?? record?.statusCode;

  const message =
    error instanceof Error
      ? error.message.toLowerCase()
      : typeof error === "string"
        ? error.toLowerCase()
        : "";

  if (
    message.includes("quota") ||
    message.includes("daily limit") ||
    message.includes("neuron limit")
  ) {
    return new AIError(
      "QUOTA_EXCEEDED",
      "AI quota exceeded"
    );
  }

  if (
    status === 429 ||
    message.includes("rate limit")
  ) {
    return new AIError(
      "RATE_LIMITED",
      "AI provider rate limited"
    );
  }

  if (
    status === 408 ||
    message.includes("timeout") ||
    message.includes("timed out")
  ) {
    return new AIError(
      "TIMEOUT",
      "AI request timed out",
      true
    );
  }

  if (
    status === 404 ||
    message.includes("model not found") ||
    message.includes("model unavailable")
  ) {
    return new AIError(
      "MODEL_UNAVAILABLE",
      "AI model unavailable"
    );
  }

  if (status === 400 || status === 422) {
    return new AIError(
      "INVALID_REQUEST",
      "AI provider rejected the request"
    );
  }

  return new AIError(
    "PROVIDER_ERROR",
    "AI provider request failed",
    typeof status === "number" &&
      status >= 500 &&
      status <= 599
  );
}

export async function withAITimeout<T>(
  operation: Promise<T>,
  timeoutMs: number
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;

  try {
    return await Promise.race([
      operation,

      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          reject(
            new AIError(
              "TIMEOUT",
              "AI request timed out",
              true
            )
          );
        }, timeoutMs);
      }),
    ]);
  } finally {
    if (timer !== undefined) {
      clearTimeout(timer);
    }
  }
}

export class CloudflareAIProvider
  implements AIProvider {
  readonly name = "cloudflare-workers-ai";

  constructor(
    private readonly ai: Env["AI"]
  ) {}

  async generate(
    request: AIRequest
  ): Promise<AIResponse> {
    const config = AI_TASK_CONFIG[request.task];

    if (
      !config ||
      !Array.isArray(request.messages) ||
      request.messages.length === 0 ||
      request.messages.some(
        message =>
          !["system", "user", "assistant"].includes(
            message.role
          ) ||
          typeof message.content !== "string" ||
          !message.content.trim()
      )
    ) {
      throw new AIError(
        "INVALID_REQUEST",
        "Invalid AI request"
      );
    }

    const maxTokens =
      request.maxTokens ?? config.maxTokens;

    const temperature =
      request.temperature ?? config.temperature;

    if (
      !Number.isInteger(maxTokens) ||
      maxTokens < 1 ||
      maxTokens > config.maxTokens ||
      !Number.isFinite(temperature) ||
      temperature < 0 ||
      temperature > 1
    ) {
      throw new AIError(
        "INVALID_REQUEST",
        "Invalid AI generation parameters"
      );
    }

    const startedAt = Date.now();

    try {
      const raw = await withAITimeout(
        this.ai.run(AI_MODELS.primary, {
          messages: request.messages,
          max_tokens: maxTokens,
          temperature,
        }),
        AI_CONFIG.requestTimeoutMs
      );

      return {
        text: extractAIText(raw),
        model: AI_MODELS.primary,
        provider: this.name,
        usage: extractAIUsage(raw),
        durationMs: Date.now() - startedAt,
      };
    } catch (error) {
      throw classifyAIError(error);
    }
  }
}
