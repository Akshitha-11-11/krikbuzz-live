
import {
  describe,
  it,
  expect,
  beforeEach,
  afterEach
} from "vitest";

import { DatabaseSync } from "node:sqlite";

import {
  RATE_LIMIT_SCHEMA
} from "../src/server/db/rate-limit.schema";

import {
  AuthRateLimitStore
} from "../src/server/db/rate-limit.store";

describe("SQLite authentication rate limiter", () => {

  let db: DatabaseSync;
  let sql: SqlStorage;
  let store: AuthRateLimitStore;

  const NOW = 600_000;

  beforeEach(() => {

    db = new DatabaseSync(":memory:");

    db.exec(RATE_LIMIT_SCHEMA);

    sql = {
      exec(query: string, ...params: any[]) {

        const statement = db.prepare(query);

        if (statement.columns().length > 0) {
          const rows = statement.all(...params);

          return {
            toArray: () => rows
          };
        }

        statement.run(...params);

        return {
          toArray: () => []
        };
      }
    } as unknown as SqlStorage;

    store = new AuthRateLimitStore(sql);
  });

  afterEach(() => {
    db.close();
  });

  it("allows the first login request", () => {

    const result = store.consume(
      "login", "client-a", NOW
    );

    expect(result.allowed).toBe(true);
    expect(result.remaining).toBe(9);
    expect(result.retryAfter).toBe(0);
  });

  it("allows exactly ten login requests", () => {

    for (let i = 0; i < 10; i++) {
      expect(
        store.consume("login", "client-a", NOW)
          .allowed
      ).toBe(true);
    }
  });

  it("blocks the eleventh login request", () => {

    for (let i = 0; i < 10; i++) {
      store.consume("login", "client-a", NOW);
    }

    const result = store.consume(
      "login", "client-a", NOW
    );

    expect(result.allowed).toBe(false);
    expect(result.remaining).toBe(0);
    expect(result.retryAfter).toBe(60);
  });

  it("blocks the sixth signup request", () => {

    for (let i = 0; i < 5; i++) {
      store.consume("signup", "client-a", NOW);
    }

    expect(
      store.consume("signup", "client-a", NOW)
        .allowed
    ).toBe(false);
  });

  it("blocks the fourth admin provisioning request", () => {

    for (let i = 0; i < 3; i++) {
      store.consume(
        "provision-admin", "client-a", NOW
      );
    }

    expect(
      store.consume(
        "provision-admin", "client-a", NOW
      ).allowed
    ).toBe(false);
  });

  it("blocks the twenty-first account login attempt", () => {

    for (let i = 0; i < 20; i++) {

      expect(
        store.consume(
          "login-account", "account-a", NOW
        ).allowed
      ).toBe(true);
    }

    expect(
      store.consume(
        "login-account", "account-a", NOW
      ).allowed
    ).toBe(false);
  });

  it("maintains independent client counters", () => {

    for (let i = 0; i < 10; i++) {
      store.consume("login", "client-a", NOW);
    }

    expect(
      store.consume("login", "client-a", NOW)
        .allowed
    ).toBe(false);

    expect(
      store.consume("login", "client-b", NOW)
        .allowed
    ).toBe(true);
  });

  it("maintains independent operation counters", () => {

    for (let i = 0; i < 10; i++) {
      store.consume("login", "client-a", NOW);
    }

    const result = store.consume(
      "signup", "client-a", NOW
    );

    expect(result.allowed).toBe(true);
    expect(result.remaining).toBe(4);
  });

  it("resets the counter in the next window", () => {

    for (let i = 0; i < 10; i++) {
      store.consume("login", "client-a", NOW);
    }

    const result = store.consume(
      "login", "client-a", NOW + 60_000
    );

    expect(result.allowed).toBe(true);
    expect(result.remaining).toBe(9);
  });

  it("returns the correct retry time", () => {

    for (let i = 0; i < 10; i++) {
      store.consume("login", "client-a", NOW);
    }

    const result = store.consume(
      "login", "client-a", NOW + 45_000
    );

    expect(result.allowed).toBe(false);
    expect(result.retryAfter).toBe(15);
  });

  it("preserves counters across store instances", () => {

    store.consume("login", "client-a", NOW);
    store.consume("login", "client-a", NOW);

    const newStore = new AuthRateLimitStore(sql);

    const result = newStore.consume(
      "login", "client-a", NOW
    );

    expect(result.remaining).toBe(7);
  });

  it("cleans up expired rate limit records", () => {

    store.consume("login", "old-client", NOW);

    store.consume(
      "login", "new-client", NOW + 180_000
    );

    const rows = db.prepare(
      "SELECT key FROM auth_rate_limits"
    ).all();

    expect(rows).toHaveLength(1);

    expect(rows[0].key).toBe(
      "login:new-client"
    );
  });

});
