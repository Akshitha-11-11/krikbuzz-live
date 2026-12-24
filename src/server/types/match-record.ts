
import type {
  MatchStatus,
  InningsNumber,
  BallEvent,
  MatchState,
  MatchResult,
} from "./cricket";

// SQLite representation of a boolean.

export type SQLiteBoolean = 0 | 1;

// AI commentary processing status.

export type CommentaryStatus =
  | "pending"
  | "ready"
  | "fallback";

// Database representation of current match state.

export interface MatchStateRecord
  extends Record<string, SqlStorageValue> {
  id: string;
  cycle: number;
  sequence: number;
  status: MatchStatus;
  state_json: string;
  updated_at: number;
}

// Database representation of a delivery.

export interface BallEventRecord
  extends Record<string, SqlStorageValue> {
  seq: number;
  cycle: number;
  innings: InningsNumber;

  over_number: number;
  ball_number: number;

  total_runs: number;

  is_legal: SQLiteBoolean;
  is_wicket: SQLiteBoolean;

  event_json: string;

  commentary: string | null;
  commentary_status: CommentaryStatus;

  timestamp: number;
}

// Database representation of a completed cycle.

export interface MatchCycleRecord
  extends Record<string, SqlStorageValue> {
  cycle: number;

  first_seq: number;
  last_seq: number;

  result_json: string;
  final_state_json: string;

  started_at: number;
  completed_at: number;
}

// Application representation of a stored delivery.

export interface StoredBallEvent extends BallEvent {
  commentary: string | null;
  commentaryStatus: CommentaryStatus;
}

// Application representation of an archived match.

export interface CompletedMatchCycle {
  cycle: number;

  firstSeq: number;
  lastSeq: number;

  result: MatchResult;
  finalState: MatchState;

  startedAt: number;
  completedAt: number;
}
