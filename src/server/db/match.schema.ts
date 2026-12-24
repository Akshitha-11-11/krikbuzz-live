
export const MATCH_SCHEMA = `
CREATE TABLE IF NOT EXISTS match_state (
  id TEXT PRIMARY KEY NOT NULL,

  cycle INTEGER NOT NULL
    CHECK (cycle >= 1),

  sequence INTEGER NOT NULL
    CHECK (sequence >= 0),

  status TEXT NOT NULL
    CHECK (
      status IN (
        'scheduled',
        'live',
        'completed'
      )
    ),

  state_json TEXT NOT NULL
    CHECK (json_valid(state_json)),

  updated_at INTEGER NOT NULL
    CHECK (updated_at >= 0)
);

CREATE TABLE IF NOT EXISTS ball_events (
  seq INTEGER PRIMARY KEY
    CHECK (seq > 0),

  cycle INTEGER NOT NULL
    CHECK (cycle >= 1),

  innings INTEGER NOT NULL
    CHECK (innings IN (1, 2)),

  over_number INTEGER NOT NULL
    CHECK (over_number BETWEEN 1 AND 20),

  ball_number INTEGER NOT NULL
    CHECK (ball_number BETWEEN 1 AND 6),

  total_runs INTEGER NOT NULL
    CHECK (total_runs >= 0),

  is_legal INTEGER NOT NULL
    CHECK (is_legal IN (0, 1)),

  is_wicket INTEGER NOT NULL
    CHECK (is_wicket IN (0, 1)),

  event_json TEXT NOT NULL
    CHECK (json_valid(event_json)),

  commentary TEXT,

  commentary_status TEXT NOT NULL
    DEFAULT 'pending'
    CHECK (
      commentary_status IN (
        'pending',
        'ready',
        'fallback'
      )
    ),

  timestamp INTEGER NOT NULL
    CHECK (timestamp >= 0)
);

DROP INDEX IF EXISTS ball_events_cycle_innings_idx;

DROP INDEX IF EXISTS ball_events_over_idx;

DROP INDEX IF EXISTS ball_events_pending_commentary_idx;

CREATE TABLE IF NOT EXISTS match_cycles (
  cycle INTEGER PRIMARY KEY
    CHECK (cycle >= 1),

  first_seq INTEGER NOT NULL
    CHECK (first_seq > 0),

  last_seq INTEGER NOT NULL
    CHECK (last_seq >= first_seq),

  result_json TEXT NOT NULL
    CHECK (json_valid(result_json)),

  final_state_json TEXT NOT NULL
    CHECK (json_valid(final_state_json)),

  started_at INTEGER NOT NULL
    CHECK (started_at >= 0),

  completed_at INTEGER NOT NULL
    CHECK (completed_at >= started_at)
);
CREATE TABLE IF NOT EXISTS commentary_batches (
  first_seq INTEGER PRIMARY KEY
    CHECK (first_seq > 0),

  last_seq INTEGER NOT NULL
    CHECK (
      last_seq >= first_seq
      AND last_seq - first_seq < 8
    ),

  entries_json TEXT NOT NULL
    CHECK (
      json_valid(entries_json)
      AND json_type(entries_json) = 'object'
    ),

  created_at INTEGER NOT NULL
    CHECK (created_at >= 0)
);
`;
