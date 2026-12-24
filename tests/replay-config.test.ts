
import { describe, it, expect } from "vitest";

import {
  REST_REPLAY_BATCH_SIZE,
  WEBSOCKET_CATCHUP_LIMIT,
  getReplayGap,
  getReplayStrategy,
} from "../src/server/services/cricket/replay.config";

describe("Replay configuration", () => {
  it("uses bounded REST batches", () => {
    expect(REST_REPLAY_BATCH_SIZE).toBe(1000);
  });

  it("uses a 500-delivery catch-up threshold", () => {
    expect(WEBSOCKET_CATCHUP_LIMIT).toBe(500);
  });

  it("calculates zero missing deliveries", () => {
    expect(getReplayGap(100, 100)).toBe(0);
  });

  it("calculates missing deliveries correctly", () => {
    expect(getReplayGap(100, 150)).toBe(50);
  });

  it("supports replay from sequence zero", () => {
    expect(getReplayGap(0, 1500)).toBe(1500);
  });

  it.each([
    [0, 0],
    [0, 1],
    [100, 200],
    [100, 599],
    [100, 600],
  ])(
    "selects WebSocket replay for %i to %i",
    (since, latest) => {
      expect(
        getReplayStrategy(since, latest)
      ).toBe("websocket");
    }
  );

  it.each([
    [0, 501],
    [100, 601],
    [0, 30857],
    [0, 1172571],
  ])(
    "selects REST catch-up for %i to %i",
    (since, latest) => {
      expect(
        getReplayStrategy(since, latest)
      ).toBe("rest");
    }
  );

  it.each([
    [-1, 100],
    [0, -1],
    [101, 100],
    [1.5, 100],
    [0, 100.5],
    [NaN, 100],
    [0, Infinity],
    [0, Number.MAX_SAFE_INTEGER + 1],
  ])(
    "rejects invalid sequences %i and %i",
    (since, latest) => {
      expect(() =>
        getReplayGap(since, latest)
      ).toThrow("Invalid replay sequence range");
    }
  );
});
