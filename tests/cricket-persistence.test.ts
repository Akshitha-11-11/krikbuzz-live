
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
} from "vitest";

import { DatabaseSync } from "node:sqlite";

import type {
  MatchState,
  DeliveryOutcome,
} from "../src/server/types/cricket";

import {
  MATCH_SCHEMA,
} from "../src/server/db/match.schema";

import {
  MatchRepository,
} from "../src/server/db/match.repository";

import {
  createSQLiteAdapter,
  createTransactionRunner,
} from "./helpers/sqlite";

import {
  createDemoMatch,
} from "../src/server/services/cricket/match";

import {
  processDelivery,
} from "../src/server/services/cricket/delivery-processor";

import {
  generateDelivery,
} from "../src/server/services/simulation/engine";

import {
  createSeededRandom,
} from "../src/server/services/simulation/random";

import {
  createNormalDelivery,
} from "../src/server/services/simulation/deliveries";

import {
  assertInningsConsistency,
} from "../src/server/services/cricket/consistency";

describe("Full match persistence", () => {
  let db: DatabaseSync;
  let repository: MatchRepository;

  beforeEach(() => {
    db = new DatabaseSync(":memory:");

    db.exec(MATCH_SCHEMA);

    repository = new MatchRepository(
      createSQLiteAdapter(db),
      createTransactionRunner(db)
    );
  });

  afterEach(() => {
    db.close();
  });

  function initializeMatch() {
    return repository.initializeMatch(
      createDemoMatch({
        now: 1000,
      })
    );
  }

  function persistDelivery(
    match: MatchState,
    outcome: DeliveryOutcome
  ) {
    const result = processDelivery(
      match,
      outcome,
      match.updatedAt +
        match.config.deliveryIntervalMs
    );

    const stored = repository.persistDelivery(
      result.event,
      result.nextState
    );

    expect(stored.seq).toBe(
      result.event.seq
    );

    expect(repository.getMatch()).toEqual(
      result.nextState
    );

    return result;
  }

  function playCompleteMatch(
    initial: MatchState,
    seed = 42
  ) {
    let match = initial;

    const random = createSeededRandom(seed);

    let deliveries = 0;

    while (match.status === "live") {
      if (deliveries >= 1000) {
        throw new Error(
          "Match exceeded delivery limit"
        );
      }

      const outcome = generateDelivery(
        match,
        random
      );

      const result = persistDelivery(
        match,
        outcome
      );

      match = result.nextState;

      deliveries++;
    }

    for (const innings of match.innings) {
      assertInningsConsistency(
        innings,
        match.config
      );
    }

    return {
      match,
      deliveries,
    };
  }

  it("persists an entire T20 match", () => {
    const initial = initializeMatch();

    const result = playCompleteMatch(
      initial
    );

    expect(result.match.status)
      .toBe("completed");

    expect(result.match.result)
      .not.toBeNull();

    expect(result.match.innings)
      .toHaveLength(2);

    expect(repository.getLatestSequence())
      .toBe(result.match.sequence);

    expect(result.match.sequence)
      .toBe(result.deliveries);
  });

  it("preserves the final first-innings event", () => {
    const initial = initializeMatch();

    const { match } = playCompleteMatch(
      initial
    );

    const firstInningsBalls =
      repository.getInningsBalls(1, 1);

    const lastBall =
      firstInningsBalls[
        firstInningsBalls.length - 1
      ];

    expect(lastBall.innings).toBe(1);

    expect(lastBall.inningsCompleted)
      .toBe(true);

    expect(lastBall.matchCompleted)
      .toBe(false);

    expect(lastBall.score.runs)
      .toBe(match.innings[0].runs);

    expect(lastBall.score.wickets)
      .toBe(match.innings[0].wickets);
  });

  it("archives a completed match automatically", () => {
    const { match } = playCompleteMatch(
      initializeMatch()
    );

    const archive =
      repository.getCompletedCycle(1);

    expect(archive).not.toBeNull();

    expect(archive?.cycle).toBe(1);
    expect(archive?.firstSeq).toBe(1);

    expect(archive?.lastSeq)
      .toBe(match.sequence);

    expect(archive?.result)
      .toEqual(match.result);

    expect(archive?.finalState)
      .toEqual(match);

    expect(archive?.completedAt)
      .toBe(match.completedAt);
  });

  it("persists the final match completion event", () => {
    const { match } = playCompleteMatch(
      initializeMatch()
    );

    const lastBall = repository.getBall(
      match.sequence
    );

    expect(lastBall?.innings).toBe(2);

    expect(lastBall?.inningsCompleted)
      .toBe(true);

    expect(lastBall?.matchCompleted)
      .toBe(true);

    expect(lastBall?.timestamp)
      .toBe(match.completedAt);
  });

  it("restarts with a fresh score and continuous sequence", () => {
    const { match } = playCompleteMatch(
      initializeMatch()
    );

    const restarted =
      repository.restartCompletedMatch(
        match.id,
        match.updatedAt + 2800
      );

    expect(restarted.id).toBe(match.id);

    expect(restarted.cycle).toBe(2);

    expect(restarted.sequence)
      .toBe(match.sequence);

    expect(restarted.status).toBe("live");

    expect(restarted.currentInnings)
      .toBe(1);

    expect(restarted.innings)
      .toHaveLength(1);

    expect(restarted.innings[0].runs)
      .toBe(0);

    expect(restarted.innings[0].wickets)
      .toBe(0);

    expect(restarted.result).toBeNull();

    const next = persistDelivery(
      restarted,
      createNormalDelivery(4)
    );

    expect(next.event.cycle).toBe(2);

    expect(next.event.seq)
      .toBe(match.sequence + 1);
  });

  it("replays deliveries across match cycles", () => {
    const { match } = playCompleteMatch(
      initializeMatch()
    );

    const lastSequence = match.sequence;

    let restarted =
      repository.restartCompletedMatch(
        match.id,
        match.updatedAt + 2800
      );

    for (let i = 0; i < 5; i++) {
      restarted = persistDelivery(
        restarted,
        createNormalDelivery(1)
      ).nextState;
    }

    const replay = repository.getBallsSince(
      lastSequence - 3,
      100
    );

    expect(replay).toHaveLength(8);

    expect(replay.map(ball => ball.seq))
      .toEqual(
        Array.from(
          { length: 8 },
          (_, i) => lastSequence - 2 + i
        )
      );

    expect(replay.map(ball => ball.cycle))
      .toEqual([
        1, 1, 1,
        2, 2, 2, 2, 2,
      ]);
  });

  it("recovers the current state through a new repository instance", () => {
    let match = initializeMatch();

    for (let i = 0; i < 10; i++) {
      match = persistDelivery(
        match,
        createNormalDelivery(1)
      ).nextState;
    }

    // Recreate the repository while
    // retaining the existing database.

    repository = new MatchRepository(
      createSQLiteAdapter(db),
      createTransactionRunner(db)
    );

    const recovered =
      repository.getMatch();

    expect(recovered).toEqual(match);

    if (!recovered) {
      throw new Error(
        "Persisted match not found"
      );
    }

    const next = persistDelivery(
      recovered,
      createNormalDelivery(4)
    );

    expect(next.event.seq).toBe(11);

    expect(next.event.score.runs)
      .toBe(14);
  });

  it("preserves multiple completed match archives", () => {
    let match = initializeMatch();

    const start = performance.now();

    let totalDeliveries = 0;

    for (let cycle = 1; cycle <= 5; cycle++) {
      const result = playCompleteMatch(
        match,
        cycle * 42
      );

      match = result.match;

      totalDeliveries += result.deliveries;

      expect(match.cycle).toBe(cycle);

      expect(match.sequence)
        .toBe(totalDeliveries);

      expect(
        repository.getCompletedCycle(cycle)
      ).not.toBeNull();

      if (cycle < 5) {
        match =
          repository.restartCompletedMatch(
            match.id,
            match.updatedAt + 2800
          );
      }
    }

    let expectedFirstSequence = 1;

    for (let cycle = 1; cycle <= 5; cycle++) {
      const archive =
        repository.getCompletedCycle(cycle);

      if (!archive) {
        throw new Error(
          `Missing archive for cycle ${cycle}`
        );
      }

      expect(archive.firstSeq)
        .toBe(expectedFirstSequence);

      expectedFirstSequence =
        archive.lastSeq + 1;
    }

    expect(repository.getLatestSequence())
      .toBe(totalDeliveries);

    console.log({
      event: "match_persistence_benchmark",
      completedMatches: 5,
      totalDeliveries,
      finalSequence: match.sequence,
      durationMs: Math.round(
        performance.now() - start
      ),
    });
  }, 30000);

  it("rolls back a failed delivery transaction", () => {
    const match = initializeMatch();

    const result = processDelivery(
      match,
      createNormalDelivery(4),
      match.updatedAt + 2800
    );

    // Force the state update to fail
    // after the ball insert.

    db.exec(`
      CREATE TRIGGER fail_state_update
      BEFORE UPDATE ON match_state
      BEGIN
        SELECT RAISE(
          ABORT,
          'forced persistence failure'
        );
      END;
    `);

    expect(() =>
      repository.persistDelivery(
        result.event,
        result.nextState
      )
    ).toThrow();

    expect(repository.getBall(1))
      .toBeNull();

    expect(repository.getLatestSequence())
      .toBe(0);

    expect(repository.getMatch())
      .toEqual(match);

    // Remove the simulated failure
    // and retry the same delivery.

    db.exec(`
      DROP TRIGGER fail_state_update;
    `);

    repository.persistDelivery(
      result.event,
      result.nextState
    );

    expect(repository.getLatestSequence())
      .toBe(1);

    expect(repository.getMatch())
      .toEqual(result.nextState);
  });
});
