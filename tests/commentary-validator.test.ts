
import {
  describe,
  it,
  expect,
} from "vitest";

import {
  validateCommentary,
  normalizeCommentary,
} from "../src/server/services/ai/commentary/commentary-validator";

import {
  getCommentaryAlternatives,
} from "../src/server/services/ai/commentary/commentary-alternatives";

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
  }
): CommentaryFacts {
  const match = createDemoMatch();

  const { event } = processDelivery(
    match,
    outcome,
    match.updatedAt + 2800
  );

  return extractCommentaryFacts(event);
}

function createRunFacts(
  runs: number
): CommentaryFacts {
  return createFacts({
    type: "normal",
    batterRuns: runs,
    extraRuns: 0,
    wicket: null,
  });
}

describe("Commentary normalization", () => {
  it("normalizes capitalization", () => {
    expect(
      normalizeCommentary("FOUR RUNS")
    ).toBe("four runs");
  });

  it("normalizes punctuation", () => {
    expect(
      normalizeCommentary("Four! Runs.")
    ).toBe("four runs");
  });

  it("normalizes repeated spaces", () => {
    expect(
      normalizeCommentary("  Four   runs  ")
    ).toBe("four runs");
  });

  it("normalizes curly apostrophes", () => {
    expect(
      normalizeCommentary("Batter’s score")
    ).toBe("batter's score");
  });

  it("preserves meaningful hyphens", () => {
    expect(
      normalizeCommentary("No-ball!")
    ).toBe("no-ball");
  });
});

describe("Valid normal commentary", () => {
  it.each([
    "Four runs for Arjun Varma.",
    "Arjun Varma scores four.",
    "Arjun Varma scores four runs.",
    "Four! Arjun Varma finds the boundary.",
    "Boundary! Four runs for Arjun Varma.",
    "4 runs for Arjun Varma.",
  ])("accepts supported commentary: %s", text => {
    expect(
      validateCommentary(text, createFacts())
        .valid
    ).toBe(true);
  });

  it("accepts capitalization differences", () => {
    expect(
      validateCommentary(
        "ARJUN VARMA SCORES FOUR!",
        createFacts()
      )
    ).toEqual({
      valid: true,
      text: "Arjun Varma scores four.",
    });
  });

  it("accepts surrounding spaces", () => {
    expect(
      validateCommentary(
        "  Four runs for Arjun Varma.  ",
        createFacts()
      ).valid
    ).toBe(true);
  });

  it("returns canonical commentary", () => {
    expect(
      validateCommentary(
        "four runs for arjun varma!!!",
        createFacts()
      )
    ).toEqual({
      valid: true,
      text: "Four runs for Arjun Varma.",
    });
  });

  it.each([
    [0, "Dot ball."],
    [1, "A single for Arjun Varma."],
    [2, "Two runs for Arjun Varma."],
    [3, "Three runs for Arjun Varma."],
    [4, "Four runs for Arjun Varma."],
    [6, "Six runs for Arjun Varma."],
  ] as const)(
    "accepts commentary for %i runs",
    (runs, text) => {
      expect(
        validateCommentary(
          text,
          createRunFacts(runs)
        ).valid
      ).toBe(true);
    }
  );
});

describe("Incorrect scoring commentary", () => {
  it.each([
    "Six runs for Arjun Varma.",
    "A single for Arjun Varma.",
    "Two runs for Arjun Varma.",
    "Three runs for Arjun Varma.",
    "Five runs for Arjun Varma.",
    "Dot ball.",
    "Arjun Varma scores no runs.",
    "Wide ball from Harsh Yadav.",
    "No-ball from Harsh Yadav.",
    "Wicket! Arjun Varma is bowled.",
  ])("rejects incorrect outcome: %s", text => {
    expect(
      validateCommentary(text, createFacts())
    ).toEqual({
      valid: false,
      reason: "unsupported_commentary",
    });
  });
});

