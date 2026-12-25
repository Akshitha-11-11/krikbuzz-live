
export const COMMENTARY_RECOVERY_SCHEMA = `
  CREATE TABLE IF NOT EXISTS commentary_recovery (
    id TEXT PRIMARY KEY NOT NULL
      CHECK (id = 'global'),

    initial_cutoff_seq INTEGER NOT NULL
      CHECK (initial_cutoff_seq >= 0),

    fallback_through_seq INTEGER NOT NULL
      CHECK (
        fallback_through_seq >=
        initial_cutoff_seq
      ),

    created_at INTEGER NOT NULL
      CHECK (created_at >= 0),

    updated_at INTEGER NOT NULL
      CHECK (updated_at >= created_at)
  );
`;
