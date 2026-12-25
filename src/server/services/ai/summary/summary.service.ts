
import type {
  AIProvider,
} from "../providers/ai-provider";

import type {
  SummaryFacts,
  SummaryCandidate,
  SummaryHighlight,
} from "../../../types/summary";
import { isAIError } from "../ai.errors";

import {
  buildSummaryCandidates,
  buildSummaryPrompt,
} from "./summary-prompt";

export interface SummaryGenerationResult {
  highlights: SummaryHighlight[];
  status: "ready" | "fallback";
  model: string | null;
}

function toHighlight(
  candidate: SummaryCandidate
): SummaryHighlight {
  return {
    category: candidate.category,
    text: candidate.text,
  };
}

export function selectFallbackHighlights(
  candidates: SummaryCandidate[]
): SummaryHighlight[] {
  const selected: SummaryCandidate[] = [];

  const ranked = [...candidates].sort(
    (a, b) => b.priority - a.priority
  );

  const usedCategories = new Set<string>();

  // Prefer category diversity.

  for (const candidate of ranked) {
    if (
      usedCategories.has(candidate.category)
    ) {
      continue;
    }

    selected.push(candidate);

    usedCategories.add(candidate.category);

    if (selected.length === 3) {
      break;
    }
  }

  // Fill remaining positions if necessary.

  if (selected.length < 3) {
    for (const candidate of ranked) {
      if (
        selected.some(
          item =>
            item.id === candidate.id ||
            item.text === candidate.text
        )
      ) {
        continue;
      }

      selected.push(candidate);

      if (selected.length === 3) {
        break;
      }
    }
  }

  if (selected.length !== 3) {
    throw new Error(
      "Insufficient summary candidates"
    );
  }

  return selected.map(toHighlight);
}

export function parseSummarySelection(
  response: string,
  candidates: SummaryCandidate[]
): SummaryHighlight[] | null {
  const normalized = response
    .trim()
    .toUpperCase();

  if (
    !/^H\d+\s*,\s*H\d+\s*,\s*H\d+$/
      .test(normalized)
  ) {
    return null;
  }

  const ids = normalized
    .split(",")
    .map(id => id.trim());

  if (new Set(ids).size !== 3) {
    return null;
  }

  const selected: SummaryCandidate[] = [];

  for (const id of ids) {
    const candidate = candidates.find(
      item => item.id === id
    );

    if (!candidate) {
      return null;
    }

    selected.push(candidate);
  }

  const categories = new Set(
    selected.map(item => item.category)
  );

  if (categories.size !== 3) {
    return null;
  }

  // A completed match summary must
  // include its final result.

  const finalResult = candidates.find(
    item =>
      item.category === "result" &&
      item.priority === 110
  );

  if (
    finalResult &&
    !ids.includes(finalResult.id)
  ) {
    return null;
  }

  return selected.map(toHighlight);
}

export class SummaryService {
  constructor(
    private readonly provider: AIProvider
  ) {}

  async generate(
    facts: SummaryFacts
  ): Promise<SummaryGenerationResult> {
    const candidates =
      buildSummaryCandidates(facts);

    const fallback =
      selectFallbackHighlights(candidates);

    try {
      const response =
        await this.provider.generate(
          buildSummaryPrompt(
            facts,
            candidates
          )
        );

      const highlights =
        parseSummarySelection(
          response.text,
          candidates
        );

      if (!highlights) {
        console.warn(
          JSON.stringify({
            event: "summary_selection_invalid",
            matchId: facts.matchId,
            cycle: facts.cycle,
            innings: facts.innings,
          })
        );

        return {
          highlights: fallback,
          status: "fallback",
          model: null,
        };
      }

      return {
        highlights,
        status: "ready",
        model: response.model,
      };


} catch (error) {
  console.warn(
    JSON.stringify({
      event: "summary_ai_unavailable",
      matchId: facts.matchId,
      cycle: facts.cycle,
      innings: facts.innings,

      provider: this.provider.name,

      errorCode: isAIError(error)
        ? error.code
        : "UNEXPECTED_ERROR",

      retryable: isAIError(error)
        ? error.retryable
        : false,
    })
  );

  return {
    highlights: fallback,
    status: "fallback",
    model: null,
  };
}



    }
  }
