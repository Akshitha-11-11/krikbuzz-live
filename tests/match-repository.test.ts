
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

import {
  MatchRepository,
} from "../src/server/db/match.repository";

import {
  createDemoMatch,
  getCurrentInnings,
} from "../src/server/services/cricket/match";

import {
  createSQLiteAdapter,
  createTransactionRunner,
} from "./helpers/sqlite";

import {
  createDeliveryFixture,
  createInningsTransitionFixture,
  createCompletionFixture,
} from "./helpers/cricket";

describe("MatchRepository integration", () => {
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

  function initialize() {
    return repository.initializeMatch(
      createDemoMatch({
        now: 100000,
      })
    );
  }

  function currentMatch() {
    const match = repository.getMatch();

    if (!match) {
      throw new Error("Test match not initialized");
    }

    return match;
  }

  function persistBall(runs: number = 4) {
    const fixture = createDeliveryFixture(
      currentMatch(),
      runs
    );

    return repository.persistDelivery(
      fixture.event,
      fixture.nextState
    );
  }

  function completeMatch() {
    initialize();

    const transition =
      createInningsTransitionFixture(
        currentMatch()
      );

    repository.persistDelivery(
      transition.event,
      transition.nextState
    );

    const completion =
      createCompletionFixture(
        currentMatch()
      );

    repository.persistDelivery(
      completion.event,
      completion.nextState
    );

    return currentMatch();
  }

  describe("Match initialization", () => {
    it("returns null before initialization", () => {
      expect(
        repository.getMatch()
      ).toBeNull();
    });

    it("initializes a new match", () => {
      const match = initialize();

      expect(match.id).toBe("demo");
      expect(match.sequence).toBe(0);
      expect(match.status).toBe("live");
    });

    it("restores persisted match state", () => {
      const match = initialize();

      expect(
        repository.getMatch()
      ).toEqual(match);
    });

    it("does not overwrite an existing match", () => {
      initialize();

      persistBall();

      const restored =
        repository.initializeMatch(
          createDemoMatch()
        );

      expect(restored.sequence).toBe(1);

      expect(
        getCurrentInnings(restored).runs
      ).toBe(4);
    });
  });

  describe("Delivery persistence", () => {
    it("persists a delivery", () => {
      initialize();

      const ball = persistBall();

      expect(ball.seq).toBe(1);
      expect(ball.totalRuns).toBe(4);

      expect(
        repository.getBall(1)
      ).toEqual(ball);
    });

    it("updates the scoreboard", () => {
      initialize();

      persistBall();

      const match = currentMatch();

      expect(match.sequence).toBe(1);

      expect(
        getCurrentInnings(match).runs
      ).toBe(4);
    });

    it("increments delivery sequences", () => {
      initialize();

      persistBall();
      persistBall();
      persistBall();

      expect(
        repository.getLatestSequence()
      ).toBe(3);
    });

    it("stores cumulative scores", () => {
      initialize();

      persistBall(4);
      persistBall(6);
      persistBall(0);

      expect(
        getCurrentInnings(currentMatch()).runs
      ).toBe(10);
    });

    it("initializes pending commentary", () => {
      initialize();

      const ball = persistBall();

      expect(ball.commentary).toBeNull();

      expect(
        ball.commentaryStatus
      ).toBe("pending");
    });
  });

  describe("Read operations", () => {
    it("returns null for a missing delivery", () => {
      expect(
        repository.getBall(100)
      ).toBeNull();
    });

    it("returns zero for empty delivery history", () => {
      expect(
        repository.getLatestSequence()
      ).toBe(0);
    });

    it("retrieves missed deliveries in order", () => {
      initialize();

      persistBall();
      persistBall();
      persistBall();

      const balls =
        repository.getBallsSince(1);

      expect(
        balls.map(ball => ball.seq)
      ).toEqual([2, 3]);
    });

    it("respects the replay batch limit", () => {
      initialize();

      persistBall();
      persistBall();
      persistBall();

      const balls =
        repository.getBallsSince(0, 2);

      expect(
        balls.map(ball => ball.seq)
      ).toEqual([1, 2]);
    });

    it("retrieves recent balls chronologically", () => {
      initialize();

      persistBall();
      persistBall();
      persistBall();

      const balls =
        repository.getLatestBalls(2);

      expect(
        balls.map(ball => ball.seq)
      ).toEqual([2, 3]);
    });

    it("retrieves deliveries by innings", () => {
      initialize();

      persistBall();
      persistBall();

      expect(
        repository.getInningsBalls(1, 1)
      ).toHaveLength(2);

      expect(
        repository.getInningsBalls(1, 2)
      ).toHaveLength(0);
    });

    it("retrieves deliveries by over", () => {
      initialize();

      for (let i = 0; i < 7; i++) {
        persistBall(0);
      }

      expect(
        repository.getOverBalls(1, 1, 1)
      ).toHaveLength(6);

      expect(
        repository.getOverBalls(1, 1, 2)
      ).toHaveLength(1);
    });

    it("retrieves the first sequence of a cycle", () => {
      initialize();

      persistBall();
      persistBall();

      expect(
        repository.getFirstSequenceForCycle(1)
      ).toBe(1);

      expect(
        repository.getFirstSequenceForCycle(2)
      ).toBeNull();
    });
  });

  describe("Consistency validation", () => {
    it("rejects persistence before initialization", () => {
      const fixture = createDeliveryFixture(
        createDemoMatch()
      );

      expect(() =>
        repository.persistDelivery(
          fixture.event,
          fixture.nextState
        )
      ).toThrow("initialized");
    });

    it("rejects mismatched match IDs", () => {
      const fixture = createDeliveryFixture(
        initialize()
      );

      fixture.event.matchId = "other";

      expect(() =>
        repository.persistDelivery(
          fixture.event,
          fixture.nextState
        )
      ).toThrow("Match ID mismatch");
    });

    it("rejects mismatched sequences", () => {
      const fixture = createDeliveryFixture(
        initialize()
      );

      fixture.event.seq = 2;

      expect(() =>
        repository.persistDelivery(
          fixture.event,
          fixture.nextState
        )
      ).toThrow("Sequence mismatch");
    });

    it("rejects duplicate deliveries", () => {
      const fixture = createDeliveryFixture(
        initialize()
      );

      repository.persistDelivery(
        fixture.event,
        fixture.nextState
      );

      expect(() =>
        repository.persistDelivery(
          fixture.event,
          fixture.nextState
        )
      ).toThrow("sequence conflict");

      expect(
        repository.getLatestSequence()
      ).toBe(1);
    });

    it("rejects skipped sequences", () => {
      const fixture = createDeliveryFixture(
        initialize()
      );

      fixture.event.seq = 5;
      fixture.nextState.sequence = 5;

      expect(() =>
        repository.persistDelivery(
          fixture.event,
          fixture.nextState
        )
      ).toThrow("sequence conflict");
    });

    it("rejects mismatched cycles", () => {
      const fixture = createDeliveryFixture(
        initialize()
      );

      fixture.event.cycle = 2;

      expect(() =>
        repository.persistDelivery(
          fixture.event,
          fixture.nextState
        )
      ).toThrow("Cycle mismatch");
    });

    it("rejects mismatched scores", () => {
      const fixture = createDeliveryFixture(
        initialize()
      );

      fixture.event.score.runs = 100;

      expect(() =>
        repository.persistDelivery(
          fixture.event,
          fixture.nextState
        )
      ).toThrow("score mismatch");
    });

    it("rejects mismatched timestamps", () => {
      const fixture = createDeliveryFixture(
        initialize()
      );

      fixture.event.timestamp += 1000;

      expect(() =>
        repository.persistDelivery(
          fixture.event,
          fixture.nextState
        )
      ).toThrow("Timestamp mismatch");
    });
  });

  describe("Transaction rollback", () => {
    it("rolls back a delivery when scoreboard update fails", () => {
      const initial = initialize();

      db.exec(`
        CREATE TRIGGER fail_scoreboard_update
        BEFORE UPDATE ON match_state
        BEGIN
          SELECT RAISE(
            ABORT,
            'Forced scoreboard failure'
          );
        END;
      `);

      expect(() =>
        persistBall()
      ).toThrow("Forced scoreboard failure");

      expect(
        repository.getBall(1)
      ).toBeNull();

      expect(
        repository.getMatch()
      ).toEqual(initial);

      expect(
        repository.getLatestSequence()
      ).toBe(0);
    });

    it("rolls back state when delivery insertion fails", () => {
      const initial = initialize();

      db.exec(`
        CREATE TRIGGER fail_delivery_insert
        BEFORE INSERT ON ball_events
        BEGIN
          SELECT RAISE(
            ABORT,
            'Forced delivery failure'
          );
        END;
      `);

      expect(() =>
        persistBall()
      ).toThrow("Forced delivery failure");

      expect(
        repository.getMatch()
      ).toEqual(initial);

      expect(
        repository.getLatestSequence()
      ).toBe(0);
    });

    it("rolls back delivery and state when archival fails", () => {
      initialize();

      const transition =
        createInningsTransitionFixture(
          currentMatch()
        );

      repository.persistDelivery(
        transition.event,
        transition.nextState
      );

      const previous = currentMatch();

      const completion =
        createCompletionFixture(previous);

      db.exec(`
        CREATE TRIGGER fail_archive_insert
        BEFORE INSERT ON match_cycles
        BEGIN
          SELECT RAISE(
            ABORT,
            'Forced archive failure'
          );
        END;
      `);

      expect(() =>
        repository.persistDelivery(
          completion.event,
          completion.nextState
        )
      ).toThrow("Forced archive failure");

      expect(
        repository.getMatch()
      ).toEqual(previous);

      expect(
        repository.getBall(2)
      ).toBeNull();

      expect(
        repository.getCompletedCycle(1)
      ).toBeNull();

      expect(
        repository.getLatestSequence()
      ).toBe(1);
    });
  });

  describe("Commentary updates", () => {
    it("retrieves pending commentary in order", () => {
      initialize();

      persistBall();
      persistBall();
      persistBall();

      expect(
        repository
          .getPendingCommentary(2)
          .map(ball => ball.seq)
      ).toEqual([1, 2]);
    });

    it("stores generated commentary", () => {
      initialize();

      persistBall();

      const updated =
        repository.updateCommentary(
          1,
          "Arjun scores four runs.",
          "ready"
        );

      expect(updated).toBe(true);

      expect(
        repository.getBall(1)?.commentary
      ).toBe("Arjun scores four runs.");

      expect(
        repository.getBall(1)?.commentaryStatus
      ).toBe("ready");

      expect(
        repository.getPendingCommentary()
      ).toHaveLength(0);
    });

    it("stores fallback commentary", () => {
      initialize();

      persistBall();

      repository.updateCommentary(
        1,
        "Four runs.",
        "fallback"
      );

      expect(
        repository.getBall(1)?.commentaryStatus
      ).toBe("fallback");
    });

    it("does not overwrite completed commentary", () => {
      initialize();

      persistBall();

      repository.updateCommentary(
        1,
        "Four runs.",
        "ready"
      );

      const updated =
        repository.updateCommentary(
          1,
          "Replacement commentary.",
          "ready"
        );

      expect(updated).toBe(false);

      expect(
        repository.getBall(1)?.commentary
      ).toBe("Four runs.");
    });

    it("rejects invalid commentary text", () => {
      initialize();

      persistBall();

      expect(() =>
        repository.updateCommentary(
          1,
          "   ",
          "ready"
        )
      ).toThrow("Invalid commentary text");

      expect(() =>
        repository.updateCommentary(
          1,
          "a".repeat(281),
          "ready"
        )
      ).toThrow("Invalid commentary text");

      expect(() =>
        repository.updateCommentary(
          1,
          "Line one\nLine two",
          "ready"
        )
      ).toThrow("Invalid commentary text");
    });
  });

  describe("Match archival and restart", () => {
    it("persists an innings transition", () => {
      initialize();

      const fixture =
        createInningsTransitionFixture(
          currentMatch()
        );

      const ball =
        repository.persistDelivery(
          fixture.event,
          fixture.nextState
        );

      const match = currentMatch();

      expect(ball.innings).toBe(1);
      expect(ball.inningsCompleted).toBe(true);

      expect(match.currentInnings).toBe(2);
      expect(match.innings).toHaveLength(2);

      expect(
        match.innings[0].completed
      ).toBe(true);
    });

    it("archives a completed match", () => {
      const completed = completeMatch();

      const archive =
        repository.getCompletedCycle(1);

      expect(completed.status).toBe("completed");

      expect(archive).not.toBeNull();

      expect(
        archive?.finalState
      ).toEqual(completed);

      expect(
        archive?.result
      ).toEqual(completed.result);

      expect(archive?.firstSeq).toBe(1);
      expect(archive?.lastSeq).toBe(2);
    });

    it("rejects deliveries after match completion", () => {
      const completed = completeMatch();

      const fixture =
        createDeliveryFixture(completed);

      fixture.event.inningsCompleted = true;
      fixture.event.matchCompleted = true;

      expect(() =>
        repository.persistDelivery(
          fixture.event,
          fixture.nextState
        )
      ).toThrow("Match is not live");
    });

    it("rejects restarting a live match", () => {
      initialize();

      expect(() =>
        repository.restartCompletedMatch()
      ).toThrow(
        "Only completed matches can be restarted"
      );
    });

    it("restarts a completed match", () => {
      const completed = completeMatch();

      const restarted =
        repository.restartCompletedMatch(
          "demo",
          completed.updatedAt + 2800
        );

      expect(restarted.cycle).toBe(2);
      expect(restarted.status).toBe("live");
      expect(restarted.currentInnings).toBe(1);

      expect(restarted.result).toBeNull();

      expect(
        getCurrentInnings(restarted).runs
      ).toBe(0);
    });

    it("preserves global sequence across cycles", () => {
      const completed = completeMatch();

      const restarted =
        repository.restartCompletedMatch(
          "demo",
          completed.updatedAt + 2800
        );

      expect(restarted.sequence).toBe(2);

      const ball = persistBall();

      expect(ball.seq).toBe(3);
      expect(ball.cycle).toBe(2);

      expect(
        repository.getLatestSequence()
      ).toBe(3);
    });

    it("preserves historical deliveries and archives", () => {
      const completed = completeMatch();

      repository.restartCompletedMatch(
        "demo",
        completed.updatedAt + 2800
      );

      persistBall();

      const balls =
        repository.getBallsSince(0);

      expect(
        balls.map(ball => ball.seq)
      ).toEqual([1, 2, 3]);

      expect(
        balls.map(ball => ball.cycle)
      ).toEqual([1, 1, 2]);

      expect(
        repository.getCompletedCycle(1)
          ?.finalState
      ).toEqual(completed);

      expect(
        repository.getFirstSequenceForCycle(2)
      ).toBe(3);
    });
  });
});
