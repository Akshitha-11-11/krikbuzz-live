
import { describe, it, expect } from "vitest";

import {
  getPredictionBucket,
  calculatePredictionPoints,
} from "../src/server/services/predictions/prediction-scoring";

describe("Prediction buckets", () => {
  it.each([
    [0, "0-5"],
    [5, "0-5"],
    [6, "6-10"],
    [10, "6-10"],
    [11, "11+"],
    [36, "11+"],
  ])("classifies %i runs as %s", (runs, bucket) => {
    expect(getPredictionBucket(runs)).toBe(bucket);
  });

  it("rejects negative runs", () => {
    expect(() => getPredictionBucket(-1)).toThrow();
  });
});

describe("Prediction points", () => {
  it.each([
    ["0-5", 4, 10],
    ["0-5", 8, 3],
    ["0-5", 15, 0],
    ["6-10", 4, 3],
    ["6-10", 8, 10],
    ["6-10", 15, 3],
    ["11+", 4, 0],
    ["11+", 8, 3],
    ["11+", 15, 10],
  ] as const)(
    "%s prediction for %i runs earns %i points",
    (bucket, runs, points) => {
      expect(
        calculatePredictionPoints(bucket, runs)
      ).toBe(points);
    }
  );
});
