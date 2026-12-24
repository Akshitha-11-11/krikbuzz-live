
import type {
  MatchState,
  BallEvent,
  MatchResult,
} from "../types/cricket";

import type {
  SQLiteBoolean,
  MatchStateRecord,
  BallEventRecord,
  MatchCycleRecord,
  StoredBallEvent,
  CompletedMatchCycle,
} from "../types/match-record";

// Convert a JavaScript boolean into a SQLite value.

export function toSQLiteBoolean(
  value: boolean
): SQLiteBoolean {
  return value ? 1 : 0;
}

// Convert a SQLite boolean into a JavaScript boolean.

export function fromSQLiteBoolean(
  value: SQLiteBoolean
): boolean {
  if (value !== 0 && value !== 1) {
    throw new Error("Invalid SQLite boolean");
  }

  return value === 1;
}

// Convert match state into a database record.

export function toMatchStateRecord(
  match: MatchState
): MatchStateRecord {
  return {
    id: match.id,
    cycle: match.cycle,
    sequence: match.sequence,
    status: match.status,

    state_json: JSON.stringify(match),

    updated_at: match.updatedAt,
  };
}

// Convert a database record into match state.

export function fromMatchStateRecord(
  record: MatchStateRecord
): MatchState {
  const match = JSON.parse(
    record.state_json
  ) as MatchState;

  if (
    !match ||
    match.id !== record.id ||
    match.cycle !== record.cycle ||
    match.sequence !== record.sequence ||
    match.status !== record.status ||
    match.updatedAt !== record.updated_at
  ) {
    throw new Error(
      "Match state record is inconsistent"
    );
  }

  return match;
}

// Convert a delivery into a database record.

export function toBallEventRecord(
  event: BallEvent
): BallEventRecord {
  return {
    seq: event.seq,
    cycle: event.cycle,
    innings: event.innings,

    over_number: event.over,
    ball_number: event.ball,

    total_runs: event.totalRuns,

    is_legal: toSQLiteBoolean(
      event.isLegal
    ),

    is_wicket: toSQLiteBoolean(
      event.outcome.wicket !== null
    ),

    event_json: JSON.stringify(event),

    commentary: null,
    commentary_status: "pending",

    timestamp: event.timestamp,
  };
}

// Convert a database delivery into an application event.

export function fromBallEventRecord(
  record: BallEventRecord
): StoredBallEvent {
  const event = JSON.parse(
    record.event_json
  ) as BallEvent;

  if (
    !event ||
    event.type !== "ball" ||
    event.seq !== record.seq ||
    event.cycle !== record.cycle ||
    event.innings !== record.innings ||
    event.over !== record.over_number ||
    event.ball !== record.ball_number ||
    event.totalRuns !== record.total_runs ||
    event.timestamp !== record.timestamp ||
    event.isLegal !==
      fromSQLiteBoolean(record.is_legal) ||
    (event.outcome?.wicket !== null) !==
      fromSQLiteBoolean(record.is_wicket) ||
    !event.outcome
  ) {
    throw new Error(
      "Ball event record is inconsistent"
    );
  }

  return {
    ...event,

    commentary: record.commentary,

    commentaryStatus:
      record.commentary_status,
  };
}

// Convert a completed match into an archive record.

export function toMatchCycleRecord(
  match: MatchState,
  firstSeq: number
): MatchCycleRecord {
  if (
    match.status !== "completed" ||
    match.result === null ||
    match.startedAt === null ||
    match.completedAt === null
  ) {
    throw new Error(
      "Only completed matches can be archived"
    );
  }

  if (
    !Number.isSafeInteger(firstSeq) ||
    firstSeq < 1 ||
    firstSeq > match.sequence
  ) {
    throw new Error(
      "Invalid cycle sequence range"
    );
  }

  return {
    cycle: match.cycle,

    first_seq: firstSeq,
    last_seq: match.sequence,

    result_json: JSON.stringify(
      match.result
    ),

    final_state_json: JSON.stringify(
      match
    ),

    started_at: match.startedAt,
    completed_at: match.completedAt,
  };
}

// Convert an archived database record into
// an application-level completed match.

export function fromMatchCycleRecord(
  record: MatchCycleRecord
): CompletedMatchCycle {
  const result = JSON.parse(
    record.result_json
  ) as MatchResult;

  const finalState = JSON.parse(
    record.final_state_json
  ) as MatchState;

  if (
    !finalState ||
    !result ||
    finalState.status !== "completed" ||
    finalState.cycle !== record.cycle ||
    finalState.sequence !== record.last_seq ||
    finalState.startedAt !== record.started_at ||
    finalState.completedAt !== record.completed_at ||
    JSON.stringify(finalState.result) !==
      JSON.stringify(result)
  ) {
    throw new Error(
      "Match cycle record is inconsistent"
    );
  }

  return {
    cycle: record.cycle,

    firstSeq: record.first_seq,
    lastSeq: record.last_seq,

    result,
    finalState,

    startedAt: record.started_at,
    completedAt: record.completed_at,
  };
}
