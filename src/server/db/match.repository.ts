
import type {
  MatchState,
  InningsNumber,
  BallEvent,
} from "../types/cricket";

import {
  CHECKPOINT_INTERVAL,
  shouldCheckpoint,
} from "./checkpoint.config";

import {
  recoverMatchState,
} from "../services/cricket/state-recovery";

import type {
  MatchStateRecord,
  BallEventRecord,
  MatchCycleRecord,
  StoredBallEvent,
  CompletedMatchCycle,
  CommentaryStatus,
} from "../types/match-record";

import {
  fromMatchStateRecord,
  fromBallEventRecord,
  fromMatchCycleRecord,
  toMatchStateRecord,
  toBallEventRecord,
  toMatchCycleRecord,
} from "./match.mapper";

import type {
  TransactionRunner,
} from "./transaction";

import {
  createScoreSnapshot,
   createDemoMatch,
} from "../services/cricket/match";

import {
  DEMO_MATCH_ID,
} from "../services/cricket/constants";

// Internal query limits.

export const DEFAULT_REPLAY_LIMIT = 500;
export const MAX_REPLAY_LIMIT = 1000;
export const MAX_COMMENTARY_BATCH = 32;

// Validate numeric query parameters.

function assertInteger(
  value: number,
  name: string,
  minimum: number = 0,
  maximum: number = Number.MAX_SAFE_INTEGER
): void {
  if (
    !Number.isSafeInteger(value) ||
    value < minimum ||
    value > maximum
  ) {
    throw new Error(`Invalid ${name}`);
  }
}

export class MatchRepository {
 constructor(
  private readonly sql: SqlStorage,
  private readonly transaction: TransactionRunner,
  private readonly checkpointInterval: number = 1
) {
  if (
    !Number.isSafeInteger(checkpointInterval) ||
    checkpointInterval < 1 ||
    checkpointInterval > CHECKPOINT_INTERVAL
  ) {
    throw new Error("Invalid checkpoint interval");
  }
}

  // Retrieve the current authoritative match state.

  private getCheckpoint(
  matchId: string = DEMO_MATCH_ID
): MatchState | null {
    const rows = this.sql
      .exec<MatchStateRecord>(
        `
        SELECT *
        FROM match_state
        WHERE id = ?
        LIMIT 1
        `,
        matchId
      )
      .toArray();

    const record = rows[0];

    return record
      ? fromMatchStateRecord(record)
      : null;
  }

getMatch(
  matchId: string = DEMO_MATCH_ID
): MatchState | null {
  const checkpoint = this.getCheckpoint(matchId);

  if (!checkpoint) {
    return null;
  }

  const latestSequence = this.getLatestSequence();

  if (latestSequence <= checkpoint.sequence) {
    return checkpoint;
  }

  const pendingCount =
    latestSequence - checkpoint.sequence;

  if (pendingCount >= CHECKPOINT_INTERVAL) {
    throw new Error(
      "Match checkpoint recovery limit exceeded"
    );
  }

  const events = this.getBallsSince(
    checkpoint.sequence,
    CHECKPOINT_INTERVAL
  );

  const recovered = recoverMatchState(
    checkpoint,
    events
  );

  if (recovered.sequence !== latestSequence) {
    throw new Error(
      "Recovered match sequence mismatch"
    );
  }

  return recovered;
}


  // Retrieve one delivery by sequence number.

  getBall(
    sequence: number
  ): StoredBallEvent | null {
    assertInteger(sequence, "sequence", 1);

    const rows = this.sql
      .exec<BallEventRecord>(
        `
        SELECT *
        FROM ball_events
        WHERE seq = ?
        LIMIT 1
        `,
        sequence
      )
      .toArray();

    const record = rows[0];

    return record
      ? fromBallEventRecord(record)
      : null;
  }

  // Retrieve missed deliveries in ascending order.

  getBallsSince(
    since: number,
    limit: number = DEFAULT_REPLAY_LIMIT
  ): StoredBallEvent[] {
    assertInteger(since, "sequence");

    assertInteger(
      limit,
      "replay limit",
      1,
      MAX_REPLAY_LIMIT
    );

    const rows = this.sql
      .exec<BallEventRecord>(
        `
        SELECT *
        FROM ball_events
        WHERE seq > ?
        ORDER BY seq ASC
        LIMIT ?
        `,
        since,
        limit
      )
      .toArray();

    return rows.map(fromBallEventRecord);
  }

  // Retrieve recent deliveries in chronological order.

