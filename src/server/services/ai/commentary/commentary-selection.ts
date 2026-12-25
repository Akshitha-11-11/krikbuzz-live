
import {
  COMMENTARY_BATCH_SIZE,
} from "../../../db/commentary.config";

import type {
  AIRequest,
} from "../ai.types";

import type {
  CommentaryFacts,
} from "./commentary.types";

import {
  getCommentaryAlternatives,
} from "./commentary-alternatives";

import {
  buildCommentaryPrompt,
} from "./commentary-prompt";

export interface CommentarySelectionOption {
  label: string;
  text: string;
}

export interface CommentarySelectionItem {
  seq: number;
  index: number;
  options: CommentarySelectionOption[];
}

export interface CommentarySelectionPrompt {
  request: AIRequest;
  items: CommentarySelectionItem[];
}

export const MAX_SELECTION_OPTIONS = 3;

export const SELECTION_SYSTEM_PROMPT = [
  "You are a cricket commentary editor.",
  "Choose one factual commentary option per delivery.",
  "Prefer natural and varied commentary.",
  "Avoid repeating the same sentence structure.",
  "Return only the delivery number and option letter.",
  "Example: 1. B",
  "Return exactly one selection per delivery.",
  "Do not write additional commentary or explanations.",
].join(" ");

export function buildCommentarySelectionPrompt(
  facts: readonly CommentaryFacts[]
): CommentarySelectionPrompt {
  // Reuse existing batch and sequence validation.
  buildCommentaryPrompt(facts);

  const items: CommentarySelectionItem[] =
    facts.map((fact, index) => {
      const alternatives =
        getCommentaryAlternatives(fact);

      if (alternatives.length === 0) {
        throw new Error(
          "No commentary selection options"
        );
      }

      const count = Math.min(
        MAX_SELECTION_OPTIONS,
        alternatives.length
      );

      const start =
        (fact.seq - 1) % alternatives.length;

      const options = Array.from(
        { length: count },
        (_, offset) => ({
          label: String.fromCharCode(
            65 + offset
          ),
          text: alternatives[
            (start + offset) %
              alternatives.length
          ],
        })
      );

      return {
        seq: fact.seq,
        index: index + 1,
        options,
      };
    });

  const content = items.map(item => {
    const options = item.options.map(
      option =>
        `${option.label}: ${option.text}`
    );

    return [
      `Delivery ${item.index}:`,
      ...options,
    ].join("\n");
  }).join("\n\n");

  return {
    items,

    request: {
      task: "commentary",
      maxTokens: COMMENTARY_BATCH_SIZE * 8,
      temperature: 0.1,

      messages: [
        {
          role: "system",
          content: SELECTION_SYSTEM_PROMPT,
        },
        {
          role: "user",
          content,
        },
      ],
    },
  };
}

export function resolveCommentarySelections(
  response: string,
  items: readonly CommentarySelectionItem[]
): Map<number, string> {
  const selections = new Map<number, string>();

  const seen = new Set<number>();

  const duplicates = new Set<number>();

  if (
    typeof response !== "string" ||
    response.length > 4096
  ) {
    return selections;
  }

  for (const rawLine of response.split(/\r?\n/)) {
    const line = rawLine.trim();

    const match = line.match(
      /^([1-9]\d*)\s*[.)]\s*(.*)$/u
    );

    if (!match) {
      continue;
    }

    const index = Number(match[1]);

    if (
      !Number.isSafeInteger(index) ||
      index < 1 ||
      index > items.length
    ) {
      continue;
    }

    if (seen.has(index)) {
      duplicates.add(index);
      continue;
    }

    seen.add(index);

    const label = match[2]
      .trim()
      .toUpperCase();

    const item = items[index - 1];

    const option = item.options.find(
      candidate =>
        candidate.label === label
    );

    if (!option) {
      continue;
    }

    selections.set(
      item.seq,
      option.text
    );
  }

  for (const index of duplicates) {
    selections.delete(
      items[index - 1].seq
    );
  }

  return selections;
}
