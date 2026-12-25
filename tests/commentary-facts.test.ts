
import {
  describe,
  it,
  expect,
} from "vitest";

import {
  extractCommentaryFacts,
  extractCommentaryBatchFacts,
} from "../src/server/services/ai/commentary/commentary-facts";

import {
  createDemoMatch,
} from "../src/server/services/cricket/match";

import {
  createDemoTeams,
} from "../src/server/services/cricket/teams";

import {
  processDelivery,
} from "../src/server/services/cricket/delivery-processor";

import {
  createDeliveryFixture,
  createInningsTransitionFixture,
} from "./helpers/cricket";

import type {
  BallEvent,
  DeliveryOutcome,
} from "../src/server/types/cricket";

function createEvent(
  runs = 4
): BallEvent {
  const match = createDemoMatch();

  return createDeliveryFixture(
    match,
    runs
  ).event;
}

function processOutcome(
  outcome: DeliveryOutcome
): BallEvent {
  const match = createDemoMatch();

  return processDelivery(
    match,
    outcome,
    match.updatedAt +
      match.config.deliveryIntervalMs
  ).event;
}

describe("Commentary facts extraction", () => {
  it("preserves delivery identity", () => {
    const event = createEvent();
    const facts = extractCommentaryFacts(event);

    expect(facts.seq).toBe(event.seq);
    expect(facts.cycle).toBe(event.cycle);
    expect(facts.innings).toBe(event.innings);
    expect(facts.over).toBe(event.over);
    expect(facts.ball).toBe(event.ball);
  });

  it("resolves the first innings batter", () => {
    const facts = extractCommentaryFacts(
      createEvent()
    );

    expect(facts.batterName)
      .toBe("Arjun Varma");
  });

  it("resolves the first innings bowler", () => {
    const facts = extractCommentaryFacts(
      createEvent()
    );

    expect(facts.bowlerName)
      .toBe("Harsh Yadav");
  });

  it.each([0, 1, 2, 3, 4, 6])(
    "preserves batter runs: %i",
    runs => {
      const facts = extractCommentaryFacts(
        createEvent(runs)
      );

      expect(facts.deliveryType).toBe("normal");
      expect(facts.batterRuns).toBe(runs);
      expect(facts.extraRuns).toBe(0);
      expect(facts.totalRuns).toBe(runs);
      expect(facts.isLegal).toBe(true);
      expect(facts.wicket).toBeNull();
    }
  );

  it("preserves the authoritative score", () => {
    const event = createEvent(6);
    const facts = extractCommentaryFacts(event);

    expect(facts.teamRuns).toBe(event.score.runs);
    expect(facts.teamWickets)
      .toBe(event.score.wickets);

    expect(facts.overs).toBe(event.score.overs);
    expect(facts.target).toBe(event.score.target);
  });

  it("does not mutate the original event", () => {
    const event = createEvent();
    const original = structuredClone(event);

    extractCommentaryFacts(event);

    expect(event).toEqual(original);
  });

  it("supports explicitly supplied teams", () => {
    const teams = createDemoTeams();

    teams[0].players[0].name = "Test Batter";

    const facts = extractCommentaryFacts(
      createEvent(),
      teams
    );

    expect(facts.batterName).toBe("Test Batter");
  });
});

describe("Commentary extras", () => {
  it("distinguishes wides from batter runs", () => {
    const event = processOutcome({
      type: "wide",
      batterRuns: 0,
      extraRuns: 1,
      wicket: null,
    });

    const facts = extractCommentaryFacts(event);

    expect(facts).toMatchObject({
      deliveryType: "wide",
      batterRuns: 0,
      extraRuns: 1,
      totalRuns: 1,
      isLegal: false,
    });
  });

  it("distinguishes no-ball extras", () => {
    const event = processOutcome({
      type: "no-ball",
      batterRuns: 0,
      extraRuns: 1,
      wicket: null,
    });

    expect(
      extractCommentaryFacts(event)
    ).toMatchObject({
      deliveryType: "no-ball",
      batterRuns: 0,
      extraRuns: 1,
      totalRuns: 1,
      isLegal: false,
    });
  });

  it("preserves batter runs on a no-ball", () => {
    const event = processOutcome({
      type: "no-ball",
      batterRuns: 4,
      extraRuns: 1,
      wicket: null,
    });

    expect(
      extractCommentaryFacts(event)
    ).toMatchObject({
      deliveryType: "no-ball",
      batterRuns: 4,
      extraRuns: 1,
      totalRuns: 5,
      isLegal: false,
    });
  });

  it.each(["bye", "leg-bye"] as const)(
    "preserves %s extras",
    type => {
      const event = processOutcome({
        type,
        batterRuns: 0,
        extraRuns: 2,
        wicket: null,
      });

      expect(
        extractCommentaryFacts(event)
      ).toMatchObject({
        deliveryType: type,
        batterRuns: 0,
        extraRuns: 2,
        totalRuns: 2,
        isLegal: true,
      });
    }
  );

  it("preserves free-hit information", () => {
    const match = createDemoMatch();

    const noBall = processDelivery(
      match,
      {
        type: "no-ball",
        batterRuns: 0,
        extraRuns: 1,
        wicket: null,
      },
      match.updatedAt + 2800
    );

    const freeHit = processDelivery(
      noBall.nextState,
      {
        type: "normal",
        batterRuns: 6,
        extraRuns: 0,
        wicket: null,
      },
      noBall.nextState.updatedAt + 2800
    );

    expect(
      extractCommentaryFacts(freeHit.event)
    ).toMatchObject({
      isFreeHit: true,
      batterRuns: 6,
      totalRuns: 6,
    });
  });
});

