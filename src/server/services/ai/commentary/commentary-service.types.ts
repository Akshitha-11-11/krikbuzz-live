
import type {
  CommentaryEntry,
} from "../../../types/commentary";

import type {
  AIUsage,
} from "../ai.types";

import type {
  AIErrorCode,
} from "../ai.errors";

export type CommentaryMode =
  | "generation"
  | "selection"
  | "fallback";

export interface CommentaryGenerationOptions {
  mode: CommentaryMode;
}

export interface CommentaryGenerationResult {
  entries: CommentaryEntry[];

  mode: CommentaryMode;

  readyCount: number;
  fallbackCount: number;

  aiAttempted: boolean;

  model: string | null;
  provider: string | null;
  usage: AIUsage | null;

  errorCode: AIErrorCode | null;

  durationMs: number;
}
