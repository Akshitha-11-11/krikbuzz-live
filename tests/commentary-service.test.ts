
import {
  describe,
  it,
  expect,
  vi,
} from "vitest";

import {
  CommentaryService,
} from "../src/server/services/ai/commentary/commentary.service";

import {
  extractCommentaryFacts,
} from "../src/server/services/ai/commentary/commentary-facts";

import {
  generateFallbackBatch,
} from "../src/server/services/ai/commentary/commentary-fallback";

import {
  buildCommentarySelectionPrompt,
} from "../src/server/services/ai/commentary/commentary-selection";

import {
  AIError,
} from "../src/server/services/ai/ai.errors";

import {
  createDemoMatch,
} from "../src/server/services/cricket/match";

import {
  createDeliveryFixture,
} from "./helpers/cricket";

import type {
  AIProvider,
} from "../src/server/services/ai/providers/ai-provider";

import type {
  AIResponse,
} from "../src/server/services/ai/ai.types";

import type {
  CommentaryFacts,
} from "../src/server/services/ai/commentary/commentary.types";

import type {
  CommentaryMode,
} from "../src/server/services/ai/commentary/commentary-service.types";

function createFacts(
  count = 3,
  firstSeq = 1
): CommentaryFacts[] {
  const match = createDemoMatch();

  const event =
    createDeliveryFixture(match, 4).event;

  const facts = extractCommentaryFacts(event);

  return Array.from(
    { length: count },
    (_, index) => ({
      ...facts,
      seq: firstSeq + index,
    })
  );
}

function createResponse(
  text: string
): AIResponse {
  return {
    text,
    model: "mock-model",
    provider: "mock-provider",

    usage: {
      inputTokens: 100,
      outputTokens: 30,
      totalTokens: 130,
      neurons: 0.5,
    },

    durationMs: 20,
  };
}

function createService(
  text = "1. Four runs for Arjun Varma."
) {
  const generate = vi.fn<AIProvider["generate"]>()
    .mockResolvedValue(
      createResponse(text)
    );

  const provider: AIProvider = {
    name: "mock-provider",
    generate,
  };

  return {
    service: new CommentaryService(provider),
    generate,
  };
}

