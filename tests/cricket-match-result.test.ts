
import {
  describe,
  expect,
  it,
} from "vitest";

import {
  calculateMatchResult,
  formatMatchResult,
  finalizeMatch,
} from "../src/server/services/cricket/match-result";

import {
  createDemoMatch,
} from "../src/server/services/cricket/match";

import {
  startSecondInnings,
} from "../src/server/services/cricket/innings-transition";

// Synthetic fixtures for isolating
// match-result calculations.

function finishedMatch(
  firstRuns = 165,
  secondRuns = 150,
  secondWickets = 7,
  secondBalls = 120
) {
  let match = createDemoMatch({
    now: 1000,
  });

  const first = match.innings[0];

  first.runs = firstRuns;
  first.wickets = 5;
  first.legalBalls = 120;
  first.completed = true;

  match = startSecondInnings(match);

  const second = match.innings[1];

  second.runs = secondRuns;
  second.wickets = secondWickets;
  second.legalBalls = secondBalls;
  second.completed = true;

  match.sequence = 250;
  match.updatedAt = 701000;

  return match;
}

describe("Wins by runs", () => {
  it.each([
    [165, 150, 15],
    [200, 100, 100],
    [150, 149, 1],
    [100, 0, 100],
  ])(
    "calculates %s versus %s as a %s-run victory",
    (first, second, margin) => {
      const match = finishedMatch(
        first,
        second
      );

      expect(
        calculateMatchResult(match)
      ).toEqual({
        type: "win",
        winnerTeamId: "hyh",
        marginType: "runs",
        margin,
      });
    }
  );

  it("wins by runs when the chasing team is all out", () => {
    const match = finishedMatch(
      165,
      120,
      10,
      95
    );

    expect(
      calculateMatchResult(match)
    ).toEqual({
      type: "win",
      winnerTeamId: "hyh",
      marginType: "runs",
      margin: 45,
    });
  });
});

describe("Wins by wickets", () => {
  it.each([
    [0, 10],
    [1, 9],
    [4, 6],
    [7, 3],
    [9, 1],
  ])(
    "calculates victory with %s wickets lost",
    (wickets, margin) => {
      const match = finishedMatch(
        165,
        166,
        wickets,
        110
      );

      expect(
        calculateMatchResult(match)
      ).toEqual({
        type: "win",
        winnerTeamId: "mbt",
        marginType: "wickets",
        margin,
      });
    }
  );

  it("handles a winning boundary exceeding the target", () => {
    const match = finishedMatch(
      165,
      170,
      4,
      110
    );

    expect(
      calculateMatchResult(match)
    ).toEqual({
      type: "win",
      winnerTeamId: "mbt",
      marginType: "wickets",
      margin: 6,
    });
  });

  it("handles a successful chase on the final ball", () => {
    const match = finishedMatch(
      165,
      166,
      9,
      120
    );

    expect(
      calculateMatchResult(match)
    ).toEqual({
      type: "win",
      winnerTeamId: "mbt",
      marginType: "wickets",
      margin: 1,
    });
  });

  it("handles a target of one run", () => {
    const match = finishedMatch(
      0,
      1,
      0,
      1
    );

    expect(
      calculateMatchResult(match)
    ).toEqual({
      type: "win",
      winnerTeamId: "mbt",
      marginType: "wickets",
      margin: 10,
    });
  });
});

describe("Tied matches", () => {
  it("recognizes equal scores after all overs", () => {
    const match = finishedMatch(
      165,
      165,
      7,
      120
    );

    expect(
      calculateMatchResult(match)
    ).toEqual({
      type: "tie",
    });
  });

  it("recognizes equal scores when all out", () => {
    const match = finishedMatch(
      165,
      165,
      10,
      110
    );

    expect(
      calculateMatchResult(match)
    ).toEqual({
      type: "tie",
    });
  });

  it("supports a scoreless tie", () => {
    const match = finishedMatch(
      0,
      0,
      10,
      10
    );

    expect(
      calculateMatchResult(match)
    ).toEqual({
      type: "tie",
    });
  });
});

