
import type {
  Prediction,
  PredictionInput,
  PredictionRecord,
  LeaderboardEntry,
} from "../types/prediction";

import type {
  MatchState,
  BallEvent,
} from "../types/cricket";

import {
  calculatePredictionPoints,
} from "../services/predictions/prediction-scoring";

export class PredictionError extends Error {
  constructor(
    message: string,
    public readonly status: 400 | 409
  ) {
    super(message);
    this.name = "PredictionError";
  }
}

function toPrediction(
  record: PredictionRecord
): Prediction {
  return {
    id: record.id,
    matchId: record.match_id,
    cycle: record.cycle,
    userId: record.user_id,
    innings: record.innings,
    over: record.over_number,
    bucket: record.bucket,
    status: record.status,
    actualRuns: record.actual_runs,
    points: record.points,
    createdAt: record.created_at,
    settledAt: record.settled_at,
  };
}

export class PredictionRepository {
  constructor(
    private readonly sql: SqlStorage
  ) {}

  createPrediction(
    match: MatchState,
    userId: string,
    userName: string,
    input: PredictionInput
  ): Prediction {

    if (match.status !== "live") {
      throw new PredictionError(
        "Match is not live",
        409
      );
    }

    if (
      input.over >
      match.config.oversPerInnings
    ) {
      throw new PredictionError(
        "Invalid over number",
        400
      );
    }

    if (input.innings < match.currentInnings) {
      throw new PredictionError(
        "Innings has already completed",
        409
      );
    }

    const innings = match.innings.find(
      item => item.number === input.innings
    );

    if (innings?.completed) {
      throw new PredictionError(
        "Innings has already completed",
        409
      );
    }

    if (innings) {
      const currentOver =
        Math.floor(
          innings.legalBalls /
          match.config.ballsPerOver
        ) + 1;

      if (input.over < currentOver) {
        throw new PredictionError(
          "Prediction window is closed",
          409
        );
      }

      // Check the current over's first delivery.
      // This includes wides and no-balls.
      if (input.over === currentOver) {
        const latest = this.sql.exec<{
          cycle: number;
          innings: number;
          over_number: number;
        }>(
          `
          SELECT cycle, innings, over_number
          FROM ball_events
          ORDER BY seq DESC
          LIMIT 1
          `
        ).toArray()[0];

        if (
          latest &&
          latest.cycle === match.cycle &&
          latest.innings === input.innings &&
          latest.over_number === input.over
        ) {
          throw new PredictionError(
            "Prediction window is closed",
            409
          );
        }
      }
    }

    const existing = this.sql.exec<{
      id: string;
    }>(
      `
      SELECT id
      FROM predictions
      WHERE match_id = ?
        AND cycle = ?
        AND innings = ?
        AND over_number = ?
        AND user_id = ?
      `,
      match.id,
      match.cycle,
      input.innings,
      input.over,
      userId
    ).toArray()[0];

    if (existing) {
      throw new PredictionError(
        "Prediction already submitted",
        409
      );
    }

    const id = crypto.randomUUID();
    const createdAt = Date.now();

    this.sql.exec(
      `
      INSERT INTO predictions (
        id,
        match_id,
        cycle,
        user_id,
        user_name,
        innings,
        over_number,
        bucket,
        status,
        created_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `,
      id,
      match.id,
      match.cycle,
      userId,
      userName,
      input.innings,
      input.over,
      input.bucket,
      "pending",
      createdAt
    );

    const record = this.sql
      .exec<PredictionRecord>(
        `
        SELECT *
        FROM predictions
        WHERE id = ?
        `,
        id
      ).toArray()[0];

    return toPrediction(record);
  }

  // Called inside the existing delivery transaction.
  // Do not create another transaction here.
  settleOver(event: BallEvent): number {
    const pending = this.sql
      .exec<PredictionRecord>(
        `
        SELECT *
        FROM predictions
        WHERE match_id = ?
          AND cycle = ?
          AND innings = ?
          AND over_number = ?
          AND status = 'pending'
        `,
        event.matchId,
        event.cycle,
        event.innings,
        event.over
      ).toArray();

    if (pending.length === 0) {
      return 0;
    }

    // Walk backwards from the completed delivery
    // until reaching the preceding over.
    let cursor = event.seq;
    let actualRuns = 0;
    let finished = false;

    while (cursor > 0 && !finished) {
      const deliveries = this.sql.exec<{
        seq: number;
        cycle: number;
        innings: number;
        over_number: number;
        total_runs: number;
      }>(
        `
        SELECT seq, cycle, innings,
               over_number, total_runs
        FROM ball_events
        WHERE seq <= ?
        ORDER BY seq DESC
        LIMIT 32
        `,
        cursor
      ).toArray();

      if (deliveries.length === 0) {
        throw new Error(
          "Over delivery history missing"
        );
      }

      for (const delivery of deliveries) {
        if (
          delivery.cycle !== event.cycle ||
          delivery.innings !== event.innings ||
          delivery.over_number !== event.over
        ) {
          finished = true;
          break;
        }

        actualRuns += delivery.total_runs;
        cursor = delivery.seq - 1;
      }
    }

    for (const prediction of pending) {
      const points =
        calculatePredictionPoints(
          prediction.bucket,
          actualRuns
        );

      this.sql.exec(
        `
        UPDATE predictions
        SET status = 'settled',
            actual_runs = ?,
            points = ?,
            settled_at = ?
        WHERE id = ?
          AND status = 'pending'
        `,
        actualRuns,
        points,
        event.timestamp,
        prediction.id
      );
    }

    return pending.length;
  }
voidUnplayedOvers(event: BallEvent): void {
  if (!event.inningsCompleted) {
    return;
  }

  this.sql.exec(
    `
    UPDATE predictions
    SET status = 'void',
        settled_at = ?
    WHERE match_id = ?
      AND cycle = ?
      AND innings = ?
      AND over_number > ?
      AND status = 'pending'
    `,
    event.timestamp,
    event.matchId,
    event.cycle,
    event.innings,
    event.over
  );
}
   getPersonalHistory(
    matchId: string,
    userId: string
  ): Prediction[] {
    const records = this.sql
      .exec<PredictionRecord>(
        `
        SELECT *
        FROM predictions
        WHERE match_id = ?
          AND user_id = ?
        ORDER BY cycle DESC,
                 innings DESC,
                 over_number DESC
        LIMIT 50
        `,
        matchId,
        userId
      )
      .toArray();

    return records.map(toPrediction);
  }

  getLeaderboard(
    matchId: string,
    limit = 50
  ): LeaderboardEntry[] {
    const rows = this.sql.exec<{
      user_id: string;
      user_name: string;
      points: number;
      total_predictions: number;
      correct_predictions: number;
    }>(
      `
      SELECT
        user_id,
        MAX(user_name) AS user_name,
        SUM(points) AS points,
        COUNT(*) AS total_predictions,
        SUM(
          CASE WHEN points = 10
            THEN 1 ELSE 0
          END
        ) AS correct_predictions
      FROM predictions
      WHERE match_id = ?
        AND status = 'settled'
      GROUP BY user_id
      ORDER BY points DESC,
               correct_predictions DESC,
               user_id ASC
      LIMIT ?
      `,
      matchId,
      limit
    ).toArray();

    return rows.map((row, index) => ({
      userId: row.user_id,
      name: row.user_name,
      points: row.points,
      totalPredictions: row.total_predictions,
      correctPredictions: row.correct_predictions,
      rank: index + 1,
    }));
  }
}