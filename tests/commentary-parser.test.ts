
import {
  describe,
  it,
  expect,
} from "vitest";

import {
  parseCommentaryResponse,
  MAX_AI_RESPONSE_LENGTH,
  MAX_COMMENTARY_WORDS,
} from "../src/server/services/ai/commentary/commentary-parser";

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
  firstSeq = 100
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

describe("Valid commentary responses", () => {
  it("parses a single commentary line", () => {
    const result = parseCommentaryResponse(
      "1. Four runs.",
      createFacts(1)
    );

    expect(result.entries).toEqual([
      {
        seq: 100,
        index: 1,
        valid: true,
        text: "Four runs.",
      },
    ]);

    expect(result.validCount).toBe(1);
    expect(result.invalidCount).toBe(0);
    expect(result.unexpectedLineCount).toBe(0);
  });

  it("parses multiple commentary lines", () => {
    const result = parseCommentaryResponse(
      "1. Four runs.\n2. Wide ball.\n3. Wicket!",
      createFacts()
    );

    expect(result.validCount).toBe(3);
    expect(result.invalidCount).toBe(0);
  });

  it("supports parenthesis numbering", () => {
    const result = parseCommentaryResponse(
      "1) Four runs.\n2) Wide ball.",
      createFacts(2)
    );

    expect(result.validCount).toBe(2);
  });

  it("supports mixed numbering styles", () => {
    const result = parseCommentaryResponse(
      "1. Four runs.\n2) Wide ball.",
      createFacts(2)
    );

    expect(result.validCount).toBe(2);
  });

  it("supports Windows line endings", () => {
    const result = parseCommentaryResponse(
      "1. Four runs.\r\n2. Wide ball.",
      createFacts(2)
    );

    expect(result.validCount).toBe(2);
  });

  it("ignores blank lines", () => {
    const result = parseCommentaryResponse(
      "\n1. Four runs.\n\n2. Wide ball.\n",
      createFacts(2)
    );

    expect(result.validCount).toBe(2);
    expect(result.unexpectedLineCount).toBe(0);
  });

  it("trims surrounding whitespace", () => {
    const result = parseCommentaryResponse(
      "   1.   Four runs.   ",
      createFacts(1)
    );

    expect(result.entries[0]).toMatchObject({
      valid: true,
      text: "Four runs.",
    });
  });

  it("restores original delivery ordering", () => {
    const result = parseCommentaryResponse(
      "3. Wicket!\n1. Four runs.\n2. Wide ball.",
      createFacts()
    );

    expect(result.entries).toEqual([
      {
        seq: 100,
        index: 1,
        valid: true,
        text: "Four runs.",
      },
      {
        seq: 101,
        index: 2,
        valid: true,
        text: "Wide ball.",
      },
      {
        seq: 102,
        index: 3,
        valid: true,
        text: "Wicket!",
      },
    ]);
  });

  it("maps historical sequence numbers", () => {
    const result = parseCommentaryResponse(
      "1. Four runs.\n2. Dot ball.",
      createFacts(2, 100000)
    );

    expect(
      result.entries.map(entry => entry.seq)
    ).toEqual([100000, 100001]);
  });

  it("supports a full eight-delivery batch", () => {
    const response = Array.from(
      { length: 8 },
      (_, index) =>
        `${index + 1}. Four runs.`
    ).join("\n");

    const result = parseCommentaryResponse(
      response,
      createFacts(8)
    );

    expect(result.validCount).toBe(8);
    expect(result.invalidCount).toBe(0);
  });
});

