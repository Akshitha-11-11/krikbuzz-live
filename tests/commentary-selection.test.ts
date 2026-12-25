
import {
  describe,
  it,
  expect,
} from "vitest";

import {
  buildCommentarySelectionPrompt,
  resolveCommentarySelections,
  MAX_SELECTION_OPTIONS,
  SELECTION_SYSTEM_PROMPT,
} from "../src/server/services/ai/commentary/commentary-selection";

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
  createDeliveryFixture,
} from "./helpers/cricket";

import type {
  CommentaryFacts,
} from "../src/server/services/ai/commentary/commentary.types";

function createFacts(
  count = 3,
  firstSeq = 1
): CommentaryFacts[] {
  const match = createDemoMatch();

  const event =
    createDeliveryFixture(match, 4).event;

  const facts =
    extractCommentaryFacts(event);

  return Array.from(
    { length: count },
    (_, index) => ({
      ...facts,
      seq: firstSeq + index,
    })
  );
}

describe("Commentary selection prompt", () => {
  it("uses the commentary task", () => {
    const { request } =
      buildCommentarySelectionPrompt(
        createFacts()
      );

    expect(request.task).toBe("commentary");
  });

  it("uses a reduced output token limit", () => {
    const { request } =
      buildCommentarySelectionPrompt(
        createFacts()
      );

    expect(request.maxTokens).toBe(64);
  });

  it("uses a low temperature", () => {
    const { request } =
      buildCommentarySelectionPrompt(
        createFacts()
      );

    expect(request.temperature).toBe(0.1);
  });

  it("creates two AI messages", () => {
    const { request } =
      buildCommentarySelectionPrompt(
        createFacts()
      );

    expect(request.messages).toHaveLength(2);
  });

  it("includes the selection instructions", () => {
    const { request } =
      buildCommentarySelectionPrompt(
        createFacts()
      );

    expect(request.messages[0]).toEqual({
      role: "system",
      content: SELECTION_SYSTEM_PROMPT,
    });
  });

  it("creates one item per delivery", () => {
    const { items } =
      buildCommentarySelectionPrompt(
        createFacts(8)
      );

    expect(items).toHaveLength(8);
  });

  it("preserves original sequence numbers", () => {
    const { items } =
      buildCommentarySelectionPrompt(
        createFacts(3, 6101)
      );

    expect(
      items.map(item => item.seq)
    ).toEqual([6101, 6102, 6103]);
  });

  it("assigns local delivery numbers", () => {
    const { items } =
      buildCommentarySelectionPrompt(
        createFacts(3, 6101)
      );

    expect(
      items.map(item => item.index)
    ).toEqual([1, 2, 3]);
  });

  it("limits options per delivery", () => {
    const { items } =
      buildCommentarySelectionPrompt(
        createFacts(8)
      );

    for (const item of items) {
      expect(item.options.length)
        .toBeGreaterThan(0);

      expect(item.options.length)
        .toBeLessThanOrEqual(
          MAX_SELECTION_OPTIONS
        );
    }
  });

  it("assigns A, B and C labels", () => {
    const { items } =
      buildCommentarySelectionPrompt(
        createFacts(1)
      );

    expect(
      items[0].options.map(
        option => option.label
      )
    ).toEqual(["A", "B", "C"]);
  });

  it("includes numbered deliveries in the prompt", () => {
    const { request } =
      buildCommentarySelectionPrompt(
        createFacts(3)
      );

    const content =
      request.messages[1].content;

    expect(content).toContain("Delivery 1:");
    expect(content).toContain("Delivery 2:");
    expect(content).toContain("Delivery 3:");
  });

  it("includes each available option", () => {
    const { request, items } =
      buildCommentarySelectionPrompt(
        createFacts(1)
      );

    for (const option of items[0].options) {
      expect(request.messages[1].content)
        .toContain(
          `${option.label}: ${option.text}`
        );
    }
  });

  it("uses only factual alternatives", () => {
    const facts = createFacts(8);

    const { items } =
      buildCommentarySelectionPrompt(facts);

    items.forEach((item, index) => {
      const alternatives =
        getCommentaryAlternatives(
          facts[index]
        );

      for (const option of item.options) {
        expect(alternatives)
          .toContain(option.text);

        expect(
          validateCommentary(
            option.text,
            facts[index]
          ).valid
        ).toBe(true);
      }
    });
  });

  it("rotates alternatives across sequences", () => {
    const { items } =
      buildCommentarySelectionPrompt(
        createFacts(2)
      );

    expect(items[0].options[0].text)
      .not.toBe(items[1].options[0].text);
  });

  it("wraps around the alternatives list", () => {
    const facts = createFacts(1, 6);

    const alternatives =
      getCommentaryAlternatives(facts[0]);

    const { items } =
      buildCommentarySelectionPrompt(facts);

    expect(
      items[0].options.map(
        option => option.text
      )
    ).toEqual([
      alternatives[5],
      alternatives[0],
      alternatives[1],
    ]);
  });

  it("produces deterministic prompts", () => {
    const facts = createFacts(8);

    expect(
      buildCommentarySelectionPrompt(facts)
    ).toEqual(
      buildCommentarySelectionPrompt(facts)
    );
  });

  it("does not mutate input facts", () => {
    const facts = createFacts();

    const original = structuredClone(facts);

    buildCommentarySelectionPrompt(facts);

    expect(facts).toEqual(original);
  });
});

