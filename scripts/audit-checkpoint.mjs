
import { DatabaseSync } from "node:sqlite";
import { readdirSync } from "node:fs";
import { join } from "node:path";

const directory =
  ".wrangler/state/v3/do/krikbuzz-live-MatchObject";

const files = readdirSync(directory).filter(
  (file) =>
    file.endsWith(".sqlite") &&
    !file.includes("metadata")
);

if (files.length !== 1) {
  throw new Error(
    "Expected exactly one match database"
  );
}

const db = new DatabaseSync(
  join(directory, files[0]),
  { readOnly: true }
);

try {
  const checkpoint = db.prepare(`
    SELECT cycle, sequence, status
    FROM match_state
    WHERE id = 'demo'
  `).get();

  const latest = db.prepare(`
    SELECT MAX(seq) AS sequence
    FROM ball_events
  `).get();

  if (!checkpoint) {
    throw new Error("Checkpoint not found");
  }

  const pending =
    Number(latest.sequence) -
    Number(checkpoint.sequence);

  console.table({
    cycle: checkpoint.cycle,
    checkpointSequence: checkpoint.sequence,
    latestDeliverySequence: latest.sequence,
    deliveriesToRecover: pending,
    checkpointStatus: checkpoint.status,
    recoveryLimit: 23,
  });

  if (pending < 0 || pending > 23) {
    throw new Error("Invalid checkpoint gap");
  }

  console.log("PASS: Checkpoint gap is valid");
} finally {
  db.close();
}