describe("Text generation mode", () => {
  it("accepts valid AI commentary", async () => {
    const { service } = createService();

    const result = await service.generate(
      createFacts(1),
      { mode: "generation" }
    );

    expect(result.entries).toEqual([
      {
        seq: 1,
        text: "Four runs for Arjun Varma.",
        status: "ready",
      },
    ]);

    expect(result.readyCount).toBe(1);
    expect(result.fallbackCount).toBe(0);
    expect(result.aiAttempted).toBe(true);
  });

  it("generates a complete batch", async () => {
    const response = Array.from(
      { length: 8 },
      (_, index) =>
        `${index + 1}. Four runs for Arjun Varma.`
    ).join("\n");

    const { service, generate } =
      createService(response);

    const result = await service.generate(
      createFacts(8),
      { mode: "generation" }
    );

    expect(result.entries).toHaveLength(8);
    expect(result.readyCount).toBe(8);
    expect(result.fallbackCount).toBe(0);
    expect(generate).toHaveBeenCalledTimes(1);
  });

  it("preserves historical sequence numbers", async () => {
    const { service } = createService();

    const result = await service.generate(
      createFacts(1, 6101),
      { mode: "generation" }
    );

    expect(result.entries[0].seq).toBe(6101);
  });

  it("uses the commentary task", async () => {
    const { service, generate } =
      createService();

    await service.generate(
      createFacts(1),
      { mode: "generation" }
    );

    expect(generate).toHaveBeenCalledWith(
      expect.objectContaining({
        task: "commentary",
      })
    );
  });

  it("returns canonical validated text", async () => {
    const { service } = createService(
      "1. ARJUN VARMA SCORES FOUR!"
    );

    const result = await service.generate(
      createFacts(1),
      { mode: "generation" }
    );

    expect(result.entries[0]).toEqual({
      seq: 1,
      text: "Arjun Varma scores four.",
      status: "ready",
    });
  });

  it("rejects hallucinated commentary", async () => {
    const { service } = createService(
      "1. Four runs through cover."
    );

    const facts = createFacts(1);

    const result = await service.generate(
      facts,
      { mode: "generation" }
    );

    expect(result.entries)
      .toEqual(generateFallbackBatch(facts));

    expect(result.readyCount).toBe(0);
    expect(result.fallbackCount).toBe(1);
  });

  it("handles partial factual failures", async () => {
    const { service } = createService(
      [
        "1. Four runs for Arjun Varma.",
        "2. Six runs for Arjun Varma.",
        "3. Arjun Varma scores four.",
      ].join("\n")
    );

    const result = await service.generate(
      createFacts(3),
      { mode: "generation" }
    );

    expect(
      result.entries.map(entry => entry.status)
    ).toEqual([
      "ready",
      "fallback",
      "ready",
    ]);

    expect(result.readyCount).toBe(2);
    expect(result.fallbackCount).toBe(1);
  });

  it("handles missing response lines", async () => {
    const { service } = createService(
      "1. Four runs for Arjun Varma."
    );

    const result = await service.generate(
      createFacts(3),
      { mode: "generation" }
    );

    expect(result.readyCount).toBe(1);
    expect(result.fallbackCount).toBe(2);
  });

  it("handles duplicate response lines", async () => {
    const { service } = createService(
      [
        "1. Four runs for Arjun Varma.",
        "1. Arjun Varma scores four.",
        "2. Four runs for Arjun Varma.",
      ].join("\n")
    );

    const result = await service.generate(
      createFacts(2),
      { mode: "generation" }
    );

    expect(
      result.entries.map(entry => entry.status)
    ).toEqual(["fallback", "ready"]);
  });

  it("handles an empty AI response", async () => {
    const { service } = createService("");

    const facts = createFacts(3);

    const result = await service.generate(
      facts,
      { mode: "generation" }
    );

    expect(result.entries)
      .toEqual(generateFallbackBatch(facts));

    expect(result.aiAttempted).toBe(true);
  });

  it("restores original delivery ordering", async () => {
    const { service } = createService(
      [
        "3. Four runs for Arjun Varma.",
        "1. Four runs for Arjun Varma.",
        "2. Four runs for Arjun Varma.",
      ].join("\n")
    );

    const result = await service.generate(
      createFacts(3, 100),
      { mode: "generation" }
    );

    expect(
      result.entries.map(entry => entry.seq)
    ).toEqual([100, 101, 102]);

    expect(result.readyCount).toBe(3);
  });
});

describe("Selection mode", () => {
  it("resolves valid AI selections", async () => {
    const facts = createFacts(3);

    const { items } =
      buildCommentarySelectionPrompt(facts);

    const { service } = createService(
      "1. A\n2. B\n3. C"
    );

    const result = await service.generate(
      facts,
      { mode: "selection" }
    );

    expect(result.readyCount).toBe(3);

    expect(result.entries[0].text)
      .toBe(items[0].options[0].text);

    expect(result.entries[1].text)
      .toBe(items[1].options[1].text);

    expect(result.entries[2].text)
      .toBe(items[2].options[2].text);
  });

  it("uses the reduced token limit", async () => {
    const { service, generate } =
      createService("1. A");

    await service.generate(
      createFacts(1),
      { mode: "selection" }
    );

    expect(generate).toHaveBeenCalledWith(
      expect.objectContaining({
        task: "commentary",
        maxTokens: 64,
      })
    );
  });

  it("handles invalid option letters", async () => {
    const { service } = createService(
      "1. A\n2. Z\n3. C"
    );

    const result = await service.generate(
      createFacts(3),
      { mode: "selection" }
    );

    expect(
      result.entries.map(entry => entry.status)
    ).toEqual([
      "ready",
      "fallback",
      "ready",
    ]);
  });

  it("handles missing selections", async () => {
    const { service } = createService(
      "1. A"
    );

    const result = await service.generate(
      createFacts(3),
      { mode: "selection" }
    );

    expect(result.readyCount).toBe(1);
    expect(result.fallbackCount).toBe(2);
  });

  it("handles duplicate selections", async () => {
    const { service } = createService(
      "1. A\n1. B\n2. C"
    );

    const result = await service.generate(
      createFacts(2),
      { mode: "selection" }
    );

    expect(
      result.entries.map(entry => entry.status)
    ).toEqual(["fallback", "ready"]);
  });

  it("rejects unexpected free-text responses", async () => {
    const { service } = createService(
      "1. Four runs through cover."
    );

    const result = await service.generate(
      createFacts(1),
      { mode: "selection" }
    );

    expect(result.readyCount).toBe(0);
    expect(result.fallbackCount).toBe(1);
  });

  it("supports complete eight-delivery batches", async () => {
    const response = Array.from(
      { length: 8 },
      (_, index) => `${index + 1}. A`
    ).join("\n");

    const { service, generate } =
      createService(response);

    const result = await service.generate(
      createFacts(8),
      { mode: "selection" }
    );

    expect(result.readyCount).toBe(8);
    expect(generate).toHaveBeenCalledTimes(1);
  });
});

