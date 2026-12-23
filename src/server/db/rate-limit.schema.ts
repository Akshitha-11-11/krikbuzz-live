export const RATE_LIMIT_SCHEMA = `
  CREATE TABLE IF NOT EXISTS auth_rate_limits (
    key TEXT PRIMARY KEY NOT NULL,
    window_start INTEGER NOT NULL,
    request_count INTEGER NOT NULL
      CHECK(request_count > 0)
  );

  CREATE INDEX IF NOT EXISTS
    auth_rate_limits_window_idx
  ON auth_rate_limits(window_start);
`;