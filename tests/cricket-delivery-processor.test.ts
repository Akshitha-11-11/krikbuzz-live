
import {
  describe,
  expect,
  it,
} from "vitest";

import type {
  MatchState,
  DeliveryOutcome,
} from "../src/server/types/cricket";

import {
  processDelivery,
} from "../src/server/services/cricket/delivery-processor";

import {
  createDemoMatch,
  getCurrentInnings,
} from "../src/server/services/cricket/match";

import {
  createInnings,
} from "../src/server/services/cricket/innings";

import {
  createNormalDelivery,
} from "../src/server/services/simulation/deliveries";

import {
  createWideDelivery,
  createNoBallDelivery,
  createByeDelivery,
  createLegByeDelivery,
} from "../src/server/services/simulation/extras";

import {
  createWicketDelivery,
} from "../src/server/services/simulation/wickets";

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

function freshMatch() {
  return createDemoMatch({
    now: 1000,
  });
}

function chase(required = 1) {
  const match = freshMatch();

  match.innings[0].runs = 100;
  match.innings[0].legalBalls = 120;
  match.innings[0].completed = true;

  const second = createInnings(
    2,
    match.teams[1],
    match.teams[0],
    101
  );

  second.runs = 101 - required;

  match.innings.push(second);
  match.currentInnings = 2;

  return match;
}

describe("Delivery processor scoring", () => {
  it.each([0, 1, 2, 3, 4, 6])(
    "processes a normal %s-run delivery",
    (runs) => {
      const match = freshMatch();

      const before = getCurrentInnings(match);

      const { event, nextState } = deliver(
        match,
        createNormalDelivery(runs)
      );

      const innings =
        getCurrentInnings(nextState);

      expect(innings.runs).toBe(runs);
      expect(innings.legalBalls).toBe(1);
      expect(innings.wickets).toBe(0);

      expect(
        innings.battingStats[
          before.strikerId
        ].runs
      ).toBe(runs);

      expect(
        innings.battingStats[
          before.strikerId
        ].balls
      ).toBe(1);

      expect(
        innings.bowlingStats[
          before.bowlerId
        ].runsConceded
      ).toBe(runs);

      expect(event.totalRuns).toBe(runs);
      expect(event.seq).toBe(1);
      expect(event.score.overs).toBe("0.1");
      expect(event.isLegal).toBe(true);
    }
  );

  it("processes a wide correctly", () => {
    const match = freshMatch();

    const before = getCurrentInnings(match);

    const { event, nextState } = deliver(
      match,
      createWideDelivery()
    );

    const innings =
      getCurrentInnings(nextState);

    expect(innings.runs).toBe(1);
    expect(innings.legalBalls).toBe(0);
    expect(innings.extras.wides).toBe(1);

    expect(
      innings.battingStats[
        before.strikerId
      ].balls
    ).toBe(0);

    expect(
      innings.bowlingStats[
        before.bowlerId
      ].runsConceded
    ).toBe(1);

    expect(event.isLegal).toBe(false);
    expect(event.seq).toBe(1);
  });

  it("processes a no-ball boundary", () => {
    const match = freshMatch();

    const { event, nextState } = deliver(
      match,
      createNoBallDelivery(4)
    );

    const innings =
      getCurrentInnings(nextState);

    expect(innings.runs).toBe(5);
    expect(innings.legalBalls).toBe(0);
    expect(innings.extras.noBalls).toBe(1);
    expect(innings.freeHit).toBe(true);

    expect(
      innings.battingStats[
        event.batterId
      ].runs
    ).toBe(4);

    expect(event.isFreeHit).toBe(false);
    expect(event.isLegal).toBe(false);
  });

  it.each(["bye", "leg-bye"] as const)(
    "accounts correctly for a %s",
    (type) => {
      const match = freshMatch();

      const outcome =
        type === "bye"
          ? createByeDelivery(3)
          : createLegByeDelivery(3);

      const { event, nextState } = deliver(
        match,
        outcome
      );

      const innings =
        getCurrentInnings(nextState);

      expect(innings.runs).toBe(3);
      expect(innings.extras.total).toBe(3);
      expect(innings.legalBalls).toBe(1);

      expect(
        innings.battingStats[
          event.batterId
        ].runs
      ).toBe(0);

      expect(
        innings.bowlingStats[
          event.bowlerId
        ].runsConceded
      ).toBe(0);

      expect(innings.strikerId).toBe(
        event.nonStrikerId
      );
    }
  );
});

