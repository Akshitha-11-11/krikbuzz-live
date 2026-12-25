
import {
  describe,
  it,
  expect,
  vi,
  afterEach,
} from "vitest";

import {
  CloudflareAIProvider,
  extractAIText,
  extractAIUsage,
  classifyAIError,
  withAITimeout,
} from "../src/server/services/ai/providers/cloudflare.provider";

import {
  AI_MODELS,
  AI_TASK_CONFIG,
} from "../src/server/services/ai/ai.config";

import {
  AIError,
  isAIError,
} from "../src/server/services/ai/ai.errors";

import type {
  AIRequest,
} from "../src/server/services/ai/ai.types";

function createRequest(
  overrides: Partial<AIRequest> = {}
): AIRequest {
  return {
    task: "commentary",
    messages: [
      {
        role: "system",
        content: "Generate factual commentary.",
      },
      {
        role: "user",
        content: "Arjun Varma scored four runs.",
      },
    ],
    ...overrides,
  };
}

function createMockProvider(
  response: unknown = {
    response: "Four runs for Arjun Varma.",
  }
) {
  const run = vi.fn().mockResolvedValue(response);

  const binding = {
    run,
  } as unknown as Env["AI"];

  return {
    run,
    provider: new CloudflareAIProvider(binding),
  };
}

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("AI text extraction", () => {
  it("extracts native Workers AI text", () => {
    expect(
      extractAIText({
        response: "Four runs.",
      })
    ).toBe("Four runs.");
  });

  it("trims surrounding whitespace", () => {
    expect(
      extractAIText({
        response: "  Four runs. \n",
      })
    ).toBe("Four runs.");
  });

  it("extracts OpenAI-compatible text", () => {
    expect(
      extractAIText({
        choices: [
          {
            message: {
              content: "Wicket!",
            },
          },
        ],
      })
    ).toBe("Wicket!");
  });

  it("prefers native response text", () => {
    expect(
      extractAIText({
        response: "Native response",
        choices: [
          {
            message: {
              content: "Alternative response",
            },
          },
        ],
      })
    ).toBe("Native response");
  });

  it("uses choices when native text is empty", () => {
    expect(
      extractAIText({
        response: " ",
        choices: [
          {
            message: {
              content: "Valid response",
            },
          },
        ],
      })
    ).toBe("Valid response");
  });

  it.each([
    null,
    undefined,
    123,
    "plain string",
    [],
    {},
    { response: "" },
    { response: "   " },
    { response: 123 },
    { choices: [] },
    { choices: [null] },
    { choices: [{ message: {} }] },
  ])("rejects invalid response %#", raw => {
    expect(() => extractAIText(raw))
      .toThrow(AIError);
  });
});

describe("AI usage extraction", () => {
  it("extracts standard usage metrics", () => {
    expect(
      extractAIUsage({
        usage: {
          prompt_tokens: 100,
          completion_tokens: 50,
          total_tokens: 150,
          neurons: 0.75,
        },
      })
    ).toEqual({
      inputTokens: 100,
      outputTokens: 50,
      totalTokens: 150,
      neurons: 0.75,
    });
  });

  it("supports alternative token field names", () => {
    expect(
      extractAIUsage({
        usage: {
          input_tokens: 80,
          output_tokens: 20,
        },
      })
    ).toEqual({
      inputTokens: 80,
      outputTokens: 20,
      totalTokens: 100,
      neurons: null,
    });
  });

  it("calculates missing total tokens", () => {
    expect(
      extractAIUsage({
        usage: {
          prompt_tokens: 40,
          completion_tokens: 10,
        },
      }).totalTokens
    ).toBe(50);
  });

  it("supports top-level neuron usage", () => {
    expect(
      extractAIUsage({
        neurons: 1.25,
      }).neurons
    ).toBe(1.25);
  });

  it("preserves valid zero values", () => {
    expect(
      extractAIUsage({
        usage: {
          prompt_tokens: 0,
          completion_tokens: 0,
          total_tokens: 0,
          neurons: 0,
        },
      })
    ).toEqual({
      inputTokens: 0,
      outputTokens: 0,
      totalTokens: 0,
      neurons: 0,
    });
  });

  it("returns null for unavailable metrics", () => {
    expect(extractAIUsage({})).toEqual({
      inputTokens: null,
      outputTokens: null,
      totalTokens: null,
      neurons: null,
    });
  });

  it("rejects invalid numeric metrics", () => {
    expect(
      extractAIUsage({
        usage: {
          prompt_tokens: -10,
          completion_tokens: "20",
          total_tokens: Infinity,
          neurons: NaN,
        },
      })
    ).toEqual({
      inputTokens: null,
      outputTokens: null,
      totalTokens: null,
      neurons: null,
    });
  });

  it("does not calculate incomplete totals", () => {
    expect(
      extractAIUsage({
        usage: {
          prompt_tokens: 100,
        },
      }).totalTokens
    ).toBeNull();
  });

  it("handles null responses safely", () => {
    expect(extractAIUsage(null)).toEqual({
      inputTokens: null,
      outputTokens: null,
      totalTokens: null,
      neurons: null,
    });
  });
});