describe("Valid selection responses", () => {
  it("resolves a single selection", () => {
    const { items } =
      buildCommentarySelectionPrompt(
        createFacts(1)
      );

    const result =
      resolveCommentarySelections(
        "1. B",
        items
      );

    expect(result.size).toBe(1);

    expect(result.get(1))
      .toBe(items[0].options[1].text);
  });

  it("resolves multiple selections", () => {
    const { items } =
      buildCommentarySelectionPrompt(
        createFacts(3)
      );

    const result =
      resolveCommentarySelections(
        "1. A\n2. B\n3. C",
        items
      );

    expect(result.size).toBe(3);

    expect(result.get(1))
      .toBe(items[0].options[0].text);

    expect(result.get(2))
      .toBe(items[1].options[1].text);

    expect(result.get(3))
      .toBe(items[2].options[2].text);
  });

  it("supports lowercase option letters", () => {
    const { items } =
      buildCommentarySelectionPrompt(
        createFacts(1)
      );

    expect(
      resolveCommentarySelections(
        "1. b",
        items
      ).get(1)
    ).toBe(items[0].options[1].text);
  });

  it("supports parenthesis numbering", () => {
    const { items } =
      buildCommentarySelectionPrompt(
        createFacts(1)
      );

    expect(
      resolveCommentarySelections(
        "1) C",
        items
      ).get(1)
    ).toBe(items[0].options[2].text);
  });

  it("supports Windows line endings", () => {
    const { items } =
      buildCommentarySelectionPrompt(
        createFacts(2)
      );

    expect(
      resolveCommentarySelections(
        "1. A\r\n2. B",
        items
      ).size
    ).toBe(2);
  });

  it("handles surrounding whitespace", () => {
    const { items } =
      buildCommentarySelectionPrompt(
        createFacts(1)
      );

    expect(
      resolveCommentarySelections(
        "  1.   A  ",
        items
      ).size
    ).toBe(1);
  });

  it("handles out-of-order selections", () => {
    const { items } =
      buildCommentarySelectionPrompt(
        createFacts(3)
      );

    const result =
      resolveCommentarySelections(
        "3. C\n1. A\n2. B",
        items
      );

    expect(result.size).toBe(3);

    expect(result.get(1))
      .toBe(items[0].options[0].text);

    expect(result.get(3))
      .toBe(items[2].options[2].text);
  });

  it("maps historical sequence numbers", () => {
    const { items } =
      buildCommentarySelectionPrompt(
        createFacts(2, 100000)
      );

    const result =
      resolveCommentarySelections(
        "1. A\n2. B",
        items
      );

    expect(result.has(100000)).toBe(true);
    expect(result.has(100001)).toBe(true);
    expect(result.has(1)).toBe(false);
  });

  it("resolves a complete eight-delivery batch", () => {
    const { items } =
      buildCommentarySelectionPrompt(
        createFacts(8)
      );

    const response = Array.from(
      { length: 8 },
      (_, index) => `${index + 1}. A`
    ).join("\n");

    expect(
      resolveCommentarySelections(
        response,
        items
      ).size
    ).toBe(8);
  });
});