describe("Delivery event generation", () => {
  it("increments sequence for illegal deliveries", () => {
    let match = freshMatch();

    for (let i = 1; i <= 3; i++) {
      const result = deliver(
        match,
        createWideDelivery()
      );

      expect(result.event.seq).toBe(i);
      expect(result.event.over).toBe(1);
      expect(result.event.ball).toBe(1);

      match = result.nextState;
    }

    expect(match.sequence).toBe(3);

    expect(
      getCurrentInnings(match).legalBalls
    ).toBe(0);
  });

  it("preserves the global sequence across cycles", () => {
    const match = createDemoMatch({
      cycle: 5,
      sequence: 500,
      now: 1000,
    });

    const { event, nextState } = deliver(
      match,
      createNormalDelivery(4)
    );

    expect(event.seq).toBe(501);
    expect(event.cycle).toBe(5);
    expect(nextState.sequence).toBe(501);
  });

  it("captures the original delivery participants", () => {
    const match = freshMatch();

    const before = getCurrentInnings(match);

    const { event, nextState } = deliver(
      match,
      createNormalDelivery(1)
    );

    expect(event.batterId).toBe(
      before.strikerId
    );

    expect(event.nonStrikerId).toBe(
      before.nonStrikerId
    );

    expect(
      getCurrentInnings(nextState).strikerId
    ).toBe(before.nonStrikerId);
  });

  it("records the correct timestamp", () => {
    const match = freshMatch();

    const { event, nextState } = deliver(
      match,
      createNormalDelivery(0)
    );

    expect(event.timestamp).toBe(3800);
    expect(nextState.updatedAt).toBe(3800);
  });

  it("records the sixth ball in the correct over", () => {
    let match = freshMatch();

    for (let i = 0; i < 5; i++) {
      match = deliver(
        match,
        createNormalDelivery(0)
      ).nextState;
    }

    const sixth = deliver(
      match,
      createNormalDelivery(0)
    );

    expect(sixth.event.over).toBe(1);
    expect(sixth.event.ball).toBe(6);
    expect(sixth.event.score.overs).toBe("1.0");

    const seventh = deliver(
      sixth.nextState,
      createNormalDelivery(0)
    );

    expect(seventh.event.over).toBe(2);
    expect(seventh.event.ball).toBe(1);
  });
});

