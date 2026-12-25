
import {
  describe,
  expect,
  it,
  vi,
} from "vitest";

import {
  BudgetedAIProvider,
} from "../src/server/services/ai/providers/budgeted.provider";

import {
  AIError,
} from "../src/server/services/ai/ai.errors";

import type {
  AIRequest,
  AIResponse,
} from "../src/server/services/ai/ai.types";

import type {
  AIReservationResult,
} from "../src/server/types/ai-budget";

const REQUEST: AIRequest = {
  task: "commentary",
  messages: [
    {
      role: "user",
      content: "Generate cricket commentary.",
    },
  ],
};

const RESPONSE: AIResponse = {
  text: "1. A",
  model: "test-model",
  provider: "test-provider",
  durationMs: 100,
  usage: {
    inputTokens: 100,
    outputTokens: 10,
    totalTokens: 110,
    neurons: 0.9,
  },
};

function createFixture() {
  const provider = {
    name: "test-provider",
    generate: vi.fn(
      async (
        _request: AIRequest
      ): Promise<AIResponse> => RESPONSE
    ),
  };

  const budget = {
    reserve: vi.fn(
      (): AIReservationResult => ({
        allowed: true,
        reservationId: "reservation-1",
        reservedUnits: 2_000_000,
        resetAt: Date.now() + 1000,
      })
    ),

    reconcile: vi.fn(
      (
        _id: string,
        _neurons: number | null
      ): boolean => true
    ),
  };

  const service =
    new BudgetedAIProvider(
      provider,
      budget
    );

  return {
    provider,
    budget,
    service,
  };
}

describe("Budgeted AI provider", () => {
  it("preserves the provider name", () => {
    const { service } = createFixture();

    expect(service.name).toBe(
      "test-provider"
    );
  });

  it("reserves budget before execution", async () => {
    const {
      service,
      budget,
      provider,
    } = createFixture();

    await service.generate(REQUEST);

    expect(budget.reserve)
      .toHaveBeenCalledWith("commentary");

    expect(
      budget.reserve.mock
        .invocationCallOrder[0]
    ).toBeLessThan(
      provider.generate.mock
        .invocationCallOrder[0]
    );
  });

  it("forwards the original request", async () => {
    const {
      service,
      provider,
    } = createFixture();

    await service.generate(REQUEST);

    expect(provider.generate)
      .toHaveBeenCalledExactlyOnceWith(
        REQUEST
      );
  });

  it("returns the original AI response", async () => {
    const { service } = createFixture();

    expect(
      await service.generate(REQUEST)
    ).toEqual(RESPONSE);
  });

  it("reconciles actual consumption", async () => {
    const {
      service,
      budget,
    } = createFixture();

    await service.generate(REQUEST);

    expect(budget.reconcile)
      .toHaveBeenCalledExactlyOnceWith(
        "reservation-1",
        0.9
      );
  });

  it.each([
    "TASK_BUDGET_EXCEEDED",
    "GLOBAL_BUDGET_EXCEEDED",
  ] as const)(
    "blocks execution for %s",
    async (reason) => {
      const {
        service,
        provider,
        budget,
      } = createFixture();

      budget.reserve.mockReturnValue({
        allowed: false,
        reason,
        resetAt: Date.now() + 1000,
      });

      await expect(
        service.generate(REQUEST)
      ).rejects.toMatchObject({
        code: "QUOTA_EXCEEDED",
        retryable: false,
      });

      expect(provider.generate)
        .not.toHaveBeenCalled();

      expect(budget.reconcile)
        .not.toHaveBeenCalled();
    }
  );

  it("fails closed when budget storage fails", async () => {
    const {
      service,
      provider,
      budget,
    } = createFixture();

    budget.reserve.mockImplementation(
      () => {
        throw new Error("Storage unavailable");
      }
    );

    await expect(
      service.generate(REQUEST)
    ).rejects.toMatchObject({
      code: "PROVIDER_ERROR",
      retryable: false,
    });

    expect(provider.generate)
      .not.toHaveBeenCalled();
  });

  it("accounts for missing usage metrics", async () => {
    const {
      service,
      provider,
      budget,
    } = createFixture();

    provider.generate.mockResolvedValue({
      ...RESPONSE,
      usage: {
        ...RESPONSE.usage,
        neurons: null,
      },
    });

    await service.generate(REQUEST);

    expect(budget.reconcile)
      .toHaveBeenCalledWith(
        "reservation-1",
        null
      );
  });

  it("preserves known zero consumption", async () => {
    const {
      service,
      provider,
      budget,
    } = createFixture();

    provider.generate.mockResolvedValue({
      ...RESPONSE,
      usage: {
        ...RESPONSE.usage,
        neurons: 0,
      },
    });

    await service.generate(REQUEST);

    expect(budget.reconcile)
      .toHaveBeenCalledWith(
        "reservation-1",
        0
      );
  });

  it.each([
    "TIMEOUT",
    "RATE_LIMITED",
    "QUOTA_EXCEEDED",
    "PROVIDER_ERROR",
    "INVALID_RESPONSE",
  ] as const)(
    "accounts for provider failure: %s",
    async (code) => {
      const {
        service,
        provider,
        budget,
      } = createFixture();

      const error = new AIError(
        code,
        "Test provider failure",
        false
      );

      provider.generate
        .mockRejectedValue(error);

      await expect(
        service.generate(REQUEST)
      ).rejects.toBe(error);

      expect(budget.reconcile)
        .toHaveBeenCalledExactlyOnceWith(
          "reservation-1",
          null
        );

      expect(provider.generate)
        .toHaveBeenCalledTimes(1);
    }
  );

  it("returns successful output when reconciliation fails", async () => {
    const {
      service,
      budget,
    } = createFixture();

    const log = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});

    try {
      budget.reconcile.mockImplementation(
        () => {
          throw new Error("Storage failure");
        }
      );

      expect(
        await service.generate(REQUEST)
      ).toEqual(RESPONSE);

      expect(log).toHaveBeenCalled();
    } finally {
      log.mockRestore();
    }
  });

  it("preserves original provider error if reconciliation fails", async () => {
    const {
      service,
      provider,
      budget,
    } = createFixture();

    const log = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});

    const error = new AIError(
      "TIMEOUT",
      "Provider timed out",
      true
    );

    try {
      provider.generate
        .mockRejectedValue(error);

      budget.reconcile.mockImplementation(
        () => {
          throw new Error("Storage failure");
        }
      );

      await expect(
        service.generate(REQUEST)
      ).rejects.toBe(error);

      expect(log).toHaveBeenCalled();
    } finally {
      log.mockRestore();
    }
  });

  it.each([
    "commentary",
    "moderation",
    "ask",
    "summary",
  ] as const)(
    "uses the correct budget for %s",
    async (task) => {
      const {
        service,
        budget,
      } = createFixture();

      await service.generate({
        ...REQUEST,
        task,
      });

      expect(budget.reserve)
        .toHaveBeenCalledWith(task);
    }
  );
});
