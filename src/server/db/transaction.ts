
/**
 * Executes synchronous database operations
 * within an atomic transaction.
 *
 * If the callback throws, all database
 * changes must be rolled back.
 */
export type TransactionRunner = <T>(
  callback: () => T
) => T;
