export const USERS_SCHEMA = `
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    password_salt TEXT NOT NULL,
    password_iterations INTEGER NOT NULL
      CHECK(password_iterations > 0),
    role TEXT NOT NULL DEFAULT 'fan'
      CHECK(role IN ('fan', 'admin')),
    created_at INTEGER NOT NULL
  );

  CREATE UNIQUE INDEX IF NOT EXISTS
    users_single_admin
  ON users(role)
  WHERE role = 'admin';
`;