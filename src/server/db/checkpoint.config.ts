export const CHECKPOINT_INTERVAL = 24;

export function shouldCheckpoint(
  sequence: number,
  inningsCompleted: boolean,
  matchCompleted: boolean
): boolean {
  if (
    !Number.isSafeInteger(sequence) ||
    sequence < 1
  ) {
    throw new Error("Invalid checkpoint sequence");
  }

  return (
    sequence % CHECKPOINT_INTERVAL === 0 ||
    inningsCompleted ||
    matchCompleted
  );
}