describe("Hallucination protection", () => {
  it.each([
    "Four runs through cover.",
    "Arjun Varma scores four through midwicket.",
    "Four runs as the crowd erupts.",
    "Arjun Varma scores four to reach his century.",
    "Arjun Varma celebrates his boundary.",
    "Four runs after a dropped catch.",
    "Arjun Varma scores four with a reverse sweep.",
    "Four runs off a brilliant cover drive.",
    "Four runs to win the match.",
    "Arjun Varma breaks a world record.",
    "Four runs for Arjun Varma. What a shot!",
    "Harsh Yadav scores four.",
    "Rohan Reddy scores four.",
    "Virat Kohli scores four.",
    "Arjun Varma scores four and takes a wicket.",
  ])("rejects unsupported claims: %s", text => {
    expect(
      validateCommentary(text, createFacts())
    ).toEqual({
      valid: false,
      reason: "unsupported_commentary",
    });
  });
});

describe("Extras commentary validation", () => {
  it("accepts a wide", () => {
    const facts = createFacts({
      type: "wide",
      batterRuns: 0,
      extraRuns: 1,
      wicket: null,
    });

    expect(
      validateCommentary(
        "Wide ball from Harsh Yadav.",
        facts
      ).valid
    ).toBe(true);
  });

  it("rejects wide extras as batter runs", () => {
    const facts = createFacts({
      type: "wide",
      batterRuns: 0,
      extraRuns: 1,
      wicket: null,
    });

    expect(
      validateCommentary(
        "A single for Arjun Varma.",
        facts
      ).valid
    ).toBe(false);
  });

  it("accepts a no-ball", () => {
    const facts = createFacts({
      type: "no-ball",
      batterRuns: 0,
      extraRuns: 1,
      wicket: null,
    });

    expect(
      validateCommentary(
        "No-ball from Harsh Yadav.",
        facts
      ).valid
    ).toBe(true);
  });

  it("accepts no-ball batter runs", () => {
    const facts = createFacts({
      type: "no-ball",
      batterRuns: 4,
      extraRuns: 1,
      wicket: null,
    });

    expect(
      validateCommentary(
        "4 runs for Arjun Varma, plus a no-ball.",
        facts
      ).valid
    ).toBe(true);
  });

  it("rejects no-ball extras as batter runs", () => {
    const facts = createFacts({
      type: "no-ball",
      batterRuns: 4,
      extraRuns: 1,
      wicket: null,
    });

    expect(
      validateCommentary(
        "Arjun Varma scores five runs.",
        facts
      ).valid
    ).toBe(false);
  });

  it.each(["bye", "leg-bye"] as const)(
    "accepts correct %s commentary",
    type => {
      const facts = createFacts({
        type,
        batterRuns: 0,
        extraRuns: 2,
        wicket: null,
      });

      const label =
        type === "bye" ? "byes" : "leg-byes";

      expect(
        validateCommentary(
          `2 ${label} added.`,
          facts
        ).valid
      ).toBe(true);
    }
  );

  it.each(["bye", "leg-bye"] as const)(
    "rejects %s extras as batter runs",
    type => {
      const facts = createFacts({
        type,
        batterRuns: 0,
        extraRuns: 2,
        wicket: null,
      });

      expect(
        validateCommentary(
          "Two runs for Arjun Varma.",
          facts
        ).valid
      ).toBe(false);
    }
  );
});