describe("Explicit fallback mode", () => {
  it("does not call the AI provider", async () => {
    const { service, generate } =
      createService();

    await service.generate(
      createFacts(8),
      { mode: "fallback" }
    );

    expect(generate).not.toHaveBeenCalled();
  });

  it("returns deterministic fallback entries", async () => {
    const { service } = createService();

    const facts = createFacts(8);

    const result = await service.generate(
      facts,
      { mode: "fallback" }
    );

    expect(result.entries)
      .toEqual(generateFallbackBatch(facts));

    expect(result.readyCount).toBe(0);
    expect(result.fallbackCount).toBe(8);
  });

  it("reports no attempted AI request", async () => {
    const { service } = createService();

    const result = await service.generate(
      createFacts(1),
      { mode: "fallback" }
    );

    expect(result.aiAttempted).toBe(false);
    expect(result.model).toBeNull();
    expect(result.provider).toBeNull();
    expect(result.usage).toBeNull();
    expect(result.errorCode).toBeNull();
  });

  it("preserves fallback mode metadata", async () => {
    const { service } = createService();

    const result = await service.generate(
      createFacts(1),
      { mode: "fallback" }
    );

    expect(result.mode).toBe("fallback");
  });
});

describe("AI provider failure handling", () => {
  it.each([
    "TIMEOUT",
    "RATE_LIMITED",
    "QUOTA_EXCEEDED",
    "MODEL_UNAVAILABLE",
    "INVALID_RESPONSE",
    "INVALID_REQUEST",
    "PROVIDER_ERROR",
  ] as const)(
    "handles provider error %s",
    async code => {
      const { service, generate } =
        createService();

      generate.mockRejectedValue(
        new AIError(
          code,
          "Simulated AI failure"
        )
      );

      const facts = createFacts(8);

      const result = await service.generate(
        facts,
        { mode: "generation" }
      );

      expect(result.entries)
        .toEqual(generateFallbackBatch(facts));

      expect(result.readyCount).toBe(0);
      expect(result.fallbackCount).toBe(8);
      expect(result.errorCode).toBe(code);
      expect(result.aiAttempted).toBe(true);
      expect(result.usage).toBeNull();

      expect(generate)
        .toHaveBeenCalledTimes(1);
    }
  );

  it("handles unexpected provider errors", async () => {
    const { service, generate } =
      createService();

    generate.mockRejectedValue(
      new Error("Unexpected failure")
    );

    const result = await service.generate(
      createFacts(3),
      { mode: "generation" }
    );

    expect(result.errorCode)
      .toBe("PROVIDER_ERROR");

    expect(result.fallbackCount).toBe(3);
  });

  it("handles selection provider failure", async () => {
    const { service, generate } =
      createService();

    generate.mockRejectedValue(
      new AIError(
        "TIMEOUT",
        "Simulated timeout",
        true
      )
    );

    const result = await service.generate(
      createFacts(3),
      { mode: "selection" }
    );

    expect(result.mode).toBe("selection");
    expect(result.fallbackCount).toBe(3);
    expect(result.errorCode).toBe("TIMEOUT");

    expect(generate)
      .toHaveBeenCalledTimes(1);
  });

  it("does not expose raw provider error messages", async () => {
    const { service, generate } =
      createService();

    generate.mockRejectedValue(
      new Error("private-provider-details")
    );

    const result = await service.generate(
      createFacts(1),
      { mode: "generation" }
    );

    expect(JSON.stringify(result))
      .not.toContain(
        "private-provider-details"
      );
  });

  it("preserves provider identity on failure", async () => {
    const { service, generate } =
      createService();

    generate.mockRejectedValue(
      new Error("Failure")
    );

    const result = await service.generate(
      createFacts(1),
      { mode: "generation" }
    );

    expect(result.provider)
      .toBe("mock-provider");

    expect(result.model).toBeNull();
  });
});

