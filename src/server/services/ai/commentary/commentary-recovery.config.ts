
import {
  COMMENTARY_BATCH_SIZE,
} from "../../../db/commentary.config";

export const COMMENTARY_RECOVERY_CONFIG =
  Object.freeze({
    // Keep at most the latest 16 deliveries
    // eligible for initial AI catch-up.
    initialCatchupDeliveries: 16,

    // Prevent an extended outage from
    // creating an unlimited AI backlog.
    maxBacklogDeliveries: 64,

    // Maximum batches processed during
    // one scheduled execution.
    maxBatchesPerRun: 1,
  });

export function alignCommentaryCutoff(
  sequence: number
): number {
  if (
    !Number.isSafeInteger(sequence) ||
    sequence < 0
  ) {
    throw new Error(
      "Invalid commentary cutoff sequence"
    );
  }

  return (
    Math.floor(
      sequence / COMMENTARY_BATCH_SIZE
    ) * COMMENTARY_BATCH_SIZE
  );
}

export function calculateInitialCutoff(
  latestSequence: number
): number {
  if (
    !Number.isSafeInteger(latestSequence) ||
    latestSequence < 0
  ) {
    throw new Error(
      "Invalid latest sequence"
    );
  }

  return alignCommentaryCutoff(
    Math.max(
      0,
      latestSequence -
        COMMENTARY_RECOVERY_CONFIG
          .initialCatchupDeliveries
    )
  );
}

export function calculateRecoveryCutoff(
  latestSequence: number,
  processedSequence: number
): number {
  if (
    !Number.isSafeInteger(latestSequence) ||
    !Number.isSafeInteger(processedSequence) ||
    processedSequence < 0 ||
    latestSequence < processedSequence
  ) {
    throw new Error(
      "Invalid commentary recovery range"
    );
  }

  const backlog =
    latestSequence - processedSequence;

  if (
    backlog <=
    COMMENTARY_RECOVERY_CONFIG
      .maxBacklogDeliveries
  ) {
    return processedSequence;
  }

  return Math.max(
    processedSequence,
    calculateInitialCutoff(latestSequence)
  );
}