describe("Wicket processing", () => {
  it.each([
    "bowled",
    "caught",
    "lbw",
    "run-out",
    "stumped",
  ] as const)(
    "processes a %s dismissal",
    (dismissal) => {
      const match = freshMatch();

      const before = getCurrentInnings(match);

      const { event, nextState } = deliver(
        match,
        createWicketDelivery(
          before.strikerId,
          dismissal
        )
      );

      const innings =
        getCurrentInnings(nextState);

      expect(innings.wickets).toBe(1);

      expect(
        innings.battingStats[
          before.strikerId
        ].isOut
      ).toBe(true);

      expect(
        innings.battingStats[
          before.strikerId
        ].dismissal
      ).toBe(dismissal);

      expect(
        innings.bowlingStats[
          before.bowlerId
        ].wickets
      ).toBe(
        dismissal === "run-out" ? 0 : 1
      );

      expect(innings.strikerId).toBe(
        match.teams[0].players[2].id
      );

      expect(innings.nextBatterIndex).toBe(3);
      expect(event.outcome.wicket).not.toBeNull();
    }
  );

  it("processes ten wickets with proper rotation", () => {
    let match = freshMatch();

    const dismissed = new Set<string>();

    for (let i = 0; i < 10; i++) {
const innings = match.innings[0];
      const result = deliver(
        match,
        createWicketDelivery(
          innings.strikerId,
          "caught"
        )
      );

      expect(
        dismissed.has(result.event.batterId)
      ).toBe(false);

      dismissed.add(result.event.batterId);

      match = result.nextState;
    }

    const innings = match.innings[0];

    expect(innings.wickets).toBe(10);
    expect(innings.legalBalls).toBe(10);
    expect(innings.completed).toBe(true);
    expect(innings.nextBatterIndex).toBe(11);
    expect(dismissed.size).toBe(10);
  });

  it("replaces and rotates the striker on the sixth ball", () => {
    let match = freshMatch();

    for (let i = 0; i < 5; i++) {
      match = deliver(
        match,
        createNormalDelivery(0)
      ).nextState;
    }

    const before = getCurrentInnings(match);

    const { nextState } = deliver(
      match,
      createWicketDelivery(
        before.strikerId,
        "bowled"
      )
    );

    const innings =
      getCurrentInnings(nextState);

    expect(innings.strikerId).toBe(
      before.nonStrikerId
    );

    expect(innings.nonStrikerId).toBe(
      match.teams[0].players[2].id
    );

    expect(innings.bowlerId).not.toBe(
      before.bowlerId
    );
  });
});

describe("Free-hit processing", () => {
  it("activates, preserves and clears a free hit", () => {
    let match = freshMatch();

    match = deliver(
      match,
      createNoBallDelivery()
    ).nextState;

    expect(
      getCurrentInnings(match).freeHit
    ).toBe(true);

    const wide = deliver(
      match,
      createWideDelivery()
    );

    expect(wide.event.isFreeHit).toBe(true);

    expect(
      getCurrentInnings(
        wide.nextState
      ).freeHit
    ).toBe(true);

    const legal = deliver(
      wide.nextState,
      createNormalDelivery(4)
    );

    expect(legal.event.isFreeHit).toBe(true);

    expect(
      getCurrentInnings(
        legal.nextState
      ).freeHit
    ).toBe(false);
  });

  it("rejects a caught dismissal on a free hit", () => {
    const match = deliver(
      freshMatch(),
      createNoBallDelivery()
    ).nextState;

    const innings = getCurrentInnings(match);

    expect(() =>
      deliver(
        match,
        createWicketDelivery(
          innings.strikerId,
          "caught"
        )
      )
    ).toThrow();
  });

  it("allows a run-out on a free hit", () => {
    const match = deliver(
      freshMatch(),
      createNoBallDelivery()
    ).nextState;

    const innings = getCurrentInnings(match);

    const { event, nextState } = deliver(
      match,
      createWicketDelivery(
        innings.strikerId,
        "run-out"
      )
    );

    expect(event.isFreeHit).toBe(true);

    expect(
      getCurrentInnings(nextState).wickets
    ).toBe(1);

    expect(
      getCurrentInnings(nextState).freeHit
    ).toBe(false);
  });
});

