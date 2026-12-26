
import type {
  BallEvent
} from "../../server/types/cricket";

export type {
  Player,
  PlayerRole,
  Team,
  MatchConfig,
  MatchFormat,
  MatchStatus,
  MatchState,
  MatchResult,
  InningsNumber,
  InningsState,
  BatterStats,
  BowlerStats,
  DeliveryType,
  DeliveryOutcome,
  DismissalType,
  ScoreSnapshot,
  BallEvent,
  Extras,
  Wicket
} from "../../server/types/cricket";

export type CommentaryStatus =
  | "pending"
  | "ready"
  | "fallback";

export interface StoredBallEvent extends BallEvent {
  commentary: string | null;
  commentaryStatus: CommentaryStatus;
}

export interface CommentaryEntry {
  seq: number;
  text: string;
  status: "ready" | "fallback";
}

export type ConnectionStatus =
  | "idle"
  | "connecting"
  | "replaying"
  | "live"
  | "reconnecting"
  | "offline"
  | "error";
