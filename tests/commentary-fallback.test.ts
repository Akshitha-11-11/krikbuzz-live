
import {
  describe,
  it,
  expect,
} from "vitest";

import {
  generateFallbackCommentary,
  generateFallbackBatch,
} from "../src/server/services/ai/commentary/commentary-fallback";

import {
  getCommentaryAlternatives,
} from "../src/server/services/ai/commentary/commentary-alternatives";

import {
  validateCommentary,
} from "../src/server/services/ai/commentary/commentary-validator";

import {
  extractCommentaryFacts,
} from "../src/server/services/ai/commentary/commentary-facts";

import {
  createDemoMatch,
} from "../src/server/services/cricket/match";

import {
  processDelivery,
} from "../src/server/services/cricket/delivery-processor";

import type {
  DeliveryOutcome,
} from "../src/server/types/cricket";

import type {
  CommentaryFacts,
} from "../src/server/services/ai/commentary/commentary.types";

function createFacts(
  outcome: DeliveryOutcome = {
    type: "normal",
    batterRuns: 4,
    extraRuns: 0,
    wicket: null,
  },
  seq = 1
): CommentaryFacts {
  const match = createDemoMatch();

  const { event } = processDelivery(
    match,
    outcome,
    match.updatedAt + 2800
  );

  return {
    ...extractCommentaryFacts(event),
    seq,
  };
}

describe("Fallback commentary generation", () => {
  it("generates a non-empty commentary line", () => {
    const entry = generateFallbackCommentary(
      createFacts()
    );

    expect(entry.text.length)
      .toBeGreaterThan(0);
  });

  it("preserves the delivery sequence", () => {
    const facts = {
      ...createFacts(),
      seq: 6101,
    };

    expect(
      generateFallbackCommentary(facts).seq
    ).toBe(6101);
  });

  it("explicitly marks fallback status", () => {
    expect(
      generateFallbackCommentary(
        createFacts()
      ).status
    ).toBe("fallback");
  });

  it("returns the expected storage structure", () => {
    expect(
      generateFallbackCommentary(
        createFacts()
      )
    ).toEqual({
      seq: 1,
      text: "Four runs for Arjun Varma.",
      status: "fallback",
    });
  });

  it("produces factually supported commentary", () => {
    const facts = createFacts();

    const entry =
      generateFallbackCommentary(facts);

    expect(
      validateCommentary(entry.text, facts)
        .valid
    ).toBe(true);
  });

  it("does not mutate delivery facts", () => {
    const facts = createFacts();

    const original = structuredClone(facts);

    generateFallbackCommentary(facts);

    expect(facts).toEqual(original);
  });
});

describe("Deterministic selection", () => {
  it("returns identical output for identical facts", () => {
    const facts = createFacts();

    expect(
      generateFallbackCommentary(facts)
    ).toEqual(
      generateFallbackCommentary(facts)
    );
  });

  it("remains deterministic across repeated calls", () => {
    const facts = {
      ...createFacts(),
      seq: 6101,
    };

    const original =
      generateFallbackCommentary(facts);

    for (let i = 0; i < 100; i++) {
      expect(
        generateFallbackCommentary(facts)
      ).toEqual(original);
    }
  });

  it("selects alternatives using the sequence", () => {
    const facts = createFacts();

    const alternatives =
      getCommentaryAlternatives(facts);

    alternatives.forEach((text, index) => {
      const entry =
        generateFallbackCommentary({
          ...facts,
          seq: index + 1,
        });

      expect(entry.text).toBe(text);
    });
  });

  it("wraps around after the final alternative", () => {
    const facts = createFacts();

    const alternatives =
      getCommentaryAlternatives(facts);

    const entry =
      generateFallbackCommentary({
        ...facts,
        seq: alternatives.length + 1,
      });

    expect(entry.text).toBe(alternatives[0]);
  });

  it("provides variation across sequences", () => {
    const facts = createFacts();

    const results = new Set(
      Array.from(
        { length: 12 },
        (_, index) =>
          generateFallbackCommentary({
            ...facts,
            seq: index + 1,
          }).text
      )
    );

    expect(results.size).toBeGreaterThan(1);
  });

  it("supports large historical sequences", () => {
    const facts = {
      ...createFacts(),
      seq: 1000000,
    };

    const entry =
      generateFallbackCommentary(facts);

    expect(entry.seq).toBe(1000000);

    expect(
      validateCommentary(entry.text, facts)
        .valid
    ).toBe(true);
  });

  it("supports the maximum safe sequence", () => {
    const facts = {
      ...createFacts(),
      seq: Number.MAX_SAFE_INTEGER,
    };

    expect(
      generateFallbackCommentary(facts).seq
    ).toBe(Number.MAX_SAFE_INTEGER);
  });
});

