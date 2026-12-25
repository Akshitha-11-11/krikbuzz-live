
import type { AIProvider } from "../providers/ai-provider";

import type {
  AskContext,
  AskResponse,
} from "../../../types/ask";

import {
  filterRelevantCandidates,
} from "./ask-relevance";

import {
  buildAnswerCandidates,
  buildAskPrompt,
  UNKNOWN_ANSWER,
} from "./ask-prompt";

export class AskService {
  constructor(
    private readonly provider: AIProvider
  ) {}

  async answer(
    question: string,
    context: AskContext
  ): Promise<AskResponse> {
    const metadata = {
      matchId: context.matchId,
      cycle: context.cycle,
      asOfSequence: context.sequence,
    };

    const candidates = filterRelevantCandidates(
      question,
      buildAnswerCandidates(context)
    );

    if (candidates.length === 0) {
      return {
        ...metadata,
        answer: UNKNOWN_ANSWER,
        grounded: false,
        source: "fallback",
      };
    }

    try {
      const response = await this.provider.generate(
        buildAskPrompt(question, candidates)
      );

      const selection = response.text
        .trim()
        .toUpperCase();

      const selected = candidates.find(
        candidate => candidate.id === selection
      );

      if (selected) {
        return {
          ...metadata,
          answer: selected.answer,
          grounded: true,
          source: "ai",
        };
      }

      return {
        ...metadata,
        answer: UNKNOWN_ANSWER,
        grounded: false,
        source: "ai",
      };
    } catch {
      // Use a conservative deterministic fallback
      // for simple, explicitly supported questions.
      const normalized = question
        .trim()
        .toLowerCase()
        .replace(/[?!.]+$/, "");

      const safeFallbackQuestions = [
        /^(what is|what's) the current score$/,
        /^how many balls (are )?(left|remaining)$/,
        /^which teams are playing$/,
        /^what happened in the last over$/,
        /^what is the current target$/,
      ];

      if (
        candidates.length === 1 &&
        safeFallbackQuestions.some(
          pattern => pattern.test(normalized)
        )
      ) {
        return {
          ...metadata,
          answer: candidates[0].answer,
          grounded: true,
          source: "fallback",
        };
      }

      return {
        ...metadata,
        answer:
          "The AI assistant is temporarily unavailable. Please try again later.",
        grounded: false,
        source: "fallback",
      };
    }
  }
}
