
import {
  describe,
  it,
  expect,
} from "vitest";

import {
  buildCommentaryPrompt,
  formatCommentaryFact,
  COMMENTARY_SYSTEM_PROMPT,
} from "../src/server/services/ai/commentary/commentary-prompt";

import {
  extractCommentaryFacts,
} from "../src/server/services/ai/commentary/commentary-facts";

import {
  createDemoMatch,
} from "../src/server/services/cricket/match";

import {
  createDeliveryFixture,
} from "./helpers/cricket";

import {
  COMMENTARY_BATCH_SIZE,
} from "../src/server/db/commentary.config";

import type {
  CommentaryFacts,
} from "../src/server/services/ai/commentary/commentary.types";

function createFacts(
  overrides: Partial<CommentaryFacts> = {}
): CommentaryFacts {
  const match = createDemoMatch();

  const event =
    createDeliveryFixture(match, 4).event;

  return {
    ...extractCommentaryFacts(event),
    ...overrides,
  };
}

function createBatch(
  size: number,
  firstSeq = 1
): CommentaryFacts[] {
  return Array.from(
    { length: size },
    (_, index) =>
      createFacts({
        seq: firstSeq + index,
      })
  );
}

describe("Commentary fact formatting", () => {
  it("includes local delivery numbering", () => {
    expect(
      formatCommentaryFact(createFacts(), 0)
    ).toMatch(/^1\./);
  });

  it("supports later delivery numbers", () => {
    expect(
      formatCommentaryFact(createFacts(), 7)
    ).toMatch(/^8\./);
  });

  it("includes batter and bowler names", () => {
    const line = formatCommentaryFact(
      createFacts(),
      0
    );

    expect(line).toContain(
      "Batter=Arjun Varma;"
    );

    expect(line).toContain(
      "Bowler=Harsh Yadav;"
    );
  });

  it("includes the delivery outcome", () => {
    const line = formatCommentaryFact(
      createFacts(),
      0
    );

    expect(line).toContain("Type=normal;");
    expect(line).toContain("BatterRuns=4;");
    expect(line).toContain("Extras=0;");
    expect(line).toContain("TotalRuns=4;");
  });

  it("preserves dot balls", () => {
    const line = formatCommentaryFact(
      createFacts({
        batterRuns: 0,
        totalRuns: 0,
      }),
      0
    );

    expect(line).toContain("BatterRuns=0;");
    expect(line).toContain("TotalRuns=0;");
  });

  it("distinguishes wide extras", () => {
    const line = formatCommentaryFact(
      createFacts({
        deliveryType: "wide",
        batterRuns: 0,
        extraRuns: 1,
        totalRuns: 1,
        isLegal: false,
      }),
      0
    );

    expect(line).toContain("Type=wide;");
    expect(line).toContain("BatterRuns=0;");
    expect(line).toContain("Extras=1;");
    expect(line).toContain("TotalRuns=1;");
  });

  it("distinguishes no-ball batter runs", () => {
    const line = formatCommentaryFact(
      createFacts({
        deliveryType: "no-ball",
        batterRuns: 4,
        extraRuns: 1,
        totalRuns: 5,
        isLegal: false,
      }),
      0
    );

    expect(line).toContain("Type=no-ball;");
    expect(line).toContain("BatterRuns=4;");
    expect(line).toContain("Extras=1;");
    expect(line).toContain("TotalRuns=5;");
  });

  it.each(["bye", "leg-bye"] as const)(
    "preserves %s extras",
    deliveryType => {
      const line = formatCommentaryFact(
        createFacts({
          deliveryType,
          batterRuns: 0,
          extraRuns: 2,
          totalRuns: 2,
        }),
        0
      );

      expect(line).toContain(
        `Type=${deliveryType};`
      );

      expect(line).toContain("BatterRuns=0;");
      expect(line).toContain("Extras=2;");
    }
  );

  it("includes wicket details", () => {
    const line = formatCommentaryFact(
      createFacts({
        batterRuns: 0,
        totalRuns: 0,
        wicket: {
          playerName: "Arjun Varma",
          dismissalType: "bowled",
          creditedToBowler: true,
        },
      }),
      0
    );

    expect(line).toContain(
      "Dismissed=Arjun Varma;"
    );

    expect(line).toContain(
      "Dismissal=bowled;"
    );

    expect(line).toContain(
      "BowlerCredit=true;"
    );
  });

  it("preserves run-out attribution", () => {
    const line = formatCommentaryFact(
      createFacts({
        batterRuns: 0,
        totalRuns: 0,
        wicket: {
          playerName: "Arjun Varma",
          dismissalType: "run-out",
          creditedToBowler: false,
        },
      }),
      0
    );

    expect(line).toContain(
      "Dismissal=run-out;"
    );

    expect(line).toContain(
      "BowlerCredit=false;"
    );
  });

  it("omits wicket details when absent", () => {
    const line = formatCommentaryFact(
      createFacts(),
      0
    );

    expect(line).not.toContain("Dismissed=");
    expect(line).not.toContain("Dismissal=");
    expect(line).not.toContain("BowlerCredit=");
  });

  it("includes free-hit information", () => {
    const line = formatCommentaryFact(
      createFacts({
        isFreeHit: true,
      }),
      0
    );

    expect(line).toContain("FreeHit=true;");
  });

  it("omits inactive free-hit information", () => {
    expect(
      formatCommentaryFact(createFacts(), 0)
    ).not.toContain("FreeHit=");
  });

  it("includes innings completion", () => {
    const line = formatCommentaryFact(
      createFacts({
        inningsCompleted: true,
      }),
      0
    );

    expect(line).toContain(
      "InningsCompleted=true;"
    );
  });

  it("includes match completion", () => {
    const line = formatCommentaryFact(
      createFacts({
        inningsCompleted: true,
        matchCompleted: true,
      }),
      0
    );

    expect(line).toContain(
      "MatchCompleted=true;"
    );
  });

  it("omits inactive completion flags", () => {
    const line = formatCommentaryFact(
      createFacts(),
      0
    );

    expect(line).not.toContain(
      "InningsCompleted="
    );

    expect(line).not.toContain(
      "MatchCompleted="
    );
  });

  it("omits unnecessary score metadata", () => {
    const line = formatCommentaryFact(
      createFacts({
        teamRuns: 150,
        teamWickets: 5,
        target: 180,
      }),
      0
    );

    expect(line).not.toContain("150");
    expect(line).not.toContain("180");
    expect(line).not.toContain("Target=");
    expect(line).not.toContain("TeamRuns=");
  });
});

