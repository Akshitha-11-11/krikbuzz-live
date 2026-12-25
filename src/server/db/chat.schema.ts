
export const CHAT_SCHEMA = `
  CREATE TABLE IF NOT EXISTS chat_messages (
    id TEXT PRIMARY KEY NOT NULL,

    match_id TEXT NOT NULL,

    cycle INTEGER NOT NULL
      CHECK (cycle >= 1),

    user_id TEXT NOT NULL,

    user_name TEXT NOT NULL,

    role TEXT NOT NULL
      CHECK (role IN ('fan', 'admin')),

    text TEXT NOT NULL
      CHECK (length(text) BETWEEN 1 AND 280),

    timestamp INTEGER NOT NULL
      CHECK (timestamp >= 0)
  );

  CREATE INDEX IF NOT EXISTS
    chat_messages_timestamp_idx
  ON chat_messages(timestamp);

  CREATE TABLE IF NOT EXISTS chat_rate_limits (
    user_id TEXT PRIMARY KEY NOT NULL,

    timestamps_json TEXT NOT NULL
      CHECK (
        json_valid(timestamps_json)
        AND json_type(timestamps_json) = 'array'
      ),

    updated_at INTEGER NOT NULL
  );
`;
