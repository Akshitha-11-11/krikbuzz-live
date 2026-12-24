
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
  MATCH_SCHEMA,
} from "../src/server/db/match.schema";

import {
  createSQLiteAdapter,
  createTransactionRunner,
} from "./helpers/sqlite";

import type {
  CommentaryBatch,
} from "../src/server/types/commentary";

function createBatch(
  firstSeq = 1,
  count = 8
): CommentaryBatch {
  return {
    firstSeq,
    lastSeq: firstSeq + count - 1,
    createdAt: 1000,

    entries: Array.from(
      { length: count },
      (_, index) => ({
        seq: firstSeq + index,
        text: `Delivery ${firstSeq + index} commentary.`,
        status: "ready",
      })
    ),
  };
}

describe("CommentaryRepository", () => {
  let db: DatabaseSync;
  let repository: CommentaryRepository;

  beforeEach(() => {
    db = new DatabaseSync(":memory:");

    db.exec(MATCH_SCHEMA);

    repository = new CommentaryRepository(
      createSQLiteAdapter(db),
      createTransactionRunner(db)
    );

    const insert = db.prepare(`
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
      VALUES (?, 1, 1, 1, 1, 0, 1, 0, '{}', 1000)
    `);

    for (let seq = 1; seq <= 24; seq++) {
      insert.run(seq);
    }
  });

  afterEach(() => {
    db.close();
  });

  function countBatches(): number {
    const result = db.prepare(`
      SELECT COUNT(*) AS count
      FROM commentary_batches
    `).get();

    return Number(result?.count);
  }

  it("returns null for a missing batch", () => {
    expect(repository.getBatch(1)).toBeNull();
  });

  it("returns null for missing commentary", () => {
    expect(repository.getCommentary(1)).toBeNull();
  });

  it("stores a complete commentary batch", () => {
    expect(
      repository.saveBatch(createBatch())
    ).toBe(true);

    expect(countBatches()).toBe(1);
  });

  it("retrieves the original stored batch", () => {
    const batch = createBatch();

    repository.saveBatch(batch);

    expect(repository.getBatch(1)).toEqual(batch);
  });

  it("retrieves commentary by delivery sequence", () => {
    const batch = createBatch();

    repository.saveBatch(batch);

    expect(
      repository.getCommentary(5)
    ).toEqual(batch.entries[4]);
  });

  it("stores eight entries in one database row", () => {
    repository.saveBatch(createBatch());

    expect(countBatches()).toBe(1);

    for (let seq = 1; seq <= 8; seq++) {
      expect(
        repository.getCommentary(seq)
      ).not.toBeNull();
    }
  });

  it("stores multiple independent batches", () => {
    repository.saveBatch(createBatch(1));
    repository.saveBatch(createBatch(9));
    repository.saveBatch(createBatch(17));

    expect(countBatches()).toBe(3);

    expect(
      repository.getCommentary(16)?.seq
    ).toBe(16);

    expect(
      repository.getCommentary(24)?.seq
    ).toBe(24);
  });

  it("preserves fallback commentary status", () => {
    const batch = createBatch();

    batch.entries[0].status = "fallback";

    repository.saveBatch(batch);

    expect(
      repository.getCommentary(1)?.status
    ).toBe("fallback");
  });

  it("does not rewrite an identical batch", () => {
    const batch = createBatch();

    repository.saveBatch(batch);

    expect(
      repository.saveBatch(batch)
    ).toBe(false);

    expect(countBatches()).toBe(1);
  });

  it("performs no SQL changes for duplicate saves", () => {
    const batch = createBatch();

    repository.saveBatch(batch);

    const before = db.prepare(`
      SELECT total_changes() AS count
    `).get();

    repository.saveBatch(batch);

    const after = db.prepare(`
      SELECT total_changes() AS count
    `).get();

    expect(after?.count).toBe(before?.count);
  });

  it("stores a partial commentary batch", () => {
    repository.saveBatch(createBatch(1, 3));

    expect(countBatches()).toBe(1);

    expect(
      repository.getCommentary(3)
    ).not.toBeNull();

    expect(
      repository.getCommentary(4)
    ).toBeNull();
  });

  it("extends an existing partial batch", () => {
    repository.saveBatch(createBatch(1, 3));

    expect(
      repository.saveBatch(createBatch(1, 8))
    ).toBe(true);

    expect(countBatches()).toBe(1);

    expect(
      repository.getBatch(1)?.entries
    ).toHaveLength(8);
  });

  it("rejects shortening an existing batch", () => {
    repository.saveBatch(createBatch());

    expect(() =>
      repository.saveBatch(createBatch(1, 3))
    ).toThrow("Cannot shorten commentary batch");
  });

  it("rejects overwriting existing commentary", () => {
    repository.saveBatch(createBatch());

    const modified = createBatch();

    modified.entries[0].text = "Changed commentary.";

    expect(() =>
      repository.saveBatch(modified)
    ).toThrow("Cannot overwrite existing commentary");
  });

  it("rejects changing an existing status", () => {
    repository.saveBatch(createBatch());

    const modified = createBatch();

    modified.entries[0].status = "fallback";

    expect(() =>
      repository.saveBatch(modified)
    ).toThrow("Cannot overwrite existing commentary");
  });

  it("rejects references to nonexistent deliveries", () => {
  repository.saveBatch(createBatch(1));
  repository.saveBatch(createBatch(9));
  repository.saveBatch(createBatch(17));

  expect(() =>
    repository.saveBatch(createBatch(25))
  ).toThrow(
    "Commentary references missing deliveries"
  );

  expect(countBatches()).toBe(3);
});

  it("rejects a missing delivery inside a batch", () => {
    db.exec(`
      DELETE FROM ball_events WHERE seq = 4
    `);

    expect(() =>
      repository.saveBatch(createBatch())
    ).toThrow("Commentary references missing deliveries");

    expect(countBatches()).toBe(0);
  });

  it("rejects a misaligned batch lookup", () => {
    expect(() =>
      repository.getBatch(2)
    ).toThrow("Invalid batch start sequence");
  });

  it("preserves existing data after a failed extension", () => {
    const original = createBatch(1, 3);

    repository.saveBatch(original);

    db.exec(`
      DELETE FROM ball_events WHERE seq = 6
    `);

    expect(() =>
      repository.saveBatch(createBatch(1, 8))
    ).toThrow();

    expect(
      repository.getBatch(1)
    ).toEqual(original);
  });

  it("recovers stored commentary in a new repository", () => {
    const batch = createBatch();

    repository.saveBatch(batch);

    const recovered = new CommentaryRepository(
      createSQLiteAdapter(db),
      createTransactionRunner(db)
    );

    expect(recovered.getBatch(1)).toEqual(batch);
  });

  it("preserves the original batch creation timestamp", () => {
    const partial = createBatch(1, 3);

    repository.saveBatch(partial);

    const extended = createBatch(1, 8);

    extended.createdAt = 2000;

    repository.saveBatch(extended);

    expect(
      repository.getBatch(1)?.createdAt
    ).toBe(1000);
  });

it("returns zero when no commentary exists", () => {
  expect(
    repository.getLatestCommentarySequence()
  ).toBe(0);
});

it("starts commentary processing at sequence one", () => {
  expect(
    repository.getNextCommentarySequence()
  ).toBe(1);
});

it("returns the latest completed commentary sequence", () => {
  repository.saveBatch(createBatch(1));

  expect(
    repository.getLatestCommentarySequence()
  ).toBe(8);
});

it("advances to the next commentary batch", () => {
  repository.saveBatch(createBatch(1));
  repository.saveBatch(createBatch(9));

  expect(
    repository.getNextCommentarySequence()
  ).toBe(17);
});

it("resumes from an incomplete batch", () => {
  repository.saveBatch(createBatch(1, 3));

  expect(
    repository.getLatestCommentarySequence()
  ).toBe(3);

  expect(
    repository.getNextCommentarySequence()
  ).toBe(4);
});

it("advances after extending a partial batch", () => {
  repository.saveBatch(createBatch(1, 3));
  repository.saveBatch(createBatch(1, 8));

  expect(
    repository.getNextCommentarySequence()
  ).toBe(9);
});

it("rejects starting commentary after sequence one", () => {
  expect(() =>
    repository.saveBatch(createBatch(9))
  ).toThrow(
    "Commentary batches must be consecutive"
  );

  expect(countBatches()).toBe(0);
});

it("rejects skipping a commentary batch", () => {
  repository.saveBatch(createBatch(1));

  expect(() =>
    repository.saveBatch(createBatch(17))
  ).toThrow(
    "Commentary batches must be consecutive"
  );

  expect(
    repository.getNextCommentarySequence()
  ).toBe(9);
});

it("rejects starting a new batch before completing a partial batch", () => {
  repository.saveBatch(createBatch(1, 3));

  expect(() =>
    repository.saveBatch(createBatch(9))
  ).toThrow(
    "Commentary batches must be consecutive"
  );

  expect(
    repository.getNextCommentarySequence()
  ).toBe(4);
});

it("allows the next batch after completing a partial batch", () => {
  repository.saveBatch(createBatch(1, 3));
  repository.saveBatch(createBatch(1, 8));

  expect(
    repository.saveBatch(createBatch(9))
  ).toBe(true);

  expect(
    repository.getNextCommentarySequence()
  ).toBe(17);
});

it("allows idempotent retries of historical batches", () => {
  repository.saveBatch(createBatch(1));
  repository.saveBatch(createBatch(9));

  expect(
    repository.saveBatch(createBatch(1))
  ).toBe(false);

  expect(
    repository.getNextCommentarySequence()
  ).toBe(17);
});

it("preserves the cursor after a rejected batch", () => {
  repository.saveBatch(createBatch(1));

  expect(() =>
    repository.saveBatch(createBatch(17))
  ).toThrow();

  expect(
    repository.getLatestCommentarySequence()
  ).toBe(8);

  expect(countBatches()).toBe(1);
});
});