describe("Commentary prompt construction", () => {
  it("uses the commentary task", () => {
    const request = buildCommentaryPrompt([
      createFacts(),
    ]);

    expect(request.task).toBe("commentary");
  });

  it("creates exactly two messages", () => {
    const request = buildCommentaryPrompt([
      createFacts(),
    ]);

    expect(request.messages).toHaveLength(2);
  });

  it("includes the system instructions", () => {
    const request = buildCommentaryPrompt([
      createFacts(),
    ]);

    expect(request.messages[0]).toEqual({
      role: "system",
      content: COMMENTARY_SYSTEM_PROMPT,
    });
  });

  it("places delivery facts in the user message", () => {
    const request = buildCommentaryPrompt([
      createFacts(),
    ]);

    expect(request.messages[1].role)
      .toBe("user");

    expect(request.messages[1].content)
      .toContain("Batter=Arjun Varma;");
  });

  it("supports a single delivery", () => {
    const request = buildCommentaryPrompt([
      createFacts(),
    ]);

    expect(
      request.messages[1].content.split("\n")
    ).toHaveLength(1);
  });

  it("supports a complete batch", () => {
    const request = buildCommentaryPrompt(
      createBatch(COMMENTARY_BATCH_SIZE)
    );

    expect(
      request.messages[1].content.split("\n")
    ).toHaveLength(COMMENTARY_BATCH_SIZE);
  });

  it("numbers each delivery correctly", () => {
    const request = buildCommentaryPrompt(
      createBatch(8)
    );

    const lines =
      request.messages[1].content.split("\n");

    lines.forEach((line, index) => {
      expect(
        line.startsWith(`${index + 1}.`)
      ).toBe(true);
    });
  });

  it("uses local numbering for historical sequences", () => {
    const request = buildCommentaryPrompt(
      createBatch(3, 6101)
    );

    const content = request.messages[1].content;

    expect(content).not.toContain("6101");
    expect(content).not.toContain("6102");
    expect(content).not.toContain("6103");

    expect(content).toMatch(/^1\./);
  });

  it("supports batches crossing match cycles", () => {
    const facts = [
      createFacts({
        seq: 100,
        cycle: 1,
        inningsCompleted: true,
        matchCompleted: true,
      }),
      createFacts({
        seq: 101,
        cycle: 2,
      }),
    ];

    expect(
      buildCommentaryPrompt(facts)
        .messages[1].content.split("\n")
    ).toHaveLength(2);
  });

  it("preserves delivery order", () => {
    const facts = [
      createFacts({
        seq: 1,
        batterRuns: 6,
        totalRuns: 6,
      }),
      createFacts({
        seq: 2,
        batterRuns: 0,
        totalRuns: 0,
      }),
    ];

    const lines = buildCommentaryPrompt(facts)
      .messages[1].content.split("\n");

    expect(lines[0]).toContain("BatterRuns=6;");
    expect(lines[1]).toContain("BatterRuns=0;");
  });

  it("does not mutate input facts", () => {
    const facts = createBatch(3);
    const original = structuredClone(facts);

    buildCommentaryPrompt(facts);

    expect(facts).toEqual(original);
  });
});

