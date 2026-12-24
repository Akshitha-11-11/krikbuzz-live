export interface ReplayBudgetRecord
  extends Record<string, SqlStorageValue> {
  id: string;
  day_start: number;
  reserved_rows: number;
}

export interface ReplayBudgetResult {
  allowed: boolean;
  requestedRows: number;
  usedRows: number;
  remainingRows: number;
  retryAfter: number;
  resetAt: number;
}