describe("Invalid and partial selections", () => {
  it.each([
    "",
    " ",
    "1. Z",
    "1. AB",
    "1. A or B",
    "1. Four runs.",
    "1.",
    "0. A",
    "2. A",
    "-1. A",
    "01. A",
    "1: A",
    "99999999999999999999. A",
    "A",
    "1. <script>",
  ])("rejects invalid response %#", response => {
    const { items } =
      buildCommentarySelectionPrompt(
        createFacts(1)
      );

    expect(
      resolveCommentarySelections(
        response,
        items
      ).size
    ).toBe(0);
  });

  it("preserves valid partial selections", () => {
    const { items } =
      buildCommentarySelectionPrompt(
        createFacts(3)
      );

    const result =
      resolveCommentarySelections(
        "1. A\n2. Z",
        items
      );

    expect(result.size).toBe(1);
    expect(result.has(1)).toBe(true);
    expect(result.has(2)).toBe(false);
    expect(result.has(3)).toBe(false);
  });

  it("rejects duplicate selections", () => {
    const { items } =
      buildCommentarySelectionPrompt(
        createFacts(2)
      );

    const result =
      resolveCommentarySelections(
        "1. A\n1. B\n2. C",
        items
      );

    expect(result.has(1)).toBe(false);
    expect(result.has(2)).toBe(true);
  });

  it("rejects identical duplicates", () => {
    const { items } =
      buildCommentarySelectionPrompt(
        createFacts(1)
      );

    expect(
      resolveCommentarySelections(
        "1. A\n1. A",
        items
      ).size
    ).toBe(0);
  });

  it("rejects duplicates after an invalid option", () => {
    const { items } =
      buildCommentarySelectionPrompt(
        createFacts(1)
      );

    expect(
      resolveCommentarySelections(
        "1. Z\n1. A",
        items
      ).size
    ).toBe(0);
  });

  it("rejects invalid duplicates after valid options", () => {
    const { items } =
      buildCommentarySelectionPrompt(
        createFacts(1)
      );

    expect(
      resolveCommentarySelections(
        "1. A\n1. Z",
        items
      ).size
    ).toBe(0);
  });

  it("ignores unrelated headings", () => {
    const { items } =
      buildCommentarySelectionPrompt(
        createFacts(1)
      );

    expect(
      resolveCommentarySelections(
        "Selections:\n1. A",
        items
      ).size
    ).toBe(1);
  });

  it("rejects oversized responses", () => {
    const { items } =
      buildCommentarySelectionPrompt(
        createFacts(1)
      );

    expect(
      resolveCommentarySelections(
        "1. A\n" + "x".repeat(4096),
        items
      ).size
    ).toBe(0);
  });

  it("handles unexpected non-string input", () => {
    const { items } =
      buildCommentarySelectionPrompt(
        createFacts(1)
      );

    expect(
      resolveCommentarySelections(
        null as unknown as string,
        items
      ).size
    ).toBe(0);
  });

  it("does not mutate selection items", () => {
    const { items } =
      buildCommentarySelectionPrompt(
        createFacts(3)
      );

    const original = structuredClone(items);

    resolveCommentarySelections(
      "1. A\n2. B\n3. C",
      items
    );

    expect(items).toEqual(original);
  });
});

describe("Invalid selection batches", () => {
  it("rejects empty batches", () => {
    expect(() =>
      buildCommentarySelectionPrompt([])
    ).toThrow("Invalid commentary batch size");
  });

  it("rejects oversized batches", () => {
    expect(() =>
      buildCommentarySelectionPrompt(
        createFacts(9)
      )
    ).toThrow("Invalid commentary batch size");
  });

  it("rejects non-contiguous sequences", () => {
    const facts = createFacts(2);

    facts[1].seq += 1;

    expect(() =>
      buildCommentarySelectionPrompt(facts)
    ).toThrow(
      "Commentary deliveries must be contiguous"
    );
  });

  it("rejects duplicate sequences", () => {
    const facts = createFacts(2);

    facts[1].seq = facts[0].seq;

    expect(() =>
      buildCommentarySelectionPrompt(facts)
    ).toThrow(
      "Commentary deliveries must be contiguous"
    );
  });

  it.each([0, -1, 1.5, Infinity, NaN])(
    "rejects invalid sequence %s",
    seq => {
      const facts = createFacts(1);

      facts[0].seq = seq;

      expect(() =>
        buildCommentarySelectionPrompt(facts)
      ).toThrow(
        "Invalid commentary sequence"
      );
    }
  );
});
