
export interface CommentaryRecoveryRecord
  extends Record<string, SqlStorageValue> {
  id: string;

  initial_cutoff_seq: number;

  fallback_through_seq: number;

  created_at: number;

  updated_at: number;
}

export interface CommentaryRecoveryState {
  initialCutoffSequence: number;

  fallbackThroughSequence: number;

  createdAt: number;

  updatedAt: number;
}
