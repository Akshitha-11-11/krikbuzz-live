export type GeneratedCommentaryStatus =
  | "ready"
  | "fallback";

export interface CommentaryEntry {
  seq: number;
  text: string;
  status: GeneratedCommentaryStatus;
}

export interface CommentaryBatch {
  firstSeq: number;
  lastSeq: number;
  entries: CommentaryEntry[];
  createdAt: number;
}

export interface CommentaryBatchRecord
  extends Record<string, SqlStorageValue> {
  first_seq: number;
  last_seq: number;
  entries_json: string;
  created_at: number;
}