describe("Wicket commentary validation", () => {
  it.each([
    "bowled",
    "caught",
    "lbw",
    "stumped",
    "run-out",
  ] as const)(
    "accepts actual dismissal: %s",
    type => {
      const facts = createFacts({
        type: "normal",
        batterRuns: 0,
        extraRuns: 0,
        wicket: {
          playerId: "hyh-01",
          type,
          creditedToBowler: type !== "run-out",
        },
      });

      expect(
        validateCommentary(
          `Wicket! Arjun Varma is ${type}.`,
          facts
        ).valid
      ).toBe(true);
    }
  );

  it("accepts a credited bowler dismissal", () => {
    const facts = createFacts({
      type: "normal",
      batterRuns: 0,
      extraRuns: 0,
      wicket: {
        playerId: "hyh-01",
        type: "bowled",
        creditedToBowler: true,
      },
    });

    expect(
      validateCommentary(
        "Harsh Yadav bowls Arjun Varma.",
        facts
      ).valid
    ).toBe(true);
  });

  it("rejects incorrect dismissal methods", () => {
    const facts = createFacts({
      type: "normal",
      batterRuns: 0,
      extraRuns: 0,
      wicket: {
        playerId: "hyh-01",
        type: "bowled",
        creditedToBowler: true,
      },
    });

    expect(
      validateCommentary(
        "Wicket! Arjun Varma is caught.",
        facts
      ).valid
    ).toBe(false);
  });

  it("rejects incorrect dismissed players", () => {
    const facts = createFacts({
      type: "normal",
      batterRuns: 0,
      extraRuns: 0,
      wicket: {
        playerId: "hyh-01",
        type: "bowled",
        creditedToBowler: true,
      },
    });

    expect(
      validateCommentary(
        "Wicket! Rohan Reddy is bowled.",
        facts
      ).valid
    ).toBe(false);
  });

  it("rejects bowler credit for a run-out", () => {
    const facts = createFacts({
      type: "normal",
      batterRuns: 0,
      extraRuns: 0,
      wicket: {
        playerId: "hyh-01",
        type: "run-out",
        creditedToBowler: false,
      },
    });

    expect(
      validateCommentary(
        "Harsh Yadav dismisses Arjun Varma, run-out.",
        facts
      ).valid
    ).toBe(false);
  });

  it("accepts natural run-out wording", () => {
    const facts = createFacts({
      type: "normal",
      batterRuns: 0,
      extraRuns: 0,
      wicket: {
        playerId: "hyh-01",
        type: "run-out",
        creditedToBowler: false,
      },
    });

    expect(
      validateCommentary(
        "Arjun Varma is run out.",
        facts
      ).valid
    ).toBe(true);
  });
});

describe("Commentary safety restrictions", () => {
  it.each(["", " ", "\n"])(
    "rejects empty commentary %#",
    text => {
      expect(
        validateCommentary(text, createFacts())
      ).toEqual({
        valid: false,
        reason: "empty",
      });
    }
  );

  it("rejects excessively long commentary", () => {
    expect(
      validateCommentary(
        "a".repeat(281),
        createFacts()
      )
    ).toEqual({
      valid: false,
      reason: "too_long",
    });
  });

  it("rejects more than twelve words", () => {
    expect(
      validateCommentary(
        Array(13).fill("word").join(" "),
        createFacts()
      )
    ).toEqual({
      valid: false,
      reason: "too_long",
    });
  });

  it.each([
    "<script>alert(1)</script>",
    "<b>Four runs</b>",
    "Four `runs`.",
    "Four\u0000runs.",
    "Four\u202eruns.",
    "Four\u2066runs.",
    "Four\truns.",
    "Four\nruns.",
  ])("rejects unsafe characters %#", text => {
    expect(
      validateCommentary(text, createFacts())
    ).toEqual({
      valid: false,
      reason: "invalid_characters",
    });
  });

  it("handles unexpected non-string input", () => {
    expect(
      validateCommentary(
        null as unknown as string,
        createFacts()
      )
    ).toEqual({
      valid: false,
      reason: "empty",
    });
  });
});

describe("Commentary alternatives consistency", () => {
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
    "produces valid alternatives for outcome %#",
    outcome => {
      const facts = createFacts(outcome);

      const alternatives =
        getCommentaryAlternatives(facts);

      expect(alternatives.length)
        .toBeGreaterThan(0);

      for (const text of alternatives) {
        expect(text.length)
          .toBeLessThanOrEqual(280);

        expect(text.split(/\s+/).length)
          .toBeLessThanOrEqual(12);

        expect(
          validateCommentary(text, facts).valid
        ).toBe(true);
      }
    }
  );

  it("does not mutate delivery facts", () => {
    const facts = createFacts();
    const original = structuredClone(facts);

    getCommentaryAlternatives(facts);

    validateCommentary(
      "Four runs for Arjun Varma.",
      facts
    );

    expect(facts).toEqual(original);
  });

  it("produces deterministic alternatives", () => {
    const facts = createFacts();

    expect(
      getCommentaryAlternatives(facts)
    ).toEqual(
      getCommentaryAlternatives(facts)
    );
  });
});