describe("Usage and operational metrics", () => {
  it("preserves AI usage information", async () => {
    const { service } = createService();

    const result = await service.generate(
      createFacts(1),
      { mode: "generation" }
    );

    expect(result.usage).toEqual({
      inputTokens: 100,
      outputTokens: 30,
      totalTokens: 130,
      neurons: 0.5,
    });
  });

  it("preserves model and provider identity", async () => {
    const { service } = createService();

    const result = await service.generate(
      createFacts(1),
      { mode: "generation" }
    );

    expect(result.model).toBe("mock-model");
    expect(result.provider).toBe("mock-provider");
  });

  it("retains usage even when all AI text is rejected", async () => {
    const { service } = createService(
      "1. Invented commentary."
    );

    const result = await service.generate(
      createFacts(1),
      { mode: "generation" }
    );

    expect(result.readyCount).toBe(0);
    expect(result.fallbackCount).toBe(1);
    expect(result.usage?.neurons).toBe(0.5);
    expect(result.aiAttempted).toBe(true);
  });

  it("reports non-negative processing duration", async () => {
    const { service } = createService();

    const result = await service.generate(
      createFacts(1),
      { mode: "generation" }
    );

    expect(result.durationMs)
      .toBeGreaterThanOrEqual(0);
  });

  it.each([
    "generation",
    "selection",
    "fallback",
  ] as const)(
    "accounts for every delivery in %s mode",
    async mode => {
      const { service } = createService();

      const result = await service.generate(
        createFacts(8),
        { mode }
      );

      expect(result.entries).toHaveLength(8);

      expect(
        result.readyCount +
          result.fallbackCount
      ).toBe(8);
    }
  );
});

describe("Invalid inputs and integrity", () => {
  it("rejects empty batches before AI execution", async () => {
    const { service, generate } =
      createService();

    await expect(
      service.generate(
        [],
        { mode: "generation" }
      )
    ).rejects.toThrow(
      "Invalid commentary batch size"
    );

    expect(generate).not.toHaveBeenCalled();
  });

  it("rejects oversized batches", async () => {
    const { service, generate } =
      createService();

    await expect(
      service.generate(
        createFacts(9),
        { mode: "generation" }
      )
    ).rejects.toThrow(
      "Invalid commentary batch size"
    );

    expect(generate).not.toHaveBeenCalled();
  });

  it("rejects non-contiguous deliveries", async () => {
    const { service, generate } =
      createService();

    const facts = createFacts(2);

    facts[1].seq += 1;

    await expect(
      service.generate(
        facts,
        { mode: "generation" }
      )
    ).rejects.toThrow(
      "Commentary deliveries must be contiguous"
    );

    expect(generate).not.toHaveBeenCalled();
  });

  it("rejects unsupported generation modes", async () => {
    const { service, generate } =
      createService();

    await expect(
      service.generate(
        createFacts(1),
        {
          mode: "unknown" as CommentaryMode,
        }
      )
    ).rejects.toThrow(
      "Unsupported commentary mode"
    );

    expect(generate).not.toHaveBeenCalled();
  });

  it("does not mutate authoritative delivery facts", async () => {
    const { service } = createService();

    const facts = createFacts(3);
    const original = structuredClone(facts);

    await service.generate(
      facts,
      { mode: "generation" }
    );

    expect(facts).toEqual(original);
  });
});
