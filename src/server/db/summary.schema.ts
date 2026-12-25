
export const SUMMARY_SCHEMA = `
CREATE TABLE IF NOT EXISTS innings_summaries (
  match_id TEXT NOT NULL,

  cycle INTEGER NOT NULL
    CHECK (cycle >= 1),

  innings INTEGER NOT NULL
    CHECK (innings IN (1, 2)),

  as_of_sequence INTEGER NOT NULL
    CHECK (as_of_sequence > 0),

  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (
      status IN ('pending', 'ready', 'fallback')
    ),

  facts_json TEXT NOT NULL
    CHECK (
      json_valid(facts_json)
      AND json_type(facts_json) = 'object'
    ),

  highlights_json TEXT NOT NULL DEFAULT '[]'
    CHECK (
      json_valid(highlights_json)
      AND json_type(highlights_json) = 'array'
    ),

  model TEXT,

  created_at INTEGER NOT NULL
    CHECK (created_at >= 0),

  generated_at INTEGER
    CHECK (
      generated_at IS NULL
      OR generated_at >= created_at
    ),

  PRIMARY KEY (match_id, cycle, innings),

  CHECK (
    (
      status = 'pending'
      AND generated_at IS NULL
      AND model IS NULL
      AND json_array_length(highlights_json) = 0
    )
    OR
    (
      status IN ('ready', 'fallback')
      AND generated_at IS NOT NULL
      AND json_array_length(highlights_json) = 3
    )
  ),

  CHECK (
    status != 'ready'
    OR model IS NOT NULL
  )
);

CREATE INDEX IF NOT EXISTS
  innings_summaries_pending_idx
ON innings_summaries (created_at)
WHERE status = 'pending';
`;
