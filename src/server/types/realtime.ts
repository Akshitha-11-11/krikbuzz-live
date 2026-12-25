import type {
  StoredBallEvent,
} from "./match-record";
import type { ChatMessage } from "./chat";
export interface ChatEventMessage {
  type: "chat";
  matchId: string;
  message: ChatMessage;
}
import type {
  InningsSummary,
} from "./summary";

export interface ConnectedMessage {
  type: "connected";
  matchId: string;
  cycle: number;
  latestSequence: number;
}
export interface InningsSummaryMessage {
  type: "innings_summary";
  matchId: string;
  summary: InningsSummary;
}

export interface ReplayCompleteMessage {
  type: "replay_complete";
  matchId: string;
  latestSequence: number;
}

export interface PongMessage {
  type: "pong";
  timestamp: number;
}

export type ServerMessage =
  | StoredBallEvent
  | ConnectedMessage
  | ReplayCompleteMessage
  | PongMessage
  | CommentaryMessage
  | LeaderboardUpdatedMessage
  | LeaderboardUpdatedMessage
  | InningsSummaryMessage
  | ChatEventMessage;

import type {
  CommentaryEntry,
} from "./commentary";

export interface CommentaryMessage {
  type: "commentary";
  matchId: string;
  entries: CommentaryEntry[];
}
export interface LeaderboardUpdatedMessage {
  type: "leaderboard_updated";
  matchId: string;
  cycle: number;
  innings: number;
  over: number;
}