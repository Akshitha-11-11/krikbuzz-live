
import { describe, it, expect } from "vitest";

import {
  CHECKPOINT_INTERVAL,
  shouldCheckpoint,
} from "../src/server/db/checkpoint.config";

describe("Match checkpoint configuration", () => {
  it("uses a 24-delivery interval", () => {
    expect(CHECKPOINT_INTERVAL).toBe(24);
  });

  it("checkpoints sequence 24", () => {
    expect(
      shouldCheckpoint(24, false, false)
    ).toBe(true);
  });

  it("checkpoints sequence 48", () => {
    expect(
      shouldCheckpoint(48, false, false)
    ).toBe(true);
  });

  it("skips ordinary deliveries", () => {
    expect(
      shouldCheckpoint(23, false, false)
    ).toBe(false);
  });

  it("checkpoints innings completion", () => {
    expect(
      shouldCheckpoint(121, true, false)
    ).toBe(true);
  });

  it("checkpoints match completion", () => {
    expect(
      shouldCheckpoint(245, true, true)
    ).toBe(true);
  });

  it.each([0, -1, 1.5, NaN, Infinity])(
    "rejects invalid sequence %s",
    (sequence) => {
      expect(() =>
        shouldCheckpoint(sequence, false, false)
      ).toThrow("Invalid checkpoint sequence");
    }
  );
});
