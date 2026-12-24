
import { describe, it, expect } from "vitest";

import { createDemoMatch } from
  "../src/server/services/cricket/match";

import { processDelivery } from
  "../src/server/services/cricket/delivery-processor";

import { generateDelivery } from
  "../src/server/services/simulation/engine";

import { createSeededRandom } from
  "../src/server/services/simulation/random";

import { recoverMatchState } from
  "../src/server/services/cricket/state-recovery";

import type {
  BallEvent,
  MatchState,
} from "../src/server/types/cricket";

function createHistory(count: number) {
  const checkpoint = createDemoMatch({
    now: 1000,
  });

  let state: MatchState = structuredClone(checkpoint);

  const events: BallEvent[] = [];

  const random = createSeededRandom(42);

  for (let i = 0; i < count; i++) {
    if (state.status === "completed") break;

    const outcome = generateDelivery(state, random);

    const { event, nextState } = processDelivery(
      state,
      outcome,
      state.updatedAt + 2800
    );

    events.push(event);
    state = nextState;
  }

  return { checkpoint, events, state };
}

describe("Deterministic match state recovery", () => {
  it("recovers an empty checkpoint", () => {
    const { checkpoint } = createHistory(0);

    expect(
      recoverMatchState(checkpoint, [])
    ).toEqual(checkpoint);
  });

  it.each([1, 5, 12, 23, 24, 50, 100])(
    "reconstructs exact state after %i deliveries",
    (count) => {
      const { checkpoint, events, state } =
        createHistory(count);

      expect(
        recoverMatchState(checkpoint, events)
      ).toEqual(state);
    }
  );

  it("does not mutate the checkpoint", () => {
    const { checkpoint, events } =
      createHistory(10);

    const original = structuredClone(checkpoint);

    recoverMatchState(checkpoint, events);

    expect(checkpoint).toEqual(original);
  });

  it("rejects missing deliveries", () => {
    const { checkpoint, events } =
      createHistory(5);

    expect(() =>
      recoverMatchState(
        checkpoint,
        events.slice(1)
      )
    ).toThrow("Recovery sequence gap");
  });

  it("rejects duplicate deliveries", () => {
    const { checkpoint, events } =
      createHistory(5);

    expect(() =>
      recoverMatchState(checkpoint, [
        events[0],
        events[0],
      ])
    ).toThrow("Recovery sequence gap");
  });

  it("rejects an incorrect match ID", () => {
    const { checkpoint, events } =
      createHistory(1);

    events[0].matchId = "unknown";

    expect(() =>
      recoverMatchState(checkpoint, events)
    ).toThrow("Recovery match ID mismatch");
  });

  it("rejects an incorrect cycle", () => {
    const { checkpoint, events } =
      createHistory(1);

    events[0].cycle += 1;

    expect(() =>
      recoverMatchState(checkpoint, events)
    ).toThrow("Recovery cycle mismatch");
  });

  it("rejects corrupted score information", () => {
    const { checkpoint, events } =
      createHistory(1);

    events[0].score.runs += 100;

    expect(() =>
      recoverMatchState(checkpoint, events)
    ).toThrow("Recovery event mismatch");
  });

  it("recovers a complete match lifecycle", () => {
    const { checkpoint, events, state } =
      createHistory(1000);

    expect(state.status).toBe("completed");

    expect(
      recoverMatchState(checkpoint, events)
    ).toEqual(state);
  });
});
