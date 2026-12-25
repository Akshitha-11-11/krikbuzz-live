
import type {
  DeliveryType,
  DismissalType,
  InningsNumber,
} from "../../../types/cricket";

export interface CommentaryWicketFacts {
  playerName: string;
  dismissalType: DismissalType;
  creditedToBowler: boolean;
}

export interface CommentaryFacts {
  seq: number;
  cycle: number;
  innings: InningsNumber;

  over: number;
  ball: number;

  batterName: string;
  bowlerName: string;

  deliveryType: DeliveryType;

  batterRuns: number;
  extraRuns: number;
  totalRuns: number;

  isLegal: boolean;
  isFreeHit: boolean;

  wicket: CommentaryWicketFacts | null;

  teamRuns: number;
  teamWickets: number;
  overs: string;

  target: number | null;

  inningsCompleted: boolean;
  matchCompleted: boolean;
}

export type CommentaryParseError =
  | "missing"
  | "duplicate"
  | "empty"
  | "too_long"
  | "invalid_characters";

export type ParsedCommentaryEntry =
  | {
      seq: number;
      index: number;
      valid: true;
      text: string;
    }
  | {
      seq: number;
      index: number;
      valid: false;
      reason: CommentaryParseError;
    };

export interface CommentaryParseResult {
  entries: ParsedCommentaryEntry[];
  validCount: number;
  invalidCount: number;
  unexpectedLineCount: number;
}
