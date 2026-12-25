
import type {
  CommentaryEntry,
} from "../../../types/commentary";

import type {
  CommentaryFacts,
} from "./commentary.types";

import {
  getCommentaryAlternatives,
} from "./commentary-alternatives";

import {
  validateCommentary,
} from "./commentary-validator";

export function generateFallbackCommentary(
  facts: CommentaryFacts
): CommentaryEntry {
  if (
    !Number.isSafeInteger(facts.seq) ||
    facts.seq < 1
  ) {
    throw new Error(
      "Invalid fallback commentary sequence"
    );
  }

  const alternatives =
    getCommentaryAlternatives(facts);

  if (alternatives.length === 0) {
    throw new Error(
      "No factual commentary alternatives"
    );
  }

  const index =
    (facts.seq - 1) % alternatives.length;

  const selected = alternatives[index];

  const validation =
    validateCommentary(selected, facts);

  if (!validation.valid) {
    throw new Error(
      "Invalid factual fallback commentary"
    );
  }

  return {
    seq: facts.seq,
    text: validation.text,
    status: "fallback",
  };
}

export function generateFallbackBatch(
  facts: readonly CommentaryFacts[]
): CommentaryEntry[] {
  return facts.map(
    fact => generateFallbackCommentary(fact)
  );
}