describe("AI error classification", () => {
  it("preserves existing AI errors", () => {
    const error = new AIError(
      "TIMEOUT",
      "Timed out",
      true
    );

    expect(classifyAIError(error)).toBe(error);
  });

  it("recognizes AI errors", () => {
    expect(
      isAIError(
        new AIError(
          "INVALID_REQUEST",
          "Invalid request"
        )
      )
    ).toBe(true);

    expect(isAIError(new Error("Other"))).toBe(false);
  });

  it.each([
    "Daily quota exceeded",
    "Daily limit reached",
    "Neuron limit exceeded",
  ])("recognizes quota errors: %s", message => {
    const error = classifyAIError(
      new Error(message)
    );

    expect(error.code).toBe("QUOTA_EXCEEDED");
    expect(error.retryable).toBe(false);
  });

  it("recognizes rate limiting by status", () => {
    const error = classifyAIError({
      status: 429,
    });

    expect(error.code).toBe("RATE_LIMITED");
    expect(error.retryable).toBe(false);
  });

  it("recognizes rate limiting by message", () => {
    expect(
      classifyAIError(
        new Error("Rate limit reached")
      ).code
    ).toBe("RATE_LIMITED");
  });

  it("recognizes timeout errors", () => {
    const error = classifyAIError(
      new Error("Request timed out")
    );

    expect(error.code).toBe("TIMEOUT");
    expect(error.retryable).toBe(true);
  });

  it("recognizes HTTP timeout status", () => {
    expect(
      classifyAIError({
        statusCode: 408,
      }).code
    ).toBe("TIMEOUT");
  });

  it("recognizes unavailable models", () => {
    expect(
      classifyAIError({
        status: 404,
      }).code
    ).toBe("MODEL_UNAVAILABLE");
  });

  it("recognizes missing model messages", () => {
    expect(
      classifyAIError(
        new Error("Model not found")
      ).code
    ).toBe("MODEL_UNAVAILABLE");
  });

  it.each([400, 422])(
    "recognizes invalid request status %i",
    status => {
      const error = classifyAIError({ status });

      expect(error.code).toBe("INVALID_REQUEST");
      expect(error.retryable).toBe(false);
    }
  );

  it.each([500, 502, 503, 504])(
    "recognizes transient provider status %i",
    status => {
      const error = classifyAIError({ status });

      expect(error.code).toBe("PROVIDER_ERROR");
      expect(error.retryable).toBe(true);
    }
  );

  it("does not expose raw provider messages", () => {
    const error = classifyAIError(
      new Error("Internal confidential details")
    );

    expect(error.message).toBe(
      "AI provider request failed"
    );

    expect(error.retryable).toBe(false);
  });

  it("handles unknown errors safely", () => {
    expect(
      classifyAIError(null).code
    ).toBe("PROVIDER_ERROR");
  });
});

describe("AI timeout handling", () => {
  it("returns successful operation results", async () => {
    await expect(
      withAITimeout(
        Promise.resolve("success"),
        100
      )
    ).resolves.toBe("success");
  });

  it("preserves operation failures", async () => {
    await expect(
      withAITimeout(
        Promise.reject(new Error("failed")),
        100
      )
    ).rejects.toThrow("failed");
  });

  it("rejects operations exceeding the timeout", async () => {
    vi.useFakeTimers();

    const operation = new Promise<string>(
      () => {}
    );

    const result = withAITimeout(
      operation,
      100
    );

    const assertion = expect(result)
      .rejects.toMatchObject({
        code: "TIMEOUT",
        retryable: true,
      });

    await vi.advanceTimersByTimeAsync(101);

    await assertion;
  });

  it("clears timers after successful execution", async () => {
    vi.useFakeTimers();

    await withAITimeout(
      Promise.resolve("success"),
      100
    );

    expect(vi.getTimerCount()).toBe(0);
  });

  it("clears timers after failed execution", async () => {
    vi.useFakeTimers();

    await expect(
      withAITimeout(
        Promise.reject(new Error("failed")),
        100
      )
    ).rejects.toThrow("failed");

    expect(vi.getTimerCount()).toBe(0);
  });
});