describe("Innings completion and winning runs", () => {
  it("completes 120 legal deliveries", () => {
    let match = freshMatch();

    for (let i = 0; i < 120; i++) {
      match = deliver(
        match,
        createNormalDelivery(0)
      ).nextState;
    }

const innings = match.innings[0];
    expect(innings.legalBalls).toBe(120);
    expect(innings.completed).toBe(true);
    expect(match.sequence).toBe(120);

    for (
      const bowler of
      Object.values(innings.bowlingStats)
    ) {
      expect(
        bowler.legalBalls
      ).toBeLessThanOrEqual(24);
    }
  });

  it("caps ordinary winning runs", () => {
    const { event, nextState } = deliver(
      chase(2),
      createNormalDelivery(3)
    );

    expect(event.totalRuns).toBe(2);
    expect(event.score.runs).toBe(101);
    expect(event.inningsCompleted).toBe(true);

    expect(
      getCurrentInnings(nextState).completed
    ).toBe(true);
  });

  it("credits the full winning boundary", () => {
    const { event } = deliver(
      chase(1),
      createNormalDelivery(6)
    );

    expect(event.totalRuns).toBe(6);
    expect(event.score.runs).toBe(106);
    expect(event.inningsCompleted).toBe(true);
  });

  it("completes a chase with a wide", () => {
    const { event } = deliver(
      chase(1),
      createWideDelivery()
    );

    expect(event.score.runs).toBe(101);
    expect(event.score.legalBalls).toBe(0);
    expect(event.inningsCompleted).toBe(true);
  });

  it("handles a winning no-ball penalty", () => {
    const { event, nextState } = deliver(
      chase(1),
      createNoBallDelivery(6)
    );

    const innings =
      getCurrentInnings(nextState);

    expect(event.totalRuns).toBe(1);
    expect(event.outcome.batterRuns).toBe(0);
    expect(event.score.runs).toBe(101);
    expect(event.score.legalBalls).toBe(0);
    expect(event.inningsCompleted).toBe(true);

    expect(
      innings.battingStats[
        event.batterId
      ].balls
    ).toBe(0);

    expect(innings.freeHit).toBe(false);
  });

  it("does not replace a batter on the final legal delivery", () => {
    let match = freshMatch();

    for (let i = 0; i < 119; i++) {
      match = deliver(
        match,
        createNormalDelivery(0)
      ).nextState;
    }

    const before = getCurrentInnings(match);

    const { nextState } = deliver(
      match,
      createWicketDelivery(
        before.strikerId,
        "caught"
      )
    );

    const innings = nextState.innings[0];

    expect(innings.completed).toBe(true);
    expect(innings.nextBatterIndex).toBe(2);
    expect(innings.wickets).toBe(1);
  });
});

describe("Processor validation and immutability", () => {
  it("rejects a non-live match", () => {
    const match = freshMatch();

    match.status = "completed";

    expect(() =>
      deliver(
        match,
        createNormalDelivery(1)
      )
    ).toThrow("Match is not live");
  });

  it("rejects a completed innings", () => {
    const match = freshMatch();

    getCurrentInnings(match).completed = true;

    expect(() =>
      deliver(
        match,
        createNormalDelivery(1)
      )
    ).toThrow();
  });

  it.each([-1, 999, NaN, Infinity, 1000.5])(
    "rejects invalid timestamp %s",
    (timestamp) => {
      expect(() =>
        processDelivery(
          freshMatch(),
          createNormalDelivery(0),
          timestamp
        )
      ).toThrow("Invalid delivery timestamp");
    }
  );

  it("rejects an exhausted bowler quota", () => {
    const match = freshMatch();

    const innings = getCurrentInnings(match);

    innings.bowlingStats[
      innings.bowlerId
    ].legalBalls = 24;

    expect(() =>
      deliver(
        match,
        createNormalDelivery(0)
      )
    ).toThrow("Bowler quota exhausted");
  });

  it("rejects invalid delivery outcomes", () => {
    expect(() =>
      deliver(freshMatch(), {
        type: "wide",
        batterRuns: 4,
        extraRuns: 1,
        wicket: null,
      })
    ).toThrow();
  });

  it("does not mutate the original match", () => {
    const match = freshMatch();

    const before = structuredClone(match);

    deliver(
      match,
      createNormalDelivery(4)
    );

    expect(match).toEqual(before);
  });

  it("does not mutate the generated outcome", () => {
    const outcome = createNormalDelivery(3);

    deliver(chase(1), outcome);

    expect(outcome.batterRuns).toBe(3);
  });

  it("does not share nested match references", () => {
    const match = freshMatch();

    const { nextState } = deliver(
      match,
      createNormalDelivery(0)
    );

    nextState.teams[0].name = "Changed";

    expect(match.teams[0].name).not.toBe(
      "Changed"
    );
  });

  it("produces deterministic results for identical inputs", () => {
    const match = freshMatch();

    const outcome = createNormalDelivery(4);

    expect(
      deliver(match, outcome)
    ).toEqual(
      deliver(match, outcome)
    );
  });
});
