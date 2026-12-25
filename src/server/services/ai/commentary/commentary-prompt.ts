
import {
  COMMENTARY_BATCH_SIZE,
} from "../../../db/commentary.config";

import type {
  AIRequest,
} from "../ai.types";

import type {
  CommentaryFacts,
} from "./commentary.types";

export const COMMENTARY_SYSTEM_PROMPT = [
  "You are a factual cricket commentator.",
  "Write exactly one numbered line per delivery.",
  "Use the provided delivery number for each line.",
  "Use only explicitly provided facts.",
  "Never invent shot directions, crowd reactions,",
  "fielding actions, player emotions or records.",
  "Do not confuse batter runs with extras.",
  "A run-out is not a bowler's wicket.",
  "Mention the actual delivery outcome.",
  "Maximum twelve words per commentary line.",
  "Return numbered commentary lines only.",
  "Do not include headings, markdown or explanations.",
].join(" ");

export function formatCommentaryFact(
  facts: CommentaryFacts,
  index: number
): string {
  const parts: string[] = [
    `${index + 1}.`,
    `Batter=${facts.batterName};`,
    `Bowler=${facts.bowlerName};`,
    `Type=${facts.deliveryType};`,
    `BatterRuns=${facts.batterRuns};`,
    `Extras=${facts.extraRuns};`,
    `TotalRuns=${facts.totalRuns};`,
  ];

  if (facts.wicket) {
    parts.push(
      `Dismissed=${facts.wicket.playerName};`,
      `Dismissal=${facts.wicket.dismissalType};`,
      `BowlerCredit=${facts.wicket.creditedToBowler};`
    );
  }

  if (facts.isFreeHit) {
    parts.push("FreeHit=true;");
  }

  if (facts.inningsCompleted) {
    parts.push("InningsCompleted=true;");
  }

  if (facts.matchCompleted) {
    parts.push("MatchCompleted=true;");
  }

  return parts.join(" ");
}

export function buildCommentaryPrompt(
  facts: readonly CommentaryFacts[]
): AIRequest {
  if (
    facts.length < 1 ||
    facts.length > COMMENTARY_BATCH_SIZE
  ) {
    throw new Error(
      "Invalid commentary batch size"
    );
  }

  for (let i = 0; i < facts.length; i++) {
    if (
      !Number.isSafeInteger(facts[i].seq) ||
      facts[i].seq < 1
    ) {
      throw new Error(
        "Invalid commentary sequence"
      );
    }

    if (
      i > 0 &&
      facts[i].seq !== facts[i - 1].seq + 1
    ) {
      throw new Error(
        "Commentary deliveries must be contiguous"
      );
    }
  }

  const content = facts
    .map((fact, index) =>
      formatCommentaryFact(fact, index)
    )
    .join("\n");

  return {
    task: "commentary",

    messages: [
      {
        role: "system",
        content: COMMENTARY_SYSTEM_PROMPT,
      },
      {
        role: "user",
        content,
      },
    ],
  };
}