describe("Match result validation", () => {
  it("rejects a match with only one innings", () => {
    expect(() =>
      calculateMatchResult(
        createDemoMatch()
      )
    ).toThrow(
      "Both innings are required"
    );
  });

  it("rejects an unfinished first innings", () => {
    const match = finishedMatch();

    match.innings[0].completed = false;

    expect(() =>
      calculateMatchResult(match)
    ).toThrow(
      "Both innings must be completed"
    );
  });

  it("rejects an unfinished chase", () => {
    const match = finishedMatch();

    match.innings[1].completed = false;

    expect(() =>
      calculateMatchResult(match)
    ).toThrow(
      "Both innings must be completed"
    );
  });

  it("does not declare a tie while deliveries remain", () => {
    const match = finishedMatch(
      165,
      165,
      5,
      119
    );

    match.innings[1].completed = false;

    expect(() =>
      calculateMatchResult(match)
    ).toThrow(
      "Both innings must be completed"
    );
  });

  it("rejects incorrect innings order", () => {
    const match = finishedMatch();

    match.innings.reverse();

    expect(() =>
      calculateMatchResult(match)
    ).toThrow(
      "Invalid innings order"
    );
  });

  it("rejects incorrect innings teams", () => {
    const match = finishedMatch();

    match.innings[1].battingTeamId =
      match.innings[0].battingTeamId;

    expect(() =>
      calculateMatchResult(match)
    ).toThrow(
      "Invalid innings teams"
    );
  });

  it("rejects an incorrect target", () => {
    const match = finishedMatch();

    match.innings[1].target = 200;

    expect(() =>
      calculateMatchResult(match)
    ).toThrow(
      "Invalid second innings target"
    );
  });

  it("rejects completion without a valid reason", () => {
    const match = finishedMatch(
      165,
      100,
      5,
      90
    );

    expect(() =>
      calculateMatchResult(match)
    ).toThrow(
      "Completed innings has no completion condition"
    );
  });

  it("rejects an impossible successful chase", () => {
    const match = finishedMatch(
      165,
      166,
      10,
      110
    );

    expect(() =>
      calculateMatchResult(match)
    ).toThrow(
      "Invalid successful chase"
    );
  });
});

describe("Result formatting", () => {
  it("formats a win by runs", () => {
    const match = finishedMatch();

    expect(
      formatMatchResult(
        match,
        calculateMatchResult(match)
      )
    ).toBe(
      "Hyderabad Hawks won by 15 runs"
    );
  });

  it("formats a one-run victory", () => {
    const match = finishedMatch(
      165,
      164
    );

    expect(
      formatMatchResult(
        match,
        calculateMatchResult(match)
      )
    ).toBe(
      "Hyderabad Hawks won by 1 run"
    );
  });

  it("formats a win by wickets", () => {
    const match = finishedMatch(
      165,
      166,
      4,
      110
    );

    expect(
      formatMatchResult(
        match,
        calculateMatchResult(match)
      )
    ).toBe(
      "Mumbai Titans won by 6 wickets"
    );
  });

  it("formats a one-wicket victory", () => {
    const match = finishedMatch(
      165,
      166,
      9,
      110
    );

    expect(
      formatMatchResult(
        match,
        calculateMatchResult(match)
      )
    ).toBe(
      "Mumbai Titans won by 1 wicket"
    );
  });

  it("formats a tied match", () => {
    const match = finishedMatch(
      165,
      165
    );

    expect(
      formatMatchResult(
        match,
        calculateMatchResult(match)
      )
    ).toBe("Match tied");
  });
});

describe("Match finalization", () => {
  it("sets the completed status and result", () => {
    const match = finishedMatch();

    const finalized = finalizeMatch(
      match
    );

    expect(finalized.status).toBe(
      "completed"
    );

    expect(finalized.result).toEqual(
      calculateMatchResult(match)
    );
  });

  it("records the final delivery timestamp", () => {
    const match = finishedMatch();

    const finalized = finalizeMatch(
      match
    );

    expect(finalized.completedAt).toBe(
      match.updatedAt
    );
  });

  it("preserves match metadata and sequence", () => {
    const match = finishedMatch();

    const finalized = finalizeMatch(
      match
    );

    expect(finalized.id).toBe(match.id);
    expect(finalized.cycle).toBe(match.cycle);

    expect(finalized.sequence).toBe(
      match.sequence
    );

    expect(finalized.startedAt).toBe(
      match.startedAt
    );

    expect(finalized.updatedAt).toBe(
      match.updatedAt
    );
  });

  it("preserves both innings", () => {
    const match = finishedMatch();

    expect(
      finalizeMatch(match).innings
    ).toEqual(match.innings);
  });

  it("does not mutate the original match", () => {
    const match = finishedMatch();

    const before = structuredClone(match);

    finalizeMatch(match);

    expect(match).toEqual(before);
  });

  it("rejects repeated finalization", () => {
    const match = finalizeMatch(
      finishedMatch()
    );

    expect(() =>
      finalizeMatch(match)
    ).toThrow(
      "Match cannot be finalized"
    );
  });

  it("rejects finalizing a scheduled match", () => {
    const match = finishedMatch();

    match.status = "scheduled";

    expect(() =>
      finalizeMatch(match)
    ).toThrow(
      "Match cannot be finalized"
    );
  });

  it("rejects an invalid completion timestamp", () => {
    const match = finishedMatch();

    match.updatedAt = 999;

    expect(() =>
      finalizeMatch(match)
    ).toThrow(
      "Invalid match completion timestamp"
    );
  });

  it("rejects finalization before both innings complete", () => {
    expect(() =>
      finalizeMatch(
        createDemoMatch()
      )
    ).toThrow(
      "Both innings are required"
    );
  });
});
