
import { DatabaseSync } from "node:sqlite";
import { readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const directory =
  ".wrangler/state/v3/do/krikbuzz-live-MatchObject";

const files = readdirSync(directory).filter(
  name =>
    name.endsWith(".sqlite") &&
    name !== "metadata.sqlite"
);

for (const file of files) {
  const path = join(directory, file);

  const db = new DatabaseSync(path, {
    readOnly: true
  });

  try {
    const stats = db.prepare(`
      SELECT
        COUNT(*) AS deliveries,
        MIN(seq) AS firstSequence,
        MAX(seq) AS lastSequence,
        COUNT(DISTINCT cycle) AS cycles,
        ROUND(AVG(LENGTH(event_json)), 2)
          AS averageEventBytes,
        SUM(LENGTH(event_json))
          AS totalEventBytes
      FROM ball_events
    `).get();

    const size = statSync(path).size;

    const bytesPerDelivery =
      stats.deliveries > 0
        ? size / stats.deliveries
        : 0;

    const dailyDeliveries = 86400 / 2.8;

    console.log("\nDATABASE STATISTICS");

    console.table({
      ...stats,
      databaseBytes: size,
      bytesPerDelivery:
        Math.round(bytesPerDelivery),
      projectedDailyMB:
        (bytesPerDelivery *
          dailyDeliveries / 1e6).toFixed(2),
      projected38DayMB:
        (bytesPerDelivery *
          dailyDeliveries * 38 / 1e6).toFixed(2)
    });

    console.log("\nDATABASE INDEXES");

    console.table(
      db.prepare(`
        SELECT name, tbl_name
        FROM sqlite_master
        WHERE type = 'index'
        AND tbl_name = 'ball_events'
      `).all()
    );

  } finally {
    db.close();
  }
}