  getLatestBalls(
    limit: number = 20
  ): StoredBallEvent[] {
    assertInteger(
      limit,
      "delivery limit",
      1,
      MAX_REPLAY_LIMIT
    );

    const rows = this.sql
      .exec<BallEventRecord>(
        `
        SELECT *
        FROM ball_events
        ORDER BY seq DESC
        LIMIT ?
        `,
        limit
      )
      .toArray();

    return rows
      .reverse()
      .map(fromBallEventRecord);
  }

  // Retrieve all deliveries in a particular innings.

private getCycleSequenceRange(
  cycle: number
): { first: number; last: number } | null {
  assertInteger(cycle, "cycle", 1);

  const archived = this.getCompletedCycle(cycle);

  if (archived) {
    return {
      first: archived.firstSeq,
      last: archived.lastSeq,
    };
  }

  const current = this.getMatch();

  if (!current || current.cycle !== cycle) {
    return null;
  }

  const previous =
    cycle > 1
      ? this.getCompletedCycle(cycle - 1)
      : null;

  if (cycle > 1 && !previous) {
    throw new Error("Previous cycle archive missing");
  }

  const first = previous
    ? previous.lastSeq + 1
    : 1;

  const last = this.getLatestSequence();

  if (last < first) {
    return null;
  }

  return { first, last };
}


getInningsBalls(
  cycle: number,
  innings: InningsNumber
): StoredBallEvent[] {
  assertInteger(cycle, "cycle", 1);
  assertInteger(innings, "innings", 1, 2);

  const range = this.getCycleSequenceRange(cycle);

  if (!range) {
    return [];
  }

  const rows = this.sql
    .exec<BallEventRecord>(
      `
      SELECT *
      FROM ball_events
      WHERE seq BETWEEN ? AND ?
        AND cycle = ?
        AND innings = ?
      ORDER BY seq ASC
      `,
      range.first,
      range.last,
      cycle,
      innings
    )
    .toArray();

  return rows.map(fromBallEventRecord);
}


  // Retrieve all deliveries in a particular over.


getOverBalls(
  cycle: number,
  innings: InningsNumber,
  over: number
): StoredBallEvent[] {
  assertInteger(cycle, "cycle", 1);
  assertInteger(innings, "innings", 1, 2);
  assertInteger(over, "over", 1, 20);

  const range = this.getCycleSequenceRange(cycle);

  if (!range) {
    return [];
  }

  const rows = this.sql
    .exec<BallEventRecord>(
      `
      SELECT *
      FROM ball_events
      WHERE seq BETWEEN ? AND ?
        AND cycle = ?
        AND innings = ?
        AND over_number = ?
      ORDER BY seq ASC
      `,
      range.first,
      range.last,
      cycle,
      innings,
      over
    )
    .toArray();

  return rows.map(fromBallEventRecord);
}


  // Retrieve deliveries awaiting AI commentary.

  getPendingCommentary(
    limit: number = 8
  ): StoredBallEvent[] {
    assertInteger(
      limit,
      "commentary batch limit",
      1,
      MAX_COMMENTARY_BATCH
    );

    const rows = this.sql
      .exec<BallEventRecord>(
        `
        SELECT *
        FROM ball_events
        WHERE commentary_status = 'pending'
        ORDER BY seq ASC
        LIMIT ?
        `,
        limit
      )
      .toArray();

    return rows.map(fromBallEventRecord);
  }

  // Retrieve an archived completed match.

  getCompletedCycle(
    cycle: number
  ): CompletedMatchCycle | null {
    assertInteger(cycle, "cycle", 1);

    const rows = this.sql
      .exec<MatchCycleRecord>(
        `
        SELECT *
        FROM match_cycles
        WHERE cycle = ?
        LIMIT 1
        `,
        cycle
      )
      .toArray();

    const record = rows[0];

    return record
      ? fromMatchCycleRecord(record)
      : null;
  }

  // Retrieve the first delivery sequence of a cycle.


getFirstSequenceForCycle(
  cycle: number
): number | null {
  assertInteger(cycle, "cycle", 1);

  const range = this.getCycleSequenceRange(cycle);

  return range?.first ?? null;
}


  // Retrieve the latest persisted delivery sequence.

  getLatestSequence(): number {
    const rows = this.sql
      .exec<BallEventRecord>(
        `
        SELECT *
        FROM ball_events
        ORDER BY seq DESC
        LIMIT 1
        `
      )
      .toArray();

    return rows[0]?.seq ?? 0;
  }

  // Initialize a match without overwriting existing data.

