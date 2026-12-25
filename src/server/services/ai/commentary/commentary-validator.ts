
import {
  MAX_COMMENTARY_LENGTH,
} from "../../../db/commentary.config";

import {
  MAX_COMMENTARY_WORDS,
} from "./commentary-parser";

import {
  getCommentaryAlternatives,
} from "./commentary-alternatives";

import type {
  CommentaryFacts,
} from "./commentary.types";

export type CommentaryValidationResult =
  | {
      valid: true;
      text: string;
    }
  | {
      valid: false;
      reason:
        | "empty"
        | "too_long"
        | "invalid_characters"
        | "unsupported_commentary";
    };

export function normalizeCommentary(
  text: string
): string {
  return text
    .trim()
    .toLowerCase()
    .replace(/[’‘]/gu, "'")
    .replace(/[.!?,;:]/gu, " ")
    .replace(/\s+/gu, " ")
    .trim();
}

export function validateCommentary(
  text: string,
  facts: CommentaryFacts
): CommentaryValidationResult {
  if (
    typeof text !== "string" ||
    !text.trim()
  ) {
    return {
      valid: false,
      reason: "empty",
    };
  }

  if (
    /[\u0000-\u001f\u007f-\u009f\u2028\u2029\u202a-\u202e\u2066-\u2069<>`]/u.test(text)
  ) {
    return {
      valid: false,
      reason: "invalid_characters",
    };
  }

  const trimmed = text.trim();

  if (
    trimmed.length > MAX_COMMENTARY_LENGTH ||
    trimmed.split(/\s+/).length >
      MAX_COMMENTARY_WORDS
  ) {
    return {
      valid: false,
      reason: "too_long",
    };
  }

  const normalized =
    normalizeCommentary(trimmed);

  const alternatives =
    getCommentaryAlternatives(facts);

  const matched = alternatives.find(
    alternative =>
      normalizeCommentary(alternative) ===
      normalized
  );

  if (!matched) {
    return {
      valid: false,
      reason: "unsupported_commentary",
    };
  }

  return {
    valid: true,
    text: matched,
  };
}
