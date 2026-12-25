
import type {
  CommentaryEntry,
} from "../../../types/commentary";

import type {
  AIProvider,
} from "../providers/ai-provider";

import type {
  AIResponse,
} from "../ai.types";

import {
  isAIError,
} from "../ai.errors";

import type {
  CommentaryFacts,
} from "./commentary.types";

import type {
  CommentaryGenerationOptions,
  CommentaryGenerationResult,
} from "./commentary-service.types";

import {
  buildCommentaryPrompt,
} from "./commentary-prompt";

import {
  parseCommentaryResponse,
} from "./commentary-parser";

import {
  validateCommentary,
} from "./commentary-validator";

import {
  generateFallbackBatch,
} from "./commentary-fallback";

import {
  buildCommentarySelectionPrompt,
  resolveCommentarySelections,
} from "./commentary-selection";

export class CommentaryService {
  constructor(
    private readonly provider: AIProvider
  ) {}

  async generate(
    facts: readonly CommentaryFacts[],
    options: CommentaryGenerationOptions
  ): Promise<CommentaryGenerationResult> {
    const startedAt = Date.now();

    // Validate batch size and sequence integrity.
    const generationRequest =
      buildCommentaryPrompt(facts);

    if (
      options.mode !== "generation" &&
      options.mode !== "selection" &&
      options.mode !== "fallback"
    ) {
      throw new Error(
        "Unsupported commentary mode"
      );
    }

    // Prepare factual replacements before
    // attempting any external AI request.
    const fallbackEntries =
      generateFallbackBatch(facts);

    if (options.mode === "fallback") {
      return {
        entries: fallbackEntries,
        mode: options.mode,

        readyCount: 0,
        fallbackCount: fallbackEntries.length,

        aiAttempted: false,

        model: null,
        provider: null,
        usage: null,
        errorCode: null,

        durationMs: Date.now() - startedAt,
      };
    }

    const selectionPrompt =
      options.mode === "selection"
        ? buildCommentarySelectionPrompt(facts)
        : null;

    const request =
      selectionPrompt?.request ??
      generationRequest;

    let response: AIResponse;

    try {
      response =
        await this.provider.generate(request);
    } catch (error) {
      return {
        entries: fallbackEntries,
        mode: options.mode,

        readyCount: 0,
        fallbackCount: fallbackEntries.length,

        aiAttempted: true,

        model: null,
        provider: this.provider.name,
        usage: null,

        errorCode: isAIError(error)
          ? error.code
          : "PROVIDER_ERROR",

        durationMs: Date.now() - startedAt,
      };
    }

    const candidates = new Map<number, string>();

    if (selectionPrompt) {
      const selections =
        resolveCommentarySelections(
          response.text,
          selectionPrompt.items
        );

      for (const [seq, text] of selections) {
        candidates.set(seq, text);
      }
    } else {
      const parsed =
        parseCommentaryResponse(
          response.text,
          facts
        );

      for (const entry of parsed.entries) {
        if (entry.valid) {
          candidates.set(
            entry.seq,
            entry.text
          );
        }
      }
    }

    const entries: CommentaryEntry[] =
      facts.map((fact, index) => {
        const candidate =
          candidates.get(fact.seq);

        if (candidate === undefined) {
          return fallbackEntries[index];
        }

        const validation =
          validateCommentary(
            candidate,
            fact
          );

        if (!validation.valid) {
          return fallbackEntries[index];
        }

        return {
          seq: fact.seq,
          text: validation.text,
          status: "ready",
        };
      });

    const readyCount = entries.filter(
      entry => entry.status === "ready"
    ).length;

    return {
      entries,
      mode: options.mode,

      readyCount,
      fallbackCount:
        entries.length - readyCount,

      aiAttempted: true,

      model: response.model,
      provider: response.provider,
      usage: response.usage,
      errorCode: null,

      durationMs: Date.now() - startedAt,
    };
  }
}