describe("Commentary wicket facts", () => {
  it.each([
    "bowled",
    "caught",
    "lbw",
    "stumped",
    "run-out",
  ] as const)(
    "preserves dismissal type: %s",
    type => {
      const event = processOutcome({
        type: "normal",
        batterRuns: 0,
        extraRuns: 0,
        wicket: {
          playerId: "hyh-01",
          type,
          creditedToBowler: type !== "run-out",
        },
      });

      const facts = extractCommentaryFacts(event);

      expect(facts.wicket).toEqual({
        playerName: "Arjun Varma",
        dismissalType: type,
        creditedToBowler: type !== "run-out",
      });

      expect(facts.teamWickets).toBe(1);
    }
  );

  it("does not credit a run-out to the bowler", () => {
    const event = processOutcome({
      type: "normal",
      batterRuns: 0,
      extraRuns: 0,
      wicket: {
        playerId: "hyh-01",
        type: "run-out",
        creditedToBowler: false,
      },
    });

    expect(
      extractCommentaryFacts(event)
        .wicket?.creditedToBowler
    ).toBe(false);
  });
});

describe("Historical commentary facts", () => {
  it("resolves second innings players correctly", () => {
    const match = createDemoMatch();

    const transition =
      createInningsTransitionFixture(match);

    const secondDelivery =
      createDeliveryFixture(
        transition.nextState,
        4
      );

    const facts = extractCommentaryFacts(
      secondDelivery.event
    );

    expect(facts.innings).toBe(2);
    expect(facts.batterName).toBe("Aryan Shah");
    expect(facts.bowlerName).toBe("Dev Sharma");
    expect(facts.target).toBe(5);
  });

  it("preserves historical match cycles", () => {
    const match = createDemoMatch({
      cycle: 25,
      sequence: 6000,
    });

    const event =
      createDeliveryFixture(match).event;

    const facts = extractCommentaryFacts(event);

    expect(facts.cycle).toBe(25);
    expect(facts.seq).toBe(6001);
  });

  it("preserves innings completion", () => {
    const match = createDemoMatch();

    const transition =
      createInningsTransitionFixture(match);

    const facts = extractCommentaryFacts(
      transition.event
    );

    expect(facts.innings).toBe(1);
    expect(facts.inningsCompleted).toBe(true);
    expect(facts.matchCompleted).toBe(false);
  });

  it("preserves the match completion flag", () => {
    const event = createEvent();

    // Test metadata extraction only.
    event.inningsCompleted = true;
    event.matchCompleted = true;

    const facts = extractCommentaryFacts(event);

    expect(facts.inningsCompleted).toBe(true);
    expect(facts.matchCompleted).toBe(true);
  });
});

describe("Commentary batch extraction", () => {
  it("supports an empty batch", () => {
    expect(
      extractCommentaryBatchFacts([])
    ).toEqual([]);
  });

  it("preserves delivery ordering", () => {
    const match = createDemoMatch();

    const first = createDeliveryFixture(match, 4);

    const second = createDeliveryFixture(
      first.nextState,
      6
    );

    const third = createDeliveryFixture(
      second.nextState,
      0
    );

    const facts = extractCommentaryBatchFacts([
      first.event,
      second.event,
      third.event,
    ]);

    expect(
      facts.map(item => item.seq)
    ).toEqual([1, 2, 3]);

    expect(
      facts.map(item => item.batterRuns)
    ).toEqual([4, 6, 0]);
  });

  it("supports a batch of eight deliveries", () => {
    let match = createDemoMatch();

    const events: BallEvent[] = [];

    for (let i = 0; i < 8; i++) {
      const result = processDelivery(
        match,
        {
          type: "normal",
          batterRuns: 4,
          extraRuns: 0,
          wicket: null,
        },
        match.updatedAt + 2800
      );

      events.push(result.event);
      match = result.nextState;
    }

    const facts =
      extractCommentaryBatchFacts(events);

    expect(facts).toHaveLength(8);

    expect(
      facts.map(item => item.seq)
    ).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  });
});

describe("Invalid commentary facts", () => {
  it.each([0, -1, 1.5, Infinity, NaN])(
    "rejects invalid sequence: %s",
    seq => {
      const event = createEvent();
      event.seq = seq;

      expect(() =>
        extractCommentaryFacts(event)
      ).toThrow("Invalid delivery sequence");
    }
  );

  it("rejects an invalid innings number", () => {
    const event = createEvent();

    event.innings = 3 as BallEvent["innings"];

    expect(() =>
      extractCommentaryFacts(event)
    ).toThrow("Invalid delivery innings");
  });

  it("rejects an unknown batter", () => {
    const event = createEvent();
    event.batterId = "unknown-batter";

    expect(() =>
      extractCommentaryFacts(event)
    ).toThrow("Unknown player");
  });

  it("rejects an unknown bowler", () => {
    const event = createEvent();
    event.bowlerId = "unknown-bowler";

    expect(() =>
      extractCommentaryFacts(event)
    ).toThrow("Unknown player");
  });

  it("rejects players from the wrong team", () => {
    const event = createEvent();
    event.batterId = "mbt-01";

    expect(() =>
      extractCommentaryFacts(event)
    ).toThrow("Unknown player");
  });

  it("rejects an unknown dismissed player", () => {
    const event = createEvent(0);

    event.outcome.wicket = {
      playerId: "unknown-player",
      type: "bowled",
      creditedToBowler: true,
    };

    expect(() =>
      extractCommentaryFacts(event)
    ).toThrow("Unknown player");
  });
});
