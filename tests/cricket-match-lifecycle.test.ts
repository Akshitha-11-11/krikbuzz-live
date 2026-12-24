
import { describe, expect, it } from "vitest";

import type {
  MatchState,
  DeliveryOutcome,
} from "../src/server/types/cricket";

import {
  createDemoMatch,
  getCurrentInnings,
} from "../src/server/services/cricket/match";

import {
  processDelivery,
} from "../src/server/services/cricket/delivery-processor";

import {
  createNormalDelivery,
} from "../src/server/services/simulation/deliveries";

import {
  createWideDelivery,
} from "../src/server/services/simulation/extras";

import {
  createWicketDelivery,
} from "../src/server/services/simulation/wickets";

import {
  assertInningsConsistency,
} from "../src/server/services/cricket/consistency";

import {
  T20_CONFIG,
} from "../src/server/services/cricket/constants";

// Shortened match for faster testing.

function freshMatch() {
  return createDemoMatch({
    now: 1000,
    config: {
      ...T20_CONFIG,
      oversPerInnings: 1,
    },
  });
}

function deliver(
  match: MatchState,
  outcome: DeliveryOutcome
) {
  return processDelivery(
    match,
    outcome,
    match.updatedAt + 2800
  );
}

// Complete the first innings using
// six identical legal deliveries.

function finishFirstInnings(runs = 1) {
  let match = freshMatch();

  for (let i = 0; i < 5; i++) {
    match = deliver(
      match,
      createNormalDelivery(runs)
    ).nextState;
  }

  return deliver(
    match,
    createNormalDelivery(runs)
  );
}

describe("Automatic innings transition", () => {
  it("starts the second innings automatically", () => {
    const { nextState } =
      finishFirstInnings();

    expect(nextState.currentInnings).toBe(2);
    expect(nextState.innings).toHaveLength(2);

    expect(nextState.innings[0].completed)
      .toBe(true);

    expect(nextState.innings[1].completed)
      .toBe(false);

    expect(nextState.status).toBe("live");
  });

  it("calculates the chase target", () => {
    const { nextState } =
      finishFirstInnings(4);

    expect(nextState.innings[0].runs)
      .toBe(24);

    expect(nextState.innings[1].target)
      .toBe(25);
  });

  it("preserves the final first-innings event", () => {
    const { event, nextState } =
      finishFirstInnings(2);

    expect(event.innings).toBe(1);
    expect(event.score.runs).toBe(12);
    expect(event.score.overs).toBe("1.0");

    expect(event.inningsCompleted).toBe(true);
    expect(event.matchCompleted).toBe(false);

    expect(nextState.innings[1].runs)
      .toBe(0);
  });

  it("does not consume an extra sequence", () => {
    const { event, nextState } =
      finishFirstInnings();

    expect(event.seq).toBe(6);
    expect(nextState.sequence).toBe(6);

    const next = deliver(
      nextState,
      createNormalDelivery(0)
    );

    expect(next.event.seq).toBe(7);
    expect(next.event.innings).toBe(2);
    expect(next.event.over).toBe(1);
    expect(next.event.ball).toBe(1);
  });

  it("preserves consistent scorecards", () => {
    const { nextState } =
      finishFirstInnings(4);

    for (const innings of nextState.innings) {
      expect(() =>
        assertInningsConsistency(
          innings,
          nextState.config
        )
      ).not.toThrow();
    }
  });

  it("transitions automatically after ten wickets", () => {
    let match = createDemoMatch({
      now: 1000,
    });

    for (let i = 0; i < 10; i++) {
      const innings =
        getCurrentInnings(match);

      match = deliver(
        match,
        createWicketDelivery(
          innings.strikerId,
          "bowled"
        )
      ).nextState;
    }

    expect(match.currentInnings).toBe(2);
    expect(match.innings[0].wickets).toBe(10);
    expect(match.innings[1].target).toBe(1);
    expect(match.sequence).toBe(10);
  });
});

describe("Automatic match finalization", () => {
  it("finalizes a successful chase", () => {
    const first = finishFirstInnings(0);

    const { event, nextState } = deliver(
      first.nextState,
      createNormalDelivery(1)
    );

    expect(nextState.status).toBe("completed");

    expect(nextState.result).toEqual({
      type: "win",
      winnerTeamId: "mbt",
      marginType: "wickets",
      margin: 10,
    });

    expect(event.inningsCompleted).toBe(true);
    expect(event.matchCompleted).toBe(true);

    expect(nextState.completedAt).toBe(
      event.timestamp
    );
  });

  it("finalizes a win by runs", () => {
    let match =
      finishFirstInnings(4).nextState;

    for (let i = 0; i < 6; i++) {
      match = deliver(
        match,
        createNormalDelivery(2)
      ).nextState;
    }

    expect(match.status).toBe("completed");

    expect(match.result).toEqual({
      type: "win",
      winnerTeamId: "hyh",
      marginType: "runs",
      margin: 12,
    });

    expect(match.sequence).toBe(12);
  });

  it("finalizes a tied match", () => {
    let match =
      finishFirstInnings(2).nextState;

    for (let i = 0; i < 6; i++) {
      match = deliver(
        match,
        createNormalDelivery(2)
      ).nextState;
    }

    expect(match.status).toBe("completed");

    expect(match.result).toEqual({
      type: "tie",
    });
  });

  it("finalizes a chase on an illegal delivery", () => {
    const first = finishFirstInnings(0);

    const { event, nextState } = deliver(
      first.nextState,
      createWideDelivery()
    );

    expect(event.isLegal).toBe(false);
    expect(event.score.legalBalls).toBe(0);
    expect(event.matchCompleted).toBe(true);

    expect(nextState.status).toBe("completed");
    expect(nextState.sequence).toBe(7);
  });

  it("rejects additional deliveries after completion", () => {
    const first = finishFirstInnings(0);

    const completed = deliver(
      first.nextState,
      createNormalDelivery(1)
    ).nextState;

    expect(() =>
      deliver(
        completed,
        createNormalDelivery(4)
      )
    ).toThrow("Match is not live");
  });

  it("preserves both completed innings", () => {
    const first = finishFirstInnings(0);

    const { nextState } = deliver(
      first.nextState,
      createNormalDelivery(1)
    );

    expect(nextState.innings).toHaveLength(2);

    expect(
      nextState.innings.every(
        innings => innings.completed
      )
    ).toBe(true);

    for (const innings of nextState.innings) {
      assertInningsConsistency(
        innings,
        nextState.config
      );
    }
  });
});