  initializeMatch(
    match: MatchState
  ): MatchState {
    const record = toMatchStateRecord(match);

    this.sql.exec(
      `
      INSERT INTO match_state (
        id,
        cycle,
        sequence,
        status,
        state_json,
        updated_at
      )
      VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO NOTHING
      `,
      record.id,
      record.cycle,
      record.sequence,
      record.status,
      record.state_json,
      record.updated_at
    );

    const persisted = this.getMatch(match.id);

    if (!persisted) {
      throw new Error(
        "Failed to initialize match state"
      );
    }

    return persisted;
  }

  // Update the existing authoritative match state.



private saveMatch(
  match: MatchState
): void {
  const checkpoint = this.getCheckpoint(match.id);

  if (!checkpoint) {
    throw new Error("Match checkpoint not found");
  }

  if (
    checkpoint.cycle !== match.cycle ||
    checkpoint.sequence >= match.sequence
  ) {
    throw new Error("Invalid checkpoint update");
  }

  const record = toMatchStateRecord(match);

  const cursor = this.sql.exec(
    `
    UPDATE match_state
    SET
      cycle = ?,
      sequence = ?,
      status = ?,
      state_json = ?,
      updated_at = ?
    WHERE id = ?
      AND cycle = ?
      AND sequence = ?
    `,
    record.cycle,
    record.sequence,
    record.status,
    record.state_json,
    record.updated_at,
    record.id,
    checkpoint.cycle,
    checkpoint.sequence
  );

  if (cursor.rowsWritten !== 1) {
    throw new Error(
      "Match state update failed or sequence conflict"
    );
  }
}

  // Persist an individual delivery.

  private insertBall(
    event: BallEvent
  ): void {
    const record = toBallEventRecord(event);

    this.sql.exec(
      `
      INSERT INTO ball_events (
        seq,
        cycle,
        innings,
        over_number,
        ball_number,
        total_runs,
        is_legal,
        is_wicket,
        event_json,
        commentary,
        commentary_status,
        timestamp
      )
      VALUES (
        ?, ?, ?, ?, ?, ?,
        ?, ?, ?, ?, ?, ?
      )
      `,
      record.seq,
      record.cycle,
      record.innings,
      record.over_number,
      record.ball_number,
      record.total_runs,
      record.is_legal,
      record.is_wicket,
      record.event_json,
      record.commentary,
      record.commentary_status,
      record.timestamp
    );
  }

  // Save commentary without overwriting
  // an already processed delivery.

  updateCommentary(
    sequence: number,
    commentary: string,
    status: Exclude<CommentaryStatus, "pending">
  ): boolean {
    assertInteger(sequence, "sequence", 1);

    if (
      status !== "ready" &&
      status !== "fallback"
    ) {
      throw new Error(
        "Invalid commentary status"
      );
    }

    const text = commentary.trim();

    if (
      text.length === 0 ||
      text.length > 280 ||
      /[\r\n]/.test(text)
    ) {
      throw new Error(
        "Invalid commentary text"
      );
    }

    const cursor = this.sql.exec(
      `
      UPDATE ball_events
      SET
        commentary = ?,
        commentary_status = ?
      WHERE seq = ?
        AND commentary_status = 'pending'
      `,
      text,
      status,
      sequence
    );

    return cursor.rowsWritten === 1;
  }

  // Archive a completed match cycle.

  private archiveCompletedCycle(
    match: MatchState
  ): void {
    const firstSequence =
      this.getFirstSequenceForCycle(
        match.cycle
      );

    if (firstSequence === null) {
      throw new Error(
        "Cannot archive a cycle without deliveries"
      );
    }

    const record = toMatchCycleRecord(
      match,
      firstSequence
    );

    this.sql.exec(
      `
      INSERT INTO match_cycles (
        cycle,
        first_seq,
        last_seq,
        result_json,
        final_state_json,
        started_at,
        completed_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?)
      `,
      record.cycle,
      record.first_seq,
      record.last_seq,
      record.result_json,
      record.final_state_json,
      record.started_at,
      record.completed_at
    );
  }

  // Persist a delivery and its resulting match state
  // as one atomic database operation.
  private shouldSaveCheckpoint(
  event: BallEvent
): boolean {
  return (
    event.seq % this.checkpointInterval === 0 ||
    shouldCheckpoint(
      event.seq,
      event.inningsCompleted,
      event.matchCompleted
    )
  );
}

