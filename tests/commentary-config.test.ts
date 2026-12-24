
import { describe, it, expect } from "vitest";

import {
  COMMENTARY_BATCH_SIZE,
  MAX_COMMENTARY_LENGTH,
  MAX_COMMENTARY_WAIT_MS,
  getCommentaryBatchStart,
} from "../src/server/db/commentary.config";

describe("Commentary batch configuration", () => {
  it("uses eight deliveries per batch", () => {
    expect(COMMENTARY_BATCH_SIZE).toBe(8);
  });

  it("limits commentary length", () => {
    expect(MAX_COMMENTARY_LENGTH).toBe(280);
  });

  it("defines a maximum batching wait", () => {
    expect(MAX_COMMENTARY_WAIT_MS).toBe(25000);
  });

  it.each([
    [1, 1],
    [2, 1],
    [8, 1],
    [9, 9],
    [16, 9],
    [17, 17],
    [24, 17],
    [25, 25],
    [1467, 1465],
    [1472, 1465],
    [1473, 1473],
  ])(
    "maps sequence %i to batch %i",
    (sequence, expected) => {
      expect(
        getCommentaryBatchStart(sequence)
      ).toBe(expected);
    }
  );

  it.each([0, -1, 1.5, NaN, Infinity])(
    "rejects invalid sequence %s",
    (sequence) => {
      expect(() =>
        getCommentaryBatchStart(sequence)
      ).toThrow("Invalid commentary sequence");
    }
  );
});
