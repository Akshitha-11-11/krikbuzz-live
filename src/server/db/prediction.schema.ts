
export const PREDICTION_SCHEMA = `
  CREATE TABLE IF NOT EXISTS predictions (
    id TEXT PRIMARY KEY NOT NULL,

    match_id TEXT NOT NULL,

    cycle INTEGER NOT NULL
      CHECK (cycle >= 1),

    user_id TEXT NOT NULL,

    user_name TEXT NOT NULL,

    innings INTEGER NOT NULL
      CHECK (innings IN (1, 2)),

    over_number INTEGER NOT NULL
      CHECK (over_number BETWEEN 1 AND 20),

    bucket TEXT NOT NULL
      CHECK (bucket IN ('0-5', '6-10', '11+')),

    status TEXT NOT NULL DEFAULT 'pending'
      CHECK (status IN ('pending', 'settled', 'void')),

    actual_runs INTEGER
      CHECK (actual_runs >= 0),

    points INTEGER
      CHECK (points IN (0, 3, 10)),

    created_at INTEGER NOT NULL,

    settled_at INTEGER,

    CHECK (
      (
        status = 'pending'
        AND actual_runs IS NULL
        AND points IS NULL
        AND settled_at IS NULL
      )
      OR
      (
        status = 'settled'
        AND actual_runs IS NOT NULL
        AND points IS NOT NULL
        AND settled_at IS NOT NULL
      )
      OR
      (
        status = 'void'
        AND actual_runs IS NULL
        AND points IS NULL
        AND settled_at IS NOT NULL
      )
    ),

    UNIQUE (
      match_id,
      cycle,
      innings,
      over_number,
      user_id
    )
  );
  CREATE INDEX IF NOT EXISTS
  idx_predictions_personal_history
ON predictions (
  match_id,
  user_id,
  cycle DESC,
  innings DESC,
  over_number DESC
);
`;
