export const REPLAY_BUDGET_SCHEMA = `
  CREATE TABLE IF NOT EXISTS replay_budget (
    id TEXT PRIMARY KEY CHECK (id = 'global'),

    day_start INTEGER NOT NULL
      CHECK (day_start >= 0),

    reserved_rows INTEGER NOT NULL DEFAULT 0
      CHECK (reserved_rows >= 0)
  );
`;