  persistDelivery(
  event: BallEvent,
  nextState: MatchState,
  afterPersist?: (event: BallEvent) => void
): StoredBallEvent {
    assertInteger(event.seq, "sequence", 1);

    if (event.type !== "ball") {
      throw new Error("Invalid delivery event");
    }

    if (event.matchId !== nextState.id) {
      throw new Error("Match ID mismatch");
    }

    if (event.seq !== nextState.sequence) {
      throw new Error("Sequence mismatch");
    }

    if (event.cycle !== nextState.cycle) {
      throw new Error("Cycle mismatch");
    }

    if (event.timestamp !== nextState.updatedAt) {
      throw new Error("Timestamp mismatch");
    }

    const eventInnings = nextState.innings.find(
      (innings) =>
        innings.number === event.innings
    );

    if (!eventInnings) {
      throw new Error("Delivery innings not found");
    }

    const expectedScore = createScoreSnapshot(
      eventInnings,
      nextState.config
    );

    if (
      event.score.runs !== expectedScore.runs ||
      event.score.wickets !== expectedScore.wickets ||
      event.score.legalBalls !== expectedScore.legalBalls ||
      event.score.overs !== expectedScore.overs ||
      event.score.extras !== expectedScore.extras ||
      event.score.target !== expectedScore.target
    ) {
      throw new Error("Delivery score mismatch");
    }

    if (
      event.inningsCompleted !==
      eventInnings.completed
    ) {
      throw new Error(
        "Innings completion mismatch"
      );
    }

    if (
      event.matchCompleted !==
      (nextState.status === "completed")
    ) {
      throw new Error(
        "Match completion mismatch"
      );
    }

    return this.transaction(() => {
      const currentState = this.getMatch(
        event.matchId
      );

      if (!currentState) {
        throw new Error(
          "Match must be initialized first"
        );
      }

      if (
        event.seq !== currentState.sequence + 1
      ) {
        throw new Error(
          "Delivery sequence conflict"
        );
      }

      if (currentState.status !== "live") {
        throw new Error(
          "Match is not live"
        );
      }

      if (
        currentState.cycle !== event.cycle
      ) {
        throw new Error(
          "Delivery belongs to an invalid cycle"
        );
      }

      if (
        currentState.currentInnings !==
        event.innings
      ) {
        throw new Error(
          "Delivery belongs to an invalid innings"
        );
      }

      if (
        event.timestamp < currentState.updatedAt
      ) {
        throw new Error(
          "Delivery timestamp moved backwards"
        );
      }

     // Step 1: Always persist the delivery.

this.insertBall(event);
// Settle predictions within the same transaction.
afterPersist?.(event);
// Step 2: Save state at checkpoint boundaries.

if (this.shouldSaveCheckpoint(event)) {
  this.saveMatch(nextState);
}
      // Step 3: Archive the match if completed.

      if (nextState.status === "completed") {
        this.archiveCompletedCycle(nextState);
      }

      // Step 4: Verify the stored delivery.

      const persisted = this.getBall(event.seq);

      if (!persisted) {
        throw new Error(
          "Failed to retrieve persisted delivery"
        );
      }

      return persisted;
    });

  }
  restartCompletedMatch(
    matchId: string = DEMO_MATCH_ID,
    now: number = Date.now()
  ): MatchState {
    assertInteger(now, "timestamp");

    return this.transaction(() => {
      const current = this.getMatch(matchId);

      if (!current) {
        throw new Error("Match not found");
      }

      if (current.status !== "completed") {
        throw new Error(
          "Only completed matches can be restarted"
        );
      }

      if (now < current.updatedAt) {
        throw new Error(
          "Restart timestamp moved backwards"
        );
      }

      const archive = this.getCompletedCycle(
        current.cycle
      );

      if (
        !archive ||
        archive.lastSeq !== current.sequence
      ) {
        throw new Error(
          "Completed match archive is missing or inconsistent"
        );
      }

      const nextState = createDemoMatch({
        id: current.id,
        cycle: current.cycle + 1,
        sequence: current.sequence,
        config: current.config,
        now,
      });

      const record = toMatchStateRecord(
        nextState
      );

      const cursor = this.sql.exec(
        `
        UPDATE match_state
        SET
          cycle = ?,
          sequence = ?,
          status = ?,
          state_json = ?,
          updated_at = ?
        WHERE id = ?
          AND cycle = ?
          AND sequence = ?
          AND status = 'completed'
        `,
        record.cycle,
        record.sequence,
        record.status,
        record.state_json,
        record.updated_at,
        record.id,
        current.cycle,
        current.sequence
      );

      if (cursor.rowsWritten !== 1) {
        throw new Error(
          "Failed to restart completed match"
        );
      }

      const persisted = this.getMatch(
        current.id
      );

      if (!persisted) {
        throw new Error(
          "Failed to retrieve restarted match"
        );
      }

      return persisted;
    });
  }

}