describe("Invalid commentary batches", () => {
  it("rejects an empty batch", () => {
    expect(() =>
      buildCommentaryPrompt([])
    ).toThrow("Invalid commentary batch size");
  });

  it("rejects oversized batches", () => {
    expect(() =>
      buildCommentaryPrompt(
        createBatch(COMMENTARY_BATCH_SIZE + 1)
      )
    ).toThrow("Invalid commentary batch size");
  });

  it("rejects duplicate sequences", () => {
    expect(() =>
      buildCommentaryPrompt([
        createFacts({ seq: 1 }),
        createFacts({ seq: 1 }),
      ])
    ).toThrow(
      "Commentary deliveries must be contiguous"
    );
  });

  it("rejects missing sequences", () => {
    expect(() =>
      buildCommentaryPrompt([
        createFacts({ seq: 1 }),
        createFacts({ seq: 3 }),
      ])
    ).toThrow(
      "Commentary deliveries must be contiguous"
    );
  });

  it("rejects reversed sequences", () => {
    expect(() =>
      buildCommentaryPrompt([
        createFacts({ seq: 2 }),
        createFacts({ seq: 1 }),
      ])
    ).toThrow(
      "Commentary deliveries must be contiguous"
    );
  });

  it.each([
    0,
    -1,
    1.5,
    Infinity,
    NaN,
    Number.MAX_SAFE_INTEGER + 1,
  ])("rejects invalid sequence %s", seq => {
    expect(() =>
      buildCommentaryPrompt([
        createFacts({ seq }),
      ])
    ).toThrow("Invalid commentary sequence");
  });
});

describe("Commentary prompt safeguards", () => {
  it("instructs AI to use only provided facts", () => {
    expect(COMMENTARY_SYSTEM_PROMPT)
      .toContain("Use only explicitly provided facts");
  });

  it("prohibits invented match details", () => {
    expect(COMMENTARY_SYSTEM_PROMPT)
      .toContain("Never invent shot directions");

    expect(COMMENTARY_SYSTEM_PROMPT)
      .toContain("crowd reactions");
  });

  it("distinguishes batter runs from extras", () => {
    expect(COMMENTARY_SYSTEM_PROMPT)
      .toContain("Do not confuse batter runs with extras");
  });

  it("prevents incorrect run-out attribution", () => {
    expect(COMMENTARY_SYSTEM_PROMPT)
      .toContain("A run-out is not a bowler's wicket");
  });

  it("requires one line per delivery", () => {
    expect(COMMENTARY_SYSTEM_PROMPT)
      .toContain("exactly one numbered line per delivery");
  });

  it("limits commentary length", () => {
    expect(COMMENTARY_SYSTEM_PROMPT)
      .toContain("Maximum twelve words");
  });

  it("requires commentary-only output", () => {
    expect(COMMENTARY_SYSTEM_PROMPT)
      .toContain("Return numbered commentary lines only");
  });
});
