import type {
  StoredBallEvent,
} from "./match-record";

export interface ConnectedMessage {
  type: "connected";
  matchId: string;
  cycle: number;
  latestSequence: number;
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
  | PongMessage;