describe("Partial commentary failures", () => {
  it("detects missing entries", () => {
    const result = parseCommentaryResponse(
      "1. Four runs.\n3. Wicket!",
      createFacts()
    );

    expect(result.entries[1]).toMatchObject({
      seq: 101,
      valid: false,
      reason: "missing",
    });

    expect(result.validCount).toBe(2);
    expect(result.invalidCount).toBe(1);
  });

  it("rejects duplicate numbering", () => {
    const result = parseCommentaryResponse(
      "1. Four runs.\n1. Six runs.\n2. Dot ball.",
      createFacts(2)
    );

    expect(result.entries[0]).toMatchObject({
      valid: false,
      reason: "duplicate",
    });

    expect(result.entries[1].valid).toBe(true);
  });

  it("rejects identical duplicate entries", () => {
    const result = parseCommentaryResponse(
      "1. Four runs.\n1. Four runs.",
      createFacts(1)
    );

    expect(result.entries[0]).toMatchObject({
      valid: false,
      reason: "duplicate",
    });
  });

  it("rejects duplicates across numbering styles", () => {
    const result = parseCommentaryResponse(
      "1. Four runs.\n1) Six runs.",
      createFacts(1)
    );

    expect(result.entries[0]).toMatchObject({
      valid: false,
      reason: "duplicate",
    });
  });

  it("detects empty commentary", () => {
    const result = parseCommentaryResponse(
      "1.\n2. Four runs.",
      createFacts(2)
    );

    expect(result.entries[0]).toMatchObject({
      valid: false,
      reason: "empty",
    });

    expect(result.entries[1].valid).toBe(true);
  });

  it("handles an empty response", () => {
    const result = parseCommentaryResponse(
      "",
      createFacts()
    );

    expect(result.validCount).toBe(0);
    expect(result.invalidCount).toBe(3);

    expect(
      result.entries.every(
        entry =>
          !entry.valid &&
          entry.reason === "missing"
      )
    ).toBe(true);
  });

  it("handles a whitespace-only response", () => {
    const result = parseCommentaryResponse(
      " \n \n ",
      createFacts()
    );

    expect(result.invalidCount).toBe(3);
  });

  it("handles combined missing and duplicate entries", () => {
    const result = parseCommentaryResponse(
      [
        "1. Four runs.",
        "2. Wide ball.",
        "2. Single run.",
        "4. Wicket!",
      ].join("\n"),
      createFacts(4)
    );

    expect(result.validCount).toBe(2);
    expect(result.invalidCount).toBe(2);

    expect(result.entries[1]).toMatchObject({
      valid: false,
      reason: "duplicate",
    });

    expect(result.entries[2]).toMatchObject({
      valid: false,
      reason: "missing",
    });
  });
});

describe("Unexpected response lines", () => {
  it("tracks unwanted headings", () => {
    const result = parseCommentaryResponse(
      "Commentary:\n1. Four runs.",
      createFacts(1)
    );

    expect(result.validCount).toBe(1);
    expect(result.unexpectedLineCount).toBe(1);
  });

  it("tracks trailing explanations", () => {
    const result = parseCommentaryResponse(
      "1. Four runs.\nHere is your commentary.",
      createFacts(1)
    );

    expect(result.validCount).toBe(1);
    expect(result.unexpectedLineCount).toBe(1);
  });

  it("tracks markdown code fences", () => {
    const result = parseCommentaryResponse(
      "```text\n1. Four runs.\n```",
      createFacts(1)
    );

    expect(result.validCount).toBe(1);
    expect(result.unexpectedLineCount).toBe(2);
  });

  it.each([
    "0. Four runs.",
    "-1. Four runs.",
    "01. Four runs.",
    "2. Four runs.",
    "99999999999999999999. Four runs.",
    "One. Four runs.",
    "1: Four runs.",
    "Four runs.",
  ])("rejects invalid numbering: %s", response => {
    const result = parseCommentaryResponse(
      response,
      createFacts(1)
    );

    expect(result.validCount).toBe(0);
    expect(result.invalidCount).toBe(1);
    expect(result.unexpectedLineCount).toBe(1);
  });
});

describe("Commentary length restrictions", () => {
  it("accepts exactly twelve words", () => {
    const text = Array(
      MAX_COMMENTARY_WORDS
    ).fill("word").join(" ");

    const result = parseCommentaryResponse(
      `1. ${text}`,
      createFacts(1)
    );

    expect(result.validCount).toBe(1);
  });

  it("rejects more than twelve words", () => {
    const text = Array(
      MAX_COMMENTARY_WORDS + 1
    ).fill("word").join(" ");

    const result = parseCommentaryResponse(
      `1. ${text}`,
      createFacts(1)
    );

    expect(result.entries[0]).toMatchObject({
      valid: false,
      reason: "too_long",
    });
  });

  it("accepts exactly 280 characters", () => {
    const result = parseCommentaryResponse(
      `1. ${"a".repeat(280)}`,
      createFacts(1)
    );

    expect(result.validCount).toBe(1);
  });

  it("rejects more than 280 characters", () => {
    const result = parseCommentaryResponse(
      `1. ${"a".repeat(281)}`,
      createFacts(1)
    );

    expect(result.entries[0]).toMatchObject({
      valid: false,
      reason: "too_long",
    });
  });

  it("rejects oversized AI responses", () => {
    const result = parseCommentaryResponse(
      "1. Four runs.\n" +
        "a".repeat(MAX_AI_RESPONSE_LENGTH),
      createFacts(1)
    );

    expect(result.validCount).toBe(0);
    expect(result.invalidCount).toBe(1);
    expect(result.unexpectedLineCount).toBe(1);
  });

  it("preserves valid entries beside long entries", () => {
    const result = parseCommentaryResponse(
      `1. Four runs.\n2. ${"a".repeat(281)}`,
      createFacts(2)
    );

    expect(result.validCount).toBe(1);
    expect(result.invalidCount).toBe(1);
  });
});

