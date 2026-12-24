export const COMMENTARY_BATCH_SIZE = 8;

export const MAX_COMMENTARY_LENGTH = 280;

export const MAX_COMMENTARY_WAIT_MS = 25000;

export function getCommentaryBatchStart(
  sequence: number
): number {
  if (
    !Number.isSafeInteger(sequence) ||
    sequence < 1
  ) {
    throw new Error("Invalid commentary sequence");
  }

  return (
    Math.floor(
      (sequence - 1) / COMMENTARY_BATCH_SIZE
    ) *
      COMMENTARY_BATCH_SIZE +
    1
  );
}