describe("Cloudflare AI provider", () => {
  it("uses the configured primary model", async () => {
    const { run, provider } = createMockProvider();

    const request = createRequest();

    await provider.generate(request);

    expect(run).toHaveBeenCalledExactlyOnceWith(
      AI_MODELS.primary,
      {
        messages: request.messages,
        max_tokens:
          AI_TASK_CONFIG.commentary.maxTokens,
        temperature:
          AI_TASK_CONFIG.commentary.temperature,
      }
    );
  });

  it("normalizes successful responses", async () => {
    const { provider } = createMockProvider({
      response: " Four runs. ",
      usage: {
        prompt_tokens: 100,
        completion_tokens: 20,
        neurons: 0.8,
      },
    });

    const result = await provider.generate(
      createRequest()
    );

    expect(result).toMatchObject({
      text: "Four runs.",
      model: AI_MODELS.primary,
      provider: "cloudflare-workers-ai",
      usage: {
        inputTokens: 100,
        outputTokens: 20,
        totalTokens: 120,
        neurons: 0.8,
      },
    });

    expect(result.durationMs)
      .toBeGreaterThanOrEqual(0);
  });

  it("supports task-specific defaults", async () => {
    const { run, provider } = createMockProvider();

    await provider.generate(
      createRequest({
        task: "moderation",
      })
    );

    expect(run).toHaveBeenCalledWith(
      AI_MODELS.primary,
      expect.objectContaining({
        max_tokens: 64,
        temperature: 0,
      })
    );
  });

  it("supports valid parameter overrides", async () => {
    const { run, provider } = createMockProvider();

    await provider.generate(
      createRequest({
        maxTokens: 100,
        temperature: 0.2,
      })
    );

    expect(run).toHaveBeenCalledWith(
      AI_MODELS.primary,
      expect.objectContaining({
        max_tokens: 100,
        temperature: 0.2,
      })
    );
  });

  it("rejects empty message arrays", async () => {
    const { run, provider } = createMockProvider();

    await expect(
      provider.generate(
        createRequest({ messages: [] })
      )
    ).rejects.toMatchObject({
      code: "INVALID_REQUEST",
    });

    expect(run).not.toHaveBeenCalled();
  });

  it("rejects blank message content", async () => {
    const { run, provider } = createMockProvider();

    await expect(
      provider.generate(
        createRequest({
          messages: [
            {
              role: "user",
              content: " ",
            },
          ],
        })
      )
    ).rejects.toMatchObject({
      code: "INVALID_REQUEST",
    });

    expect(run).not.toHaveBeenCalled();
  });

  it.each([0, -1, 1.5, 257, Infinity, NaN])(
    "rejects invalid maxTokens: %s",
    async maxTokens => {
      const { run, provider } = createMockProvider();

      await expect(
        provider.generate(
          createRequest({ maxTokens })
        )
      ).rejects.toMatchObject({
        code: "INVALID_REQUEST",
      });

      expect(run).not.toHaveBeenCalled();
    }
  );

  it.each([-0.1, 1.1, Infinity, NaN])(
    "rejects invalid temperature: %s",
    async temperature => {
      const { run, provider } = createMockProvider();

      await expect(
        provider.generate(
          createRequest({ temperature })
        )
      ).rejects.toMatchObject({
        code: "INVALID_REQUEST",
      });

      expect(run).not.toHaveBeenCalled();
    }
  );

  it("rejects malformed AI responses", async () => {
    const { provider } = createMockProvider({});

    await expect(
      provider.generate(createRequest())
    ).rejects.toMatchObject({
      code: "INVALID_RESPONSE",
    });
  });

  it("classifies provider failures", async () => {
    const { run, provider } = createMockProvider();

    run.mockRejectedValue({
      status: 503,
    });

    await expect(
      provider.generate(createRequest())
    ).rejects.toMatchObject({
      code: "PROVIDER_ERROR",
      retryable: true,
    });
  });

  it("does not automatically retry failures", async () => {
    const { run, provider } = createMockProvider();

    run.mockRejectedValue({
      status: 503,
    });

    await expect(
      provider.generate(createRequest())
    ).rejects.toThrow(AIError);

    expect(run).toHaveBeenCalledTimes(1);
  });

  it("does not retry quota failures", async () => {
    const { run, provider } = createMockProvider();

    run.mockRejectedValue(
      new Error("Daily quota exceeded")
    );

    await expect(
      provider.generate(createRequest())
    ).rejects.toMatchObject({
      code: "QUOTA_EXCEEDED",
      retryable: false,
    });

    expect(run).toHaveBeenCalledTimes(1);
  });
});