describe("Unsafe commentary characters", () => {
  it.each([
    "<script>alert(1)</script>",
    "<b>Four runs</b>",
    "Four `runs`.",
    "Four\u0000runs.",
    "Four\u0007runs.",
    "Four\u007fruns.",
    "Four\u0085runs.",
    "Four\u202eruns.",
    "Four\u2066runs.",
    "Four\truns.",
  ])("rejects unsafe characters %#", text => {
    const result = parseCommentaryResponse(
      `1. ${text}`,
      createFacts(1)
    );

    expect(result.entries[0]).toMatchObject({
      valid: false,
      reason: "invalid_characters",
    });
  });

  it("accepts normal cricket punctuation", () => {
    const result = parseCommentaryResponse(
      "1. Wicket! Arjun Varma's innings ends.",
      createFacts(1)
    );

    expect(result.validCount).toBe(1);
  });

  it("accepts ordinary hyphenated words", () => {
    const result = parseCommentaryResponse(
      "1. No-ball from Harsh Yadav.",
      createFacts(1)
    );

    expect(result.validCount).toBe(1);
  });
});

describe("Invalid parser inputs", () => {
  it("rejects an empty facts array", () => {
    expect(() =>
      parseCommentaryResponse("", [])
    ).toThrow("Invalid commentary batch size");
  });

  it("rejects more than eight deliveries", () => {
    expect(() =>
      parseCommentaryResponse(
        "",
        createFacts(9)
      )
    ).toThrow("Invalid commentary batch size");
  });

  it.each([0, -1, 1.5, Infinity, NaN])(
    "rejects invalid sequence %s",
    seq => {
      const facts = createFacts(1);
      facts[0].seq = seq;

      expect(() =>
        parseCommentaryResponse("", facts)
      ).toThrow("Invalid commentary sequences");
    }
  );

  it("rejects duplicate delivery sequences", () => {
    const facts = createFacts(2);

    facts[1].seq = facts[0].seq;

    expect(() =>
      parseCommentaryResponse("", facts)
    ).toThrow("Invalid commentary sequences");
  });

  it("rejects non-contiguous sequences", () => {
    const facts = createFacts(2);

    facts[1].seq += 1;

    expect(() =>
      parseCommentaryResponse("", facts)
    ).toThrow("Invalid commentary sequences");
  });

  it("rejects reversed delivery sequences", () => {
    const facts = createFacts(2).reverse();

    expect(() =>
      parseCommentaryResponse("", facts)
    ).toThrow("Invalid commentary sequences");
  });

  it("handles unexpected non-string responses", () => {
    const result = parseCommentaryResponse(
      null as unknown as string,
      createFacts(1)
    );

    expect(result.invalidCount).toBe(1);
    expect(result.unexpectedLineCount).toBe(1);
  });

  it("does not mutate input facts", () => {
    const facts = createFacts();
    const original = structuredClone(facts);

    parseCommentaryResponse(
      "1. Four runs.",
      facts
    );

    expect(facts).toEqual(original);
  });
});

describe("Structural validation boundaries", () => {
  it("does not claim to verify cricket facts", () => {
    const result = parseCommentaryResponse(
      "1. Arjun Varma scores a century.",
      createFacts(1)
    );

    // Structurally valid but factually unsupported.
    // The factual validator must reject this.

    expect(result.validCount).toBe(1);
  });

  it("accounts for every expected delivery", () => {
    const result = parseCommentaryResponse(
      "1. Four runs.\n3. Wicket!",
      createFacts(3)
    );

    expect(
      result.validCount + result.invalidCount
    ).toBe(3);

    expect(result.entries).toHaveLength(3);
  });
});
