
import {
  describe,
  it,
  expect,
  beforeEach,
  afterEach,
} from "vitest";

import { DatabaseSync } from "node:sqlite";

import {
  CommentaryRepository,
} from "../src/server/db/commentary.repository";

import {
  MatchRepository,
} from "../src/server/db/match.repository";

import {
  MATCH_SCHEMA,
} from "../src/server/db/match.schema";

import {
  createDemoMatch,
} from "../src/server/services/cricket/match";

import {
  generateDelivery,
} from "../src/server/services/simulation/engine";

import {
  processDelivery,
} from "../src/server/services/cricket/delivery-processor";

import {
  createSeededRandom,
} from "../src/server/services/simulation/random";

import {
  createSQLiteAdapter,
  createTransactionRunner,
} from "./helpers/sqlite";

import type {
  CommentaryBatch,
} from "../src/server/types/commentary";

describe("Pending commentary deliveries", () => {
  let db: DatabaseSync;
  let repository: CommentaryRepository;
  let matchRepository: MatchRepository;

  beforeEach(() => {
    db = new DatabaseSync(":memory:");

    db.exec(MATCH_SCHEMA);

    const sql = createSQLiteAdapter(db);
    const transaction = createTransactionRunner(db);

    repository = new CommentaryRepository(
      sql,
      transaction
    );

    matchRepository = new MatchRepository(
      sql,
      transaction,
      24
    );

    matchRepository.initializeMatch(
      createDemoMatch({ now: 1000 })
    );
  });

  afterEach(() => {
    db.close();
  });

  function generateBalls(count: number): void {
    const random = createSeededRandom(42);

    for (let i = 0; i < count; i++) {
      let match = matchRepository.getMatch();

      if (!match) {
        throw new Error("Match not found");
      }

      if (match.status === "completed") {
        match =
          matchRepository.restartCompletedMatch(
            match.id,
            match.updatedAt + 2800
          );
      }

      const outcome = generateDelivery(
        match,
        random
      );

      const { event, nextState } =
        processDelivery(
          match,
          outcome,
          match.updatedAt + 2800
        );

      matchRepository.persistDelivery(
        event,
        nextState
      );
    }
  }

  function createBatch(
    firstSeq = 1,
    count = 8
  ): CommentaryBatch {
    return {
      firstSeq,
      lastSeq: firstSeq + count - 1,
      createdAt: 100000,

      entries: Array.from(
        { length: count },
        (_, index) => ({
          seq: firstSeq + index,
          text: `Delivery ${firstSeq + index}.`,
          status: "fallback",
        })
      ),
    };
  }

  function pendingSequences(): number[] {
    return repository
      .getPendingDeliveries()
      .map((delivery) => delivery.seq);
  }

  it("returns no pending deliveries for an empty match", () => {
    expect(pendingSequences()).toEqual([]);
  });

  it("retrieves an incomplete first batch", () => {
    generateBalls(3);

    expect(pendingSequences()).toEqual([
      1, 2, 3,
    ]);
  });

  it("retrieves a complete first batch", () => {
    generateBalls(8);

    expect(pendingSequences()).toEqual([
      1, 2, 3, 4, 5, 6, 7, 8,
    ]);
  });

  it("never retrieves more than eight deliveries", () => {
    generateBalls(24);

    expect(pendingSequences()).toEqual([
      1, 2, 3, 4, 5, 6, 7, 8,
    ]);
  });

  it("retrieves the next batch after saving commentary", () => {
    generateBalls(24);

    repository.saveBatch(createBatch(1));

    expect(pendingSequences()).toEqual([
      9, 10, 11, 12, 13, 14, 15, 16,
    ]);
  });

  it("resumes after a partially completed batch", () => {
    generateBalls(24);

    repository.saveBatch(createBatch(1, 3));

    expect(pendingSequences()).toEqual([
      4, 5, 6, 7, 8,
    ]);
  });

  it("does not cross a partial batch boundary", () => {
    generateBalls(24);

    repository.saveBatch(createBatch(1));
    repository.saveBatch(createBatch(9, 3));

    expect(pendingSequences()).toEqual([
      12, 13, 14, 15, 16,
    ]);
  });

  it("returns no pending deliveries when caught up", () => {
    generateBalls(8);

    repository.saveBatch(createBatch(1));

    expect(pendingSequences()).toEqual([]);
  });

  it("detects newly generated deliveries", () => {
    generateBalls(8);

    repository.saveBatch(createBatch(1));

    generateBalls(3);

    expect(pendingSequences()).toEqual([
      9, 10, 11,
    ]);
  });

  it("returns complete stored delivery objects", () => {
    generateBalls(8);

    const pending =
      repository.getPendingDeliveries();

    expect(pending[0]).toEqual(
      matchRepository.getBall(1)
    );

    expect(pending[0].type).toBe("ball");
    expect(pending[0].matchId).toBe("demo");
    expect(pending[0].outcome).toBeDefined();
    expect(pending[0].score).toBeDefined();
  });

  it("recovers pending deliveries in a new repository", () => {
    generateBalls(24);

    repository.saveBatch(createBatch(1));
    repository.saveBatch(createBatch(9, 3));

    const recovered = new CommentaryRepository(
      createSQLiteAdapter(db),
      createTransactionRunner(db)
    );

    expect(
      recovered
        .getPendingDeliveries()
        .map((delivery) => delivery.seq)
    ).toEqual([
      12, 13, 14, 15, 16,
    ]);
  });

  it("detects missing delivery sequences", () => {
    generateBalls(8);

    db.exec(`
      DELETE FROM ball_events WHERE seq = 4
    `);

    expect(() =>
      repository.getPendingDeliveries()
    ).toThrow(
      "Pending commentary delivery sequence gap"
    );
  });

  it("does not modify the database during retrieval", () => {
    generateBalls(8);

    const before = db.prepare(`
      SELECT total_changes() AS count
    `).get();

    repository.getPendingDeliveries();

    const after = db.prepare(`
      SELECT total_changes() AS count
    `).get();

    expect(after?.count).toBe(before?.count);
  });

  it("retrieves batches in order until caught up", () => {
    generateBalls(24);

    for (const firstSeq of [1, 9, 17]) {
      const pending =
        repository.getPendingDeliveries();

      expect(pending).toHaveLength(8);
      expect(pending[0].seq).toBe(firstSeq);

      repository.saveBatch(
        createBatch(firstSeq)
      );
    }

    expect(pendingSequences()).toEqual([]);

    expect(
      repository.getLatestCommentarySequence()
    ).toBe(24);
  });

it("returns an empty commentary range before generation", () => {
  generateBalls(8);

  expect(
    repository.getCommentaryRange(1, 8).size
  ).toBe(0);
});

it("retrieves commentary from a complete batch", () => {
  generateBalls(8);

  repository.saveBatch(createBatch(1));

  const result =
    repository.getCommentaryRange(1, 8);

  expect(result.size).toBe(8);
  expect(result.get(1)?.seq).toBe(1);
  expect(result.get(8)?.seq).toBe(8);
});

it("retrieves a subset of a commentary batch", () => {
  generateBalls(8);

  repository.saveBatch(createBatch(1));

  const result =
    repository.getCommentaryRange(3, 6);

  expect([...result.keys()]).toEqual([
    3, 4, 5, 6,
  ]);
});

it("retrieves commentary across batch boundaries", () => {
  generateBalls(24);

  repository.saveBatch(createBatch(1));
  repository.saveBatch(createBatch(9));
  repository.saveBatch(createBatch(17));

  const result =
    repository.getCommentaryRange(6, 19);

  expect([...result.keys()]).toEqual(
    Array.from(
      { length: 14 },
      (_, index) => index + 6
    )
  );
});

it("retrieves available commentary from a partial batch", () => {
  generateBalls(8);

  repository.saveBatch(createBatch(1, 3));

  const result =
    repository.getCommentaryRange(1, 8);

  expect([...result.keys()]).toEqual([
    1, 2, 3,
  ]);
});

it("rejects an invalid commentary range", () => {
  expect(() =>
    repository.getCommentaryRange(8, 1)
  ).toThrow("Invalid commentary sequence range");
});

it("rejects a nonpositive commentary sequence", () => {
  expect(() =>
    repository.getCommentaryRange(0, 8)
  ).toThrow("Invalid commentary sequence range");
});

it("rejects a commentary range exceeding 1000 sequences", () => {
  expect(() =>
    repository.getCommentaryRange(1, 1001)
  ).toThrow(
    "Commentary range exceeds maximum size"
  );
});

it("accepts a commentary range of exactly 1000 sequences", () => {
  expect(
    repository.getCommentaryRange(1, 1000).size
  ).toBe(0);
});

it("returns an empty array when enriching no deliveries", () => {
  expect(
    repository.enrichDeliveries([])
  ).toEqual([]);
});

it("enriches deliveries with stored commentary", () => {
  generateBalls(8);

  const batch = createBatch(1);

  batch.entries[0].status = "ready";

  repository.saveBatch(batch);

  const deliveries =
    matchRepository.getBallsSince(0);

  const enriched =
    repository.enrichDeliveries(deliveries);

  expect(enriched).toHaveLength(8);

  expect(enriched[0].commentary).toBe(
    batch.entries[0].text
  );

  expect(
    enriched[0].commentaryStatus
  ).toBe("ready");

  expect(
    enriched[1].commentaryStatus
  ).toBe("fallback");
});

it("preserves pending status when commentary is unavailable", () => {
  generateBalls(8);

  repository.saveBatch(createBatch(1, 3));

  const enriched =
    repository.enrichDeliveries(
      matchRepository.getBallsSince(0)
    );

  expect(
    enriched[2].commentaryStatus
  ).toBe("fallback");

  expect(enriched[3].commentary).toBeNull();

  expect(
    enriched[3].commentaryStatus
  ).toBe("pending");
});

it("does not mutate the original deliveries", () => {
  generateBalls(8);

  repository.saveBatch(createBatch(1));

  const original =
    matchRepository.getBallsSince(0);

  const snapshot = structuredClone(original);

  repository.enrichDeliveries(original);

  expect(original).toEqual(snapshot);
});

it("preserves all cricket delivery data", () => {
  generateBalls(8);

  repository.saveBatch(createBatch(1));

  const original =
    matchRepository.getBallsSince(0);

  const enriched =
    repository.enrichDeliveries(original);

  for (let i = 0; i < original.length; i++) {
    expect(enriched[i]).toEqual({
      ...original[i],
      commentary: `Delivery ${i + 1}.`,
      commentaryStatus: "fallback",
    });
  }
});

it("rejects deliveries in reverse sequence order", () => {
  generateBalls(8);

  const deliveries =
    matchRepository.getBallsSince(0).reverse();

  expect(() =>
    repository.enrichDeliveries(deliveries)
  ).toThrow(
    "Deliveries must be in sequence order"
  );
});

it("rejects duplicate delivery sequences", () => {
  generateBalls(8);

  const deliveries =
    matchRepository.getBallsSince(0);

  expect(() =>
    repository.enrichDeliveries([
      deliveries[0],
      deliveries[0],
    ])
  ).toThrow(
    "Deliveries must be in sequence order"
  );
});
});
