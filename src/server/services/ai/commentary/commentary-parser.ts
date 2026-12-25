
import {
  COMMENTARY_BATCH_SIZE,
  MAX_COMMENTARY_LENGTH,
} from "../../../db/commentary.config";

import type {
  CommentaryFacts,
  CommentaryParseResult,
  ParsedCommentaryEntry,
  CommentaryParseError,
} from "./commentary.types";

export const MAX_COMMENTARY_WORDS = 12;

export const MAX_AI_RESPONSE_LENGTH = 4096;

function validateCommentaryText(
  text: string
): CommentaryParseError | null {
  if (!text.trim()) {
    return "empty";
  }

  if (
    text.length > MAX_COMMENTARY_LENGTH ||
    text.trim().split(/\s+/).length >
      MAX_COMMENTARY_WORDS
  ) {
    return "too_long";
  }

  if (
    /[\u0000-\u001f\u007f-\u009f\u2028\u2029\u202a-\u202e\u2066-\u2069]/u.test(text) ||
    /[<>`]/u.test(text)
  ) {
    return "invalid_characters";
  }

  return null;
}

export function parseCommentaryResponse(
  response: string,
  facts: readonly CommentaryFacts[]
): CommentaryParseResult {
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
      facts[i].seq < 1 ||
      (
        i > 0 &&
        facts[i].seq !== facts[i - 1].seq + 1
      )
    ) {
      throw new Error(
        "Invalid commentary sequences"
      );
    }
  }

  const candidates = new Map<number, string>();

  const duplicates = new Set<number>();

  let unexpectedLineCount = 0;

  if (
    typeof response === "string" &&
    response.length <= MAX_AI_RESPONSE_LENGTH
  ) {
    const lines = response.split(/\r?\n/);

    for (const rawLine of lines) {
      const line = rawLine.trim();

      if (!line) {
        continue;
      }

      const match = line.match(
        /^([1-9]\d*)\s*[.)]\s*(.*)$/u
      );

      if (!match) {
        unexpectedLineCount++;
        continue;
      }

      const index = Number(match[1]);

      if (
        !Number.isSafeInteger(index) ||
        index < 1 ||
        index > facts.length
      ) {
        unexpectedLineCount++;
        continue;
      }

      if (candidates.has(index)) {
        duplicates.add(index);
        continue;
      }

      candidates.set(
        index,
        match[2].trim()
      );
    }
  } else {
    unexpectedLineCount++;
  }

  const entries: ParsedCommentaryEntry[] =
    facts.map((fact, position) => {
      const index = position + 1;

      if (duplicates.has(index)) {
        return {
          seq: fact.seq,
          index,
          valid: false,
          reason: "duplicate",
        };
      }

      const text = candidates.get(index);

      if (text === undefined) {
        return {
          seq: fact.seq,
          index,
          valid: false,
          reason: "missing",
        };
      }

      const error =
        validateCommentaryText(text);

      if (error) {
        return {
          seq: fact.seq,
          index,
          valid: false,
          reason: error,
        };
      }

      return {
        seq: fact.seq,
        index,
        valid: true,
        text,
      };
    });

  const validCount = entries.filter(
    entry => entry.valid
  ).length;

  return {
    entries,
    validCount,
    invalidCount:
      entries.length - validCount,
    unexpectedLineCount,
  };
}
