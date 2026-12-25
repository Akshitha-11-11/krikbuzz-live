
import type {
  SummaryFacts,
  SummaryCandidate,
  HighlightCategory,
} from "../../../types/summary";

import type {
  AIRequest,
} from "../ai.types";

export function buildSummaryCandidates(
  facts: SummaryFacts
): SummaryCandidate[] {
  const candidates: SummaryCandidate[] = [];

  function add(
    category: HighlightCategory,
    text: string,
    priority: number
  ) {
    candidates.push({
      id: `H${candidates.length + 1}`,
      category,
      text,
      priority,
    });
  }

  // 1. Overall innings performance.

  add(
    "scoring",
    `${facts.battingTeam} finished on ` +
      `${facts.runs}/${facts.wickets} in ` +
      `${facts.overs} overs at a run rate ` +
      `of ${facts.runRate.toFixed(2)}.`,
    80
  );

  // 2. Individual batting performances.

  for (const batter of facts.topBatters) {
    const milestone =
      batter.runs >= 100
        ? "a century"
        : batter.runs >= 50
          ? "a half-century"
          : null;

    add(
      "batting",
      `${batter.name} scored ${batter.runs} ` +
        `from ${batter.balls} balls` +
        (milestone
          ? `, reaching ${milestone}.`
          : "."),
      batter.runs >= 100
        ? 100
        : batter.runs >= 50
          ? 95
          : batter.runs >= 30
            ? 85
            : 65
    );

    if (
      batter.balls >= 10 &&
      batter.strikeRate >= 180
    ) {
      add(
        "milestone",
        `${batter.name} scored at a strike ` +
          `rate of ${batter.strikeRate.toFixed(2)} ` +
          `across ${batter.balls} balls.`,
        82
      );
    }
  }

  // 3. Bowling performances.

  for (const bowler of facts.topBowlers) {
    if (bowler.wickets > 0) {
      add(
        "bowling",
        `${bowler.name} took ${bowler.wickets} ` +
          `${bowler.wickets === 1
            ? "wicket"
            : "wickets"} while conceding ` +
          `${bowler.runsConceded} runs.`,
        bowler.wickets >= 5
          ? 100
          : bowler.wickets >= 3
            ? 95
            : bowler.wickets >= 2
              ? 85
              : 70
      );
    }

    if (
      bowler.legalBalls >= 12 &&
      bowler.economy !== null &&
      bowler.economy <= 6
    ) {
      add(
        "bowling",
        `${bowler.name} maintained an economy ` +
          `of ${bowler.economy.toFixed(2)} ` +
          `across ${bowler.legalBalls} legal balls.`,
        83
      );
    }
  }

  // 4. Boundary contribution.

  const boundaryRuns =
    facts.fours * 4 + facts.sixes * 6;

  if (facts.runs > 0 && boundaryRuns > 0) {
    const percentage = (
      boundaryRuns / facts.runs * 100
    ).toFixed(1);

    add(
      "boundaries",
      `${facts.fours} fours and ${facts.sixes} ` +
        `sixes contributed ${boundaryRuns} runs, ` +
        `accounting for ${percentage}% of the total.`,
      boundaryRuns / facts.runs >= 0.6
        ? 85
        : 70
    );
  }

  // 5. Extras and bowling discipline.

  add(
    "scoring",
    `${facts.bowlingTeam} conceded ` +
      `${facts.extras} extras during the innings.`,
    facts.extras >= 15 ? 78 : 40
  );

  // 6. Wicket preservation.

  add(
    "milestone",
    facts.wickets === 10
      ? `${facts.battingTeam} were bowled out.`
      : `${facts.battingTeam} lost ` +
        `${facts.wickets} wickets during the innings.`,
    facts.wickets === 10 ? 85 : 45
  );

  // 7. First-innings target.

  if (facts.innings === 1) {
    add(
      "result",
      `${facts.bowlingTeam} need ` +
        `${facts.runs + 1} runs to win.`,
      90
    );
  }

  // 8. Final match result.

  if (facts.result) {
    add(
      "result",
      facts.result,
      110
    );
  }

  return candidates.sort(
    (a, b) => b.priority - a.priority
  );
}

export function buildSummaryPrompt(
  facts: SummaryFacts,
  candidates: SummaryCandidate[]
): AIRequest {
  return {
    task: "summary",

    messages: [
      {
        role: "system",
        content: `
You are a professional cricket match editor.

Select exactly three distinct highlights from
the supplied verified candidates.

Requirements:
- Prioritize meaningful cricket performances.
- Include different highlight categories.
- Include the match result when available.
- Prefer exceptional batting and bowling.
- Avoid repetitive descriptions.
- Do not invent or modify any statistics.
- Return only three candidate IDs separated
  by commas.

Example: H1,H4,H7
        `.trim(),
      },
      {
        role: "user",
        content: JSON.stringify({
          innings: facts.innings,
          battingTeam: facts.battingTeam,
          bowlingTeam: facts.bowlingTeam,
          candidates,
        }),
      },
    ],

    maxTokens: 32,
    temperature: 0,
  };
}
