
import {
  describe,
  it,
  expect,
  beforeEach,
  afterEach,
} from "vitest";

import { DatabaseSync } from "node:sqlite";

import { MATCH_SCHEMA } from
  "../src/server/db/match.schema";

import { MatchRepository } from
  "../src/server/db/match.repository";

import { createDemoMatch } from
  "../src/server/services/cricket/match";

import { processDelivery } from
  "../src/server/services/cricket/delivery-processor";

import { generateDelivery } from
  "../src/server/services/simulation/engine";

import { createSeededRandom } from
  "../src/server/services/simulation/random";

import {
  createSQLiteAdapter,
  createTransactionRunner,
} from "./helpers/sqlite";

import type { MatchState } from
  "../src/server/types/cricket";

describe("Match checkpoint persistence", () => {
  let db: DatabaseSync;
  let repository: MatchRepository;
  let state: MatchState;

  let random: ReturnType<typeof createSeededRandom>;

  function createRepository() {
    return new MatchRepository(
      createSQLiteAdapter(db),
      createTransactionRunner(db),
      24
    );
  }

  function getCheckpointSequence(): number {
    const row = db.prepare(`
      SELECT sequence
      FROM match_state
      WHERE id = 'demo'
    `).get();

    return Number(row?.sequence);
  }

  function simulate(count: number) {
    for (let i = 0; i < count; i++) {
      if (state.status === "completed") break;

      const outcome = generateDelivery(
        state,
        random
      );

      const { event, nextState } =
        processDelivery(
          state,
          outcome,
          state.updatedAt + 2800
        );

      repository.persistDelivery(
        event,
        nextState
      );

      state = nextState;
    }
  }

  beforeEach(() => {
    db = new DatabaseSync(":memory:");

    db.exec(MATCH_SCHEMA);

    repository = createRepository();

    random = createSeededRandom(42);

    state = createDemoMatch({
      now: 1000,
    });

    repository.initializeMatch(state);
  });

  afterEach(() => {
    db.close();
  });

  it("stores the initial checkpoint", () => {
    expect(getCheckpointSequence()).toBe(0);
  });

  it("persists deliveries without updating the checkpoint", () => {
    simulate(10);

    expect(getCheckpointSequence()).toBe(0);

    expect(
      repository.getLatestSequence()
    ).toBe(10);

    expect(
      repository.getBallsSince(0)
    ).toHaveLength(10);
  });

  it("writes a checkpoint at sequence 24", () => {
    simulate(24);

    expect(getCheckpointSequence()).toBe(24);
  });

  it("writes another checkpoint at sequence 48", () => {
    simulate(48);

    expect(getCheckpointSequence()).toBe(48);
  });

  it("recovers the latest state between checkpoints", () => {
    simulate(35);

    expect(getCheckpointSequence()).toBe(24);

    expect(repository.getMatch()).toEqual(state);
  });

  it("recovers state from a fresh repository instance", () => {
    simulate(47);

    const recoveredRepository =
      createRepository();

    expect(
      recoveredRepository.getMatch()
    ).toEqual(state);
  });

  it("preserves ordered delivery history", () => {
    simulate(50);

    const events =
      repository.getBallsSince(0);

    expect(events).toHaveLength(50);

    expect(
      events.map((event) => event.seq)
    ).toEqual(
      Array.from(
        { length: 50 },
        (_, index) => index + 1
      )
    );
  });

  it("continues simulation after recovery", () => {
    simulate(35);

    repository = createRepository();

    state = repository.getMatch()!;

    simulate(15);

    expect(state.sequence).toBe(50);

    expect(repository.getMatch()).toEqual(state);

    expect(getCheckpointSequence()).toBe(48);
  });

  it("checkpoints the innings transition", () => {
    while (state.currentInnings === 1) {
      simulate(1);
    }

    expect(getCheckpointSequence()).toBe(
      state.sequence
    );

    expect(repository.getMatch()).toEqual(state);
  });

  it("checkpoints match completion", () => {
    simulate(1000);

    expect(state.status).toBe("completed");

    expect(getCheckpointSequence()).toBe(
      state.sequence
    );

    expect(repository.getMatch()).toEqual(state);
  });

  it("archives the completed match", () => {
    simulate(1000);

    const archive =
      repository.getCompletedCycle(1);

    expect(archive).not.toBeNull();

    expect(archive?.finalState).toEqual(state);
  });

  it("preserves sequence continuity after restarting", () => {
    simulate(1000);

    const previousSequence = state.sequence;

    state = repository.restartCompletedMatch(
      "demo",
      state.updatedAt + 2800
    );

    expect(state.cycle).toBe(2);

    expect(state.sequence).toBe(
      previousSequence
    );

    expect(getCheckpointSequence()).toBe(
      previousSequence
    );

    simulate(5);

    expect(state.sequence).toBe(
      previousSequence + 5
    );

    expect(repository.getMatch()).toEqual(state);
  });

  it("rolls back delivery when checkpoint update fails", () => {
    simulate(23);

    const previousState = structuredClone(state);

    db.exec(`
      CREATE TRIGGER reject_checkpoint
      BEFORE UPDATE ON match_state
      BEGIN
        SELECT RAISE(
          ABORT,
          'Forced checkpoint failure'
        );
      END;
    `);

    expect(() => simulate(1)).toThrow();

    expect(
      repository.getLatestSequence()
    ).toBe(23);

    expect(repository.getBall(24)).toBeNull();

    expect(getCheckpointSequence()).toBe(0);

    expect(repository.getMatch()).toEqual(
      previousState
    );
  });
});
