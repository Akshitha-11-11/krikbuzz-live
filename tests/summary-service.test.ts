
import {
  describe,
  it,
  expect,
} from "vitest";

import type {
  SummaryFacts,
} from "../src/server/types/summary";

import type {
  AIProvider,
} from "../src/server/services/ai/providers/ai-provider";

import {
  buildSummaryCandidates,
  buildSummaryPrompt,
} from "../src/server/services/ai/summary/summary-prompt";

import {
  SummaryService,
  parseSummarySelection,
  selectFallbackHighlights,
} from "../src/server/services/ai/summary/summary.service";

const facts: SummaryFacts = {
  matchId: "demo",
  cycle: 1,
  innings: 1,
  asOfSequence: 128,

  battingTeam: "Hyderabad Hawks",
  bowlingTeam: "Mumbai Titans",

  runs: 180,
  wickets: 6,
  legalBalls: 120,
  overs: "20.0",
  extras: 10,
  runRate: 9,

  fours: 15,
  sixes: 8,
  target: null,

  topBatters: [
    {
      name: "Arjun Varma",
      runs: 75,
      balls: 40,
      fours: 7,
      sixes: 4,
      strikeRate: 187.5,
    },
  ],

  topBowlers: [
    {
      name: "Varun Das",
      wickets: 3,
      runsConceded: 24,
      legalBalls: 24,
      economy: 6,
    },
  ],

  result: null,
};

function mockProvider(
  text: string
): AIProvider {
  return {
    name: "mock",

    async generate() {
      return {
        text,
        model: "test-model",
        provider: "mock",
        durationMs: 1,

        usage: {
          inputTokens: 100,
          outputTokens: 10,
          totalTokens: 110,
          neurons: null,
        },
      };
    },
  };
}

const candidates =
  buildSummaryCandidates(facts);

function findCandidate(category: string) {
  const candidate = candidates.find(
    item => item.category === category
  );

  if (!candidate) {
    throw new Error(
      `Missing category: ${category}`
    );
  }

  return candidate;
}

const batting = findCandidate("batting");
const bowling = findCandidate("bowling");
const scoring = findCandidate("scoring");

const validSelection = [
  batting.id,
  bowling.id,
  scoring.id,
].join(",");

describe("Summary candidate generation", () => {
  it("includes the final innings score", () => {
    expect(
      candidates.some(
        item => item.text.includes("180/6")
      )
    ).toBe(true);
  });

  it("recognizes a half-century", () => {
    expect(batting.text)
      .toContain("half-century");
  });

  it("recognizes three wickets", () => {
    expect(bowling.text)
      .toContain("3 wickets");
  });

  it("calculates boundary contribution", () => {
    const boundary =
      findCandidate("boundaries");

    expect(boundary.text)
      .toContain("108 runs");

    expect(boundary.text)
      .toContain("60.0%");
  });

  it("calculates the chase target", () => {
    expect(
      findCandidate("result").text
    ).toContain("181 runs");
  });

  it("creates unique candidate IDs", () => {
    expect(
      new Set(
        candidates.map(item => item.id)
      ).size
    ).toBe(candidates.length);
  });

  it("ranks candidates by priority", () => {
    for (
      let index = 1;
      index < candidates.length;
      index++
    ) {
      expect(
        candidates[index - 1].priority
      ).toBeGreaterThanOrEqual(
        candidates[index].priority
      );
    }
  });

  it("uses the summary AI task", () => {
    const prompt = buildSummaryPrompt(
      facts,
      candidates
    );

    expect(prompt.task).toBe("summary");
    expect(prompt.maxTokens).toBe(32);
  });
});

describe("Summary response validation", () => {
  it("accepts three valid IDs", () => {
    expect(
      parseSummarySelection(
        validSelection,
        candidates
      )
    ).toHaveLength(3);
  });

  it("accepts lowercase IDs and spacing", () => {
    expect(
      parseSummarySelection(
        validSelection
          .toLowerCase()
          .replaceAll(",", ", "),
        candidates
      )
    ).toHaveLength(3);
  });

  it("rejects duplicate IDs", () => {
    expect(
      parseSummarySelection(
        `${batting.id},${batting.id},${bowling.id}`,
        candidates
      )
    ).toBeNull();
  });

  it("rejects unknown IDs", () => {
    expect(
      parseSummarySelection(
        `${batting.id},${bowling.id},H999`,
        candidates
      )
    ).toBeNull();
  });

  it("rejects fewer than three IDs", () => {
    expect(
      parseSummarySelection(
        `${batting.id},${bowling.id}`,
        candidates
      )
    ).toBeNull();
  });

  it("rejects generated prose", () => {
    expect(
      parseSummarySelection(
        "Arjun scored 200 runs.",
        candidates
      )
    ).toBeNull();
  });

  it("rejects repetitive categories", () => {
    const scoringCandidates =
      candidates.filter(
        item => item.category === "scoring"
      );

    expect(
      parseSummarySelection(
        [
          scoringCandidates[0].id,
          scoringCandidates[1].id,
          batting.id,
        ].join(","),
        candidates
      )
    ).toBeNull();
  });

  it("requires the final match result", () => {
    const completed =
      buildSummaryCandidates({
        ...facts,
        innings: 2,
        result:
          "Hyderabad Hawks won by 20 runs.",
      });

    const selection = [
      completed.find(
        item => item.category === "batting"
      )!.id,

      completed.find(
        item => item.category === "bowling"
      )!.id,

      completed.find(
        item => item.category === "scoring"
      )!.id,
    ].join(",");

    expect(
      parseSummarySelection(
        selection,
        completed
      )
    ).toBeNull();
  });
});

describe("Summary fallback", () => {
  it("returns exactly three highlights", () => {
    expect(
      selectFallbackHighlights(candidates)
    ).toHaveLength(3);
  });

  it("prefers different categories", () => {
    const highlights =
      selectFallbackHighlights(candidates);

    expect(
      new Set(
        highlights.map(item => item.category)
      ).size
    ).toBe(3);
  });

  it("preserves the final match result", () => {
    const completed =
      buildSummaryCandidates({
        ...facts,
        innings: 2,
        result:
          "Hyderabad Hawks won by 20 runs.",
      });

    const highlights =
      selectFallbackHighlights(completed);

    expect(
      highlights.some(
        item =>
          item.text ===
          "Hyderabad Hawks won by 20 runs."
      )
    ).toBe(true);
  });
});

describe("SummaryService", () => {
  it("returns AI-selected highlights", async () => {
    const service = new SummaryService(
      mockProvider(validSelection)
    );

    const result =
      await service.generate(facts);

    expect(result.status).toBe("ready");
    expect(result.model).toBe("test-model");
    expect(result.highlights).toHaveLength(3);
  });

  it("falls back for malformed output", async () => {
    const service = new SummaryService(
      mockProvider("invalid output")
    );

    const result =
      await service.generate(facts);

    expect(result.status).toBe("fallback");
    expect(result.model).toBeNull();
    expect(result.highlights).toHaveLength(3);
  });

  it("falls back when AI is unavailable", async () => {
    const service = new SummaryService({
      name: "failing-provider",

      async generate() {
        throw new Error("Quota exceeded");
      },
    });

    const result =
      await service.generate(facts);

    expect(result.status).toBe("fallback");
    expect(result.highlights).toHaveLength(3);
  });
});
