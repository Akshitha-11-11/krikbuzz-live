
export const REST_REPLAY_BATCH_SIZE = 1000;

export const WEBSOCKET_CATCHUP_LIMIT = 500;

export type ReplayStrategy =
  | "websocket"
  | "rest";

export function getReplayGap(
  since: number,
  latestSequence: number
): number {
  if (
    !Number.isSafeInteger(since) ||
    !Number.isSafeInteger(latestSequence) ||
    since < 0 ||
    latestSequence < 0 ||
    since > latestSequence
  ) {
    throw new Error(
      "Invalid replay sequence range"
    );
  }

  return latestSequence - since;
}

export function getReplayStrategy(
  since: number,
  latestSequence: number
): ReplayStrategy {
  const gap = getReplayGap(
    since,
    latestSequence
  );

  return gap <= WEBSOCKET_CATCHUP_LIMIT
    ? "websocket"
    : "rest";
}