describe("Fallback cricket outcomes", () => {
  const outcomes: DeliveryOutcome[] = [
    ...[0, 1, 2, 3, 4, 6].map(
      batterRuns => ({
        type: "normal" as const,
        batterRuns,
        extraRuns: 0,
        wicket: null,
      })
    ),

    {
      type: "wide",
      batterRuns: 0,
      extraRuns: 1,
      wicket: null,
    },

    ...[0, 1, 2, 3, 4, 6].map(
      batterRuns => ({
        type: "no-ball" as const,
        batterRuns,
        extraRuns: 1,
        wicket: null,
      })
    ),

    ...(["bye", "leg-bye"] as const)
      .flatMap(type =>
        [1, 2, 3, 4].map(extraRuns => ({
          type,
          batterRuns: 0,
          extraRuns,
          wicket: null,
        }))
      ),

    ...([
      "bowled",
      "caught",
      "lbw",
      "stumped",
      "run-out",
    ] as const).map(type => ({
      type: "normal" as const,
      batterRuns: 0,
      extraRuns: 0,
      wicket: {
        playerId: "hyh-01",
        type,
        creditedToBowler: type !== "run-out",
      },
    })),
  ];

  it.each(outcomes)(
    "generates valid fallback for outcome %#",
    outcome => {
      const facts = createFacts(outcome);

      const alternatives =
        getCommentaryAlternatives(facts);

      for (
        let i = 0;
        i < alternatives.length;
        i++
      ) {
        const current = {
          ...facts,
          seq: i + 1,
        };

        const entry =
          generateFallbackCommentary(current);

        expect(entry.status).toBe("fallback");

        expect(entry.text.length)
          .toBeLessThanOrEqual(280);

        expect(entry.text.split(/\s+/).length)
          .toBeLessThanOrEqual(12);

        expect(entry.text)
          .not.toMatch(/[\r\n]/);

        expect(
          validateCommentary(
            entry.text,
            current
          ).valid
        ).toBe(true);
      }
    }
  );
});

describe("Fallback batch generation", () => {
  it("handles an empty batch", () => {
    expect(
      generateFallbackBatch([])
    ).toEqual([]);
  });

  it("handles a single delivery", () => {
    expect(
      generateFallbackBatch([
        createFacts(),
      ])
    ).toHaveLength(1);
  });

  it("handles a complete eight-delivery batch", () => {
    const facts = Array.from(
      { length: 8 },
      (_, index) => ({
        ...createFacts(),
        seq: index + 1,
      })
    );

    const entries =
      generateFallbackBatch(facts);

    expect(entries).toHaveLength(8);

    expect(
      entries.every(
        entry => entry.status === "fallback"
      )
    ).toBe(true);
  });

  it("preserves delivery ordering", () => {
    const facts = [6101, 6102, 6103].map(
      seq => ({
        ...createFacts(),
        seq,
      })
    );

    expect(
      generateFallbackBatch(facts)
        .map(entry => entry.seq)
    ).toEqual([6101, 6102, 6103]);
  });

  it("supports mixed delivery outcomes", () => {
    const facts = [0, 1, 4, 6].map(
      (batterRuns, index) =>
        createFacts({
          type: "normal",
          batterRuns,
          extraRuns: 0,
          wicket: null,
        }, index + 1)
    );

    const entries =
      generateFallbackBatch(facts);

    entries.forEach((entry, index) => {
      expect(
        validateCommentary(
          entry.text,
          facts[index]
        ).valid
      ).toBe(true);
    });
  });

  it("produces deterministic batches", () => {
    const facts = Array.from(
      { length: 8 },
      (_, index) => ({
        ...createFacts(),
        seq: index + 1000,
      })
    );

    expect(
      generateFallbackBatch(facts)
    ).toEqual(
      generateFallbackBatch(facts)
    );
  });

  it("does not mutate batch inputs", () => {
    const facts = [
      createFacts(),
      {
        ...createFacts(),
        seq: 2,
      },
    ];

    const original = structuredClone(facts);

    generateFallbackBatch(facts);

    expect(facts).toEqual(original);
  });
});

describe("Invalid fallback inputs", () => {
  it.each([
    0,
    -1,
    1.5,
    Infinity,
    NaN,
    Number.MAX_SAFE_INTEGER + 1,
  ])("rejects invalid sequence %s", seq => {
    expect(() =>
      generateFallbackCommentary({
        ...createFacts(),
        seq,
      })
    ).toThrow(
      "Invalid fallback commentary sequence"
    );
  });

  it("rejects unsupported delivery types", () => {
    const facts = {
      ...createFacts(),
      deliveryType: "unknown",
    } as unknown as CommentaryFacts;

    expect(() =>
      generateFallbackCommentary(facts)
    ).toThrow(
      "Unsupported commentary delivery type"
    );
  });

  it("rejects invalid deliveries within a batch", () => {
    const facts = [
      createFacts(),
      {
        ...createFacts(),
        seq: -1,
      },
    ];

    expect(() =>
      generateFallbackBatch(facts)
    ).toThrow(
      "Invalid fallback commentary sequence"
    );
  });
});
