
import {
  describe,
  expect,
  it,
} from "vitest";

import {
  formatOvers,
  isLegalDelivery,
  getTotalRuns,
  getRemainingBalls,
  getRunRate,
  getRunsRequired,
  getRequiredRunRate,
  getStrikeRate,
  getEconomyRate,
  isOverComplete,
} from "../src/server/services/cricket/scoring";

import {
  T20_CONFIG,
} from "../src/server/services/cricket/constants";

describe("Cricket over notation", () => {
  it("formats zero deliveries", () => {
    expect(formatOvers(0)).toBe("0.0");
  });

  it("formats five legal deliveries", () => {
    expect(formatOvers(5)).toBe("0.5");
  });

  it("formats one completed over", () => {
    expect(formatOvers(6)).toBe("1.0");
  });

  it("formats an incomplete over", () => {
    expect(formatOvers(29)).toBe("4.5");
  });

  it("formats a completed T20 innings", () => {
    expect(formatOvers(120)).toBe("20.0");
  });

  it("rejects negative deliveries", () => {
    expect(() => formatOvers(-1)).toThrow();
  });

  it("rejects fractional deliveries", () => {
    expect(() => formatOvers(2.5)).toThrow();
  });

  it("rejects invalid balls per over", () => {
    expect(() => formatOvers(6, 0)).toThrow();
  });
});

describe("Legal deliveries", () => {
  it("counts normal deliveries as legal", () => {
    expect(isLegalDelivery("normal")).toBe(true);
  });

  it("excludes wides", () => {
    expect(isLegalDelivery("wide")).toBe(false);
  });

  it("excludes no-balls", () => {
    expect(isLegalDelivery("no-ball")).toBe(false);
  });

  it("counts byes as legal", () => {
    expect(isLegalDelivery("bye")).toBe(true);
  });

  it("counts leg byes as legal", () => {
    expect(isLegalDelivery("leg-bye")).toBe(true);
  });
});

describe("Delivery run calculations", () => {
  it("calculates a boundary", () => {
    expect(
      getTotalRuns({
        type: "normal",
        batterRuns: 4,
        extraRuns: 0,
        wicket: null,
      })
    ).toBe(4);
  });

  it("calculates a wide", () => {
    expect(
      getTotalRuns({
        type: "wide",
        batterRuns: 0,
        extraRuns: 1,
        wicket: null,
      })
    ).toBe(1);
  });

  it("calculates a no-ball hit for four", () => {
    expect(
      getTotalRuns({
        type: "no-ball",
        batterRuns: 4,
        extraRuns: 1,
        wicket: null,
      })
    ).toBe(5);
  });

  it("rejects negative runs", () => {
    expect(() =>
      getTotalRuns({
        type: "normal",
        batterRuns: -1,
        extraRuns: 0,
        wicket: null,
      })
    ).toThrow();
  });
});

describe("Remaining deliveries", () => {
  it("starts with 120 legal balls", () => {
    expect(getRemainingBalls(0)).toBe(120);
  });

  it("calculates remaining balls", () => {
    expect(getRemainingBalls(62)).toBe(58);
  });

  it("returns zero after all overs", () => {
    expect(getRemainingBalls(120)).toBe(0);
  });

  it("never returns negative balls", () => {
    expect(getRemainingBalls(125)).toBe(0);
  });

  it("supports shorter test matches", () => {
    const config = {
      ...T20_CONFIG,
      oversPerInnings: 2,
    };

    expect(
      getRemainingBalls(5, config)
    ).toBe(7);
  });
});

describe("Current run rate", () => {
  it("returns zero before a legal ball", () => {
    expect(getRunRate(0, 0)).toBe(0);
  });

  it("calculates an exact run rate", () => {
    expect(getRunRate(60, 60)).toBe(6);
  });

  it("rounds the run rate", () => {
    expect(getRunRate(85, 62)).toBe(8.23);
  });

  it("rejects invalid numerical inputs", () => {
    expect(() =>
      getRunRate(Infinity, 6)
    ).toThrow();
  });
});

describe("Required runs and run rate", () => {
  it("calculates runs required", () => {
    expect(getRunsRequired(181, 85)).toBe(96);
  });

  it("returns zero when the target is exceeded", () => {
    expect(getRunsRequired(181, 184)).toBe(0);
  });

  it("calculates required run rate", () => {
    expect(
      getRequiredRunRate(181, 85, 58)
    ).toBe(9.93);
  });

  it("returns zero after reaching the target", () => {
    expect(
      getRequiredRunRate(181, 181, 10)
    ).toBe(0);
  });

  it("returns null when no balls remain", () => {
    expect(
      getRequiredRunRate(181, 170, 0)
    ).toBeNull();
  });

  it("returns zero after winning on the final ball", () => {
    expect(
      getRequiredRunRate(181, 181, 0)
    ).toBe(0);
  });
});

describe("Individual player statistics", () => {
  it("calculates batting strike rate", () => {
    expect(getStrikeRate(45, 30)).toBe(150);
  });

  it("handles zero balls faced", () => {
    expect(getStrikeRate(0, 0)).toBe(0);
  });

  it("rounds batting strike rate", () => {
    expect(getStrikeRate(7, 3)).toBe(233.33);
  });

  it("calculates bowling economy", () => {
    expect(getEconomyRate(24, 18)).toBe(8);
  });

  it("handles zero legal balls bowled", () => {
    expect(getEconomyRate(1, 0)).toBe(0);
  });
});

describe("Completed over boundaries", () => {
  it("does not count zero as a completed over", () => {
    expect(isOverComplete(0)).toBe(false);
  });

  it("rejects incomplete over boundaries", () => {
    expect(isOverComplete(5)).toBe(false);
  });

  it("detects the first completed over", () => {
    expect(isOverComplete(6)).toBe(true);
  });

  it("detects the final completed over", () => {
    expect(isOverComplete(120)).toBe(true);
  });
});
