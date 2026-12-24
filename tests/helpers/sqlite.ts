
import { DatabaseSync } from "node:sqlite";

import type {
  TransactionRunner,
} from "../../src/server/db/transaction";

export function createSQLiteAdapter(
  db: DatabaseSync
): SqlStorage {
  return {
    exec(
      query: string,
      ...params: any[]
    ) {
      const statement = db.prepare(query);

      if (statement.columns().length > 0) {
        const rows = statement.all(...params);

        return {
          toArray: () => rows,
          rowsRead: rows.length,
          rowsWritten: 0,
        };
      }

      const result = statement.run(...params);

      return {
        toArray: () => [],
        rowsRead: 0,
        rowsWritten: Number(result.changes),
      };
    },
  } as unknown as SqlStorage;
}

export function createTransactionRunner(
  db: DatabaseSync
): TransactionRunner {
  return <T>(callback: () => T): T => {
    db.exec("BEGIN TRANSACTION");

    try {
      const result = callback();

      db.exec("COMMIT");

      return result;
    } catch (error) {
      db.exec("ROLLBACK");

      throw error;
    }
  };
}
