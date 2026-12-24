
import {
  describe,
  expect,
  it,
  beforeEach,
  afterEach,
} from "vitest";

import { DatabaseSync } from "node:sqlite";

import {
  MATCH_SCHEMA,
} from "../src/server/db/match.schema";

describe("Match database schema", () => {
  let db: DatabaseSync;

  beforeEach(() => {
    db = new DatabaseSync(":memory:");

    db.exec(MATCH_SCHEMA);
  });

  afterEach(() => {
    db.close();
  });

  function insertBall(
    seq: number = 1,
    cycle: number = 1,
    innings: number = 1,
    over: number = 1,
    ball: number = 1,
    runs: number = 4,
    legal: number = 1,
    wicket: number = 0
  ) {
    db.prepare(`
      INSERT INTO ball_events (
        seq,
        cycle,
        innings,
        over_number,
        ball_number,
        total_runs,
        is_legal,
        is_wicket,
        event_json,
        timestamp
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      seq,
      cycle,
      innings,
      over,
      ball,
      runs,
      legal,
      wicket,
      JSON.stringify({ seq }),
      100000
    );
  }

  it("creates all three match tables", () => {
    const tables = db.prepare(`
      SELECT name
      FROM sqlite_master
      WHERE type = 'table'
    `).all();

    const names = tables.map(
      (table) => table.name
    );

    expect(names).toContain("match_state");
    expect(names).toContain("ball_events");
    expect(names).toContain("match_cycles");
  });

  it("supports repeated schema initialization", () => {
    expect(() =>
      db.exec(MATCH_SCHEMA)
    ).not.toThrow();
  });

  it("retains only required delivery indexes", () => {
    const indexes = db.prepare(`
      SELECT name
      FROM sqlite_master
      WHERE type = 'index'
    `).all();

    const names = indexes.map(
      (index) => index.name
    );

    expect(names).not.toContain(
  "ball_events_cycle_innings_idx"
);

expect(names).not.toContain(
  "ball_events_over_idx"
);

expect(names).not.toContain(
  "ball_events_pending_commentary_idx"
);
  });

  it("stores the current match state", () => {
    db.prepare(`
      INSERT INTO match_state (
        id,
        cycle,
        sequence,
        status,
        state_json,
        updated_at
      )
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(
      "demo",
      1,
      0,
      "live",
      JSON.stringify({ runs: 0 }),
      100000
    );

    const row = db.prepare(`
      SELECT *
      FROM match_state
      WHERE id = ?
    `).get("demo");

    expect(row?.status).toBe("live");
    expect(row?.sequence).toBe(0);
  });

  it("rejects an invalid match status", () => {
    expect(() =>
      db.prepare(`
        INSERT INTO match_state (
          id,
          cycle,
          sequence,
          status,
          state_json,
          updated_at
        )
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(
        "demo",
        1,
        0,
        "invalid",
        "{}",
        100000
      )
    ).toThrow();
  });

  it("stores a delivery event", () => {
    insertBall();

    const row = db.prepare(`
      SELECT *
      FROM ball_events
      WHERE seq = 1
    `).get();

    expect(row?.total_runs).toBe(4);
    expect(row?.is_legal).toBe(1);
  });

  it("defaults commentary to pending", () => {
    insertBall();

    const row = db.prepare(`
      SELECT commentary, commentary_status
      FROM ball_events
      WHERE seq = 1
    `).get();

    expect(row?.commentary).toBeNull();

    expect(
      row?.commentary_status
    ).toBe("pending");
  });

  it("rejects duplicate sequence numbers", () => {
    insertBall(1);

    expect(() =>
      insertBall(1)
    ).toThrow();
  });

  it("rejects a zero sequence number", () => {
    expect(() =>
      insertBall(0)
    ).toThrow();
  });

  it("rejects an invalid cycle", () => {
    expect(() =>
      insertBall(1, 0)
    ).toThrow();
  });

  it("rejects an invalid innings", () => {
    expect(() =>
      insertBall(1, 1, 3)
    ).toThrow();
  });

  it("rejects an invalid over number", () => {
    expect(() =>
      insertBall(1, 1, 1, 21)
    ).toThrow();
  });

  it("rejects an invalid ball number", () => {
    expect(() =>
      insertBall(1, 1, 1, 1, 7)
    ).toThrow();
  });

  it("rejects negative runs", () => {
    expect(() =>
      insertBall(1, 1, 1, 1, 1, -1)
    ).toThrow();
  });

  it("rejects an invalid legal-ball flag", () => {
    expect(() =>
      insertBall(1, 1, 1, 1, 1, 4, 2)
    ).toThrow();
  });

  it("rejects an invalid wicket flag", () => {
    expect(() =>
      insertBall(1, 1, 1, 1, 1, 4, 1, 2)
    ).toThrow();
  });

  it("retrieves missed deliveries in order", () => {
    insertBall(3);
    insertBall(1);
    insertBall(2);

    const rows = db.prepare(`
      SELECT seq
      FROM ball_events
      WHERE seq > ?
      ORDER BY seq ASC
    `).all(1);

    expect(
      rows.map((row) => row.seq)
    ).toEqual([2, 3]);
  });

  it("isolates deliveries by cycle", () => {
    insertBall(1, 1);
    insertBall(2, 1);
    insertBall(3, 2);

    const rows = db.prepare(`
      SELECT seq
      FROM ball_events
      WHERE cycle = ?
      ORDER BY seq ASC
    `).all(2);

    expect(
      rows.map((row) => row.seq)
    ).toEqual([3]);
  });

  it("updates generated commentary", () => {
    insertBall();

    db.prepare(`
      UPDATE ball_events
      SET
        commentary = ?,
        commentary_status = 'ready'
      WHERE seq = ?
    `).run(
      "Arjun scores four runs.",
      1
    );

    const row = db.prepare(`
      SELECT commentary, commentary_status
      FROM ball_events
      WHERE seq = 1
    `).get();

    expect(row?.commentary).toBe(
      "Arjun scores four runs."
    );

    expect(
      row?.commentary_status
    ).toBe("ready");
  });

  it("rejects invalid commentary status", () => {
    insertBall();

    expect(() =>
      db.prepare(`
        UPDATE ball_events
        SET commentary_status = 'invalid'
        WHERE seq = 1
      `).run()
    ).toThrow();
  });

  it("rejects malformed event JSON", () => {
    insertBall();

    expect(() =>
      db.prepare(`
        UPDATE ball_events
        SET event_json = ?
        WHERE seq = 1
      `).run("invalid-json")
    ).toThrow();
  });

  it("stores a completed match cycle", () => {
    db.prepare(`
      INSERT INTO match_cycles (
        cycle,
        first_seq,
        last_seq,
        result_json,
        final_state_json,
        started_at,
        completed_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(
      1,
      1,
      250,
      JSON.stringify({ type: "tie" }),
      "{}",
      100000,
      800000
    );

    const row = db.prepare(`
      SELECT *
      FROM match_cycles
      WHERE cycle = 1
    `).get();

    expect(row?.first_seq).toBe(1);
    expect(row?.last_seq).toBe(250);
  });

  it("rejects an invalid cycle sequence range", () => {
    expect(() =>
      db.prepare(`
        INSERT INTO match_cycles (
          cycle,
          first_seq,
          last_seq,
          result_json,
          final_state_json,
          started_at,
          completed_at
        )
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `).run(
        1,
        250,
        100,
        "{}",
        "{}",
        100000,
        800000
      )
    ).toThrow();
  });

  it("rejects a completion before match start", () => {
    expect(() =>
      db.prepare(`
        INSERT INTO match_cycles (
          cycle,
          first_seq,
          last_seq,
          result_json,
          final_state_json,
          started_at,
          completed_at
        )
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `).run(
        1,
        1,
        250,
        "{}",
        "{}",
        800000,
        100000
      )
    ).toThrow();
  });
});
