// Maximum estimated replay rows per UTC day.
export const DAILY_REPLAY_ROW_BUDGET = 2_000_000;

// Reserve capacity for commentary lookups.
export const REPLAY_READ_MULTIPLIER = 2;

// Maximum deliveries per optional REST page.
export const MAX_REPLAY_PAGE_SIZE = 1000;

export const DEFAULT_REPLAY_PAGE_SIZE = 500;

export const UTC_DAY_MS = 86_400_000;
export const MIN_REPLAY_RESERVATION = 200;

export function getUtcDayStart(
  now: number = Date.now()
): number {
  return Math.floor(now / UTC_DAY_MS) * UTC_DAY_MS;
}

export function getReplayRetryAfter(
  now: number = Date.now()
): number {
  const nextReset =
    getUtcDayStart(now) + UTC_DAY_MS;

  return Math.ceil((nextReset - now) / 1000);
}

export function estimateReplayReads(
  deliveries: number
): number {
  if (
    !Number.isSafeInteger(deliveries) ||
    deliveries < 0 ||
    deliveries >
      Math.floor(
        Number.MAX_SAFE_INTEGER /
        REPLAY_READ_MULTIPLIER
      )
  ) {
    throw new Error("Invalid replay delivery count");
  }

  return deliveries * REPLAY_READ_MULTIPLIER;
}
export function calculateReplayReservation(
  deliveries: number
): number {
  const estimatedReads =
    estimateReplayReads(deliveries);

  if (estimatedReads === 0) {
    return 0;
  }

  return Math.max(
    MIN_REPLAY_RESERVATION,
    estimatedReads
  );
}