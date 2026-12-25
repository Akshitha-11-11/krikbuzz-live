
export const AI_BUDGET_SCHEMA = `
  CREATE TABLE IF NOT EXISTS ai_daily_usage (
    day_start INTEGER NOT NULL
      CHECK (day_start >= 0),

    task TEXT NOT NULL
      CHECK (
        task IN (
          'commentary',
          'moderation',
          'ask',
          'summary'
        )
      ),

    consumed_units INTEGER NOT NULL DEFAULT 0
      CHECK (consumed_units >= 0),

    reserved_units INTEGER NOT NULL DEFAULT 0
      CHECK (reserved_units >= 0),

    request_count INTEGER NOT NULL DEFAULT 0
      CHECK (request_count >= 0),

    PRIMARY KEY (day_start, task)
  ) WITHOUT ROWID;

  CREATE TABLE IF NOT EXISTS ai_reservations (
    id TEXT PRIMARY KEY NOT NULL,

    day_start INTEGER NOT NULL
      CHECK (day_start >= 0),

    task TEXT NOT NULL
      CHECK (
        task IN (
          'commentary',
          'moderation',
          'ask',
          'summary'
        )
      ),

    reserved_units INTEGER NOT NULL
      CHECK (reserved_units > 0),

    actual_units INTEGER
      CHECK (actual_units >= 0),

    status TEXT NOT NULL DEFAULT 'pending'
      CHECK (
        status IN (
          'pending',
          'settled',
          'unknown'
        )
      ),

    created_at INTEGER NOT NULL
      CHECK (created_at >= 0),

    settled_at INTEGER
      CHECK (settled_at >= created_at)
  ) WITHOUT ROWID;
`;
