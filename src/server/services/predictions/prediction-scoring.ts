
import {
  PREDICTION_BUCKETS,
} from "../cricket/constants";

import type {
  PredictionBucket,
} from "../../types/prediction";

export function getPredictionBucket(
  runs: number
): PredictionBucket {
  if (
    !Number.isSafeInteger(runs) ||
    runs < 0
  ) {
    throw new Error("Invalid over runs");
  }

  if (runs <= 5) {
    return "0-5";
  }

  if (runs <= 10) {
    return "6-10";
  }

  return "11+";
}

export function calculatePredictionPoints(
  predicted: PredictionBucket,
  actualRuns: number
): number {
  const actual =
    getPredictionBucket(actualRuns);

  const predictedIndex =
    PREDICTION_BUCKETS.indexOf(predicted);

  const actualIndex =
    PREDICTION_BUCKETS.indexOf(actual);

  if (predictedIndex === -1) {
    throw new Error(
      "Invalid prediction bucket"
    );
  }

  const distance = Math.abs(
    predictedIndex - actualIndex
  );

  if (distance === 0) {
    return 10;
  }

  if (distance === 1) {
    return 3;
  }

  return 0;
}
