import {
  MAX_REPLAY_PAGE_SIZE,
} from "./replay-budget.config";

export interface ReplayRange {
  since: number;
  endSequence: number;
  deliveryCount: number;
  hasMore: boolean;
}

export function calculateReplayRange(
  since: number,
  latestSequence: number,
  limit?: number
): ReplayRange {
  if (
    !Number.isSafeInteger(since) ||
    since < 0 ||
    !Number.isSafeInteger(latestSequence) ||
    latestSequence < 0
  ) {
    throw new Error("Invalid replay sequence");
  }

  if (
    limit !== undefined &&
    (
      !Number.isSafeInteger(limit) ||
      limit < 1 ||
      limit > MAX_REPLAY_PAGE_SIZE
    )
  ) {
    throw new Error("Invalid replay limit");
  }

  const available = Math.max(
    0,
    latestSequence - since
  );

  const deliveryCount =
    limit === undefined
      ? available
      : Math.min(available, limit);

  const endSequence =
    deliveryCount === 0
      ? since
      : since + deliveryCount;

  return {
    since,
    endSequence,
    deliveryCount,
    hasMore: deliveryCount < available,
  };
}