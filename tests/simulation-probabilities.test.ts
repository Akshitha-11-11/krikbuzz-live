
import {
  describe,
  expect,
  it,
} from "vitest";

import {
  DELIVERY_WEIGHTS,
  BATTING_RUN_WEIGHTS,
  NO_BALL_RUN_WEIGHTS,
  EXTRA_RUN_WEIGHTS,
  DISMISSAL_WEIGHTS,
  getMatchPhase,
} from "../src/server/services/simulation/probabilities";

import type {
  MatchPhase,
} from "../src/server/services/simulation/probabilities";

import {
  weightedChoice,
} from "../src/server/services/simulation/random";

import type {
  WeightedOption,
} from "../src/server/services/simulation/random";

const phases: MatchPhase[] = [
  "powerplay",
  "middle",
  "death",
];

function totalWeight<T>(
  options: readonly WeightedOption<T>[]
): number {
  return options.reduce(
    (total, option) =>
      total + option.weight,
    0
  );
}

describe("Simulation probabilities", () => {
  describe("Delivery weights", () => {
    it.each(phases)(
      "%s delivery weights total 100",
      (phase) => {
        expect(
          totalWeight(
            DELIVERY_WEIGHTS[phase]
          )
        ).toBe(100);
      }
    );

    it.each(phases)(
      "%s contains all delivery categories",
      (phase) => {
        expect(
          DELIVERY_WEIGHTS[phase]
            .map(option => option.value)
        ).toEqual([
          "normal",
          "wicket",
          "wide",
          "no-ball",
          "bye",
          "leg-bye",
        ]);
      }
    );

    it("increases wicket risk in death overs", () => {
      const powerplay =
        DELIVERY_WEIGHTS.powerplay.find(
          option =>
            option.value === "wicket"
        )!.weight;

      const death =
        DELIVERY_WEIGHTS.death.find(
          option =>
            option.value === "wicket"
        )!.weight;

      expect(death).toBeGreaterThan(
        powerplay
      );
    });
  });

  describe("Batting run weights", () => {
    it.each(phases)(
      "%s batting weights total 100",
      (phase) => {
        expect(
          totalWeight(
            BATTING_RUN_WEIGHTS[phase]
          )
        ).toBe(100);
      }
    );

    it.each(phases)(
      "%s contains valid batter runs",
      (phase) => {
        expect(
          BATTING_RUN_WEIGHTS[phase]
            .map(option => option.value)
        ).toEqual([
          0, 1, 2, 3, 4, 6,
        ]);
      }
    );

    it("increases singles in middle overs", () => {
      const middle =
        BATTING_RUN_WEIGHTS.middle.find(
          option => option.value === 1
        )!.weight;

      const powerplay =
        BATTING_RUN_WEIGHTS.powerplay.find(
          option => option.value === 1
        )!.weight;

      expect(middle).toBeGreaterThan(
        powerplay
      );
    });

    it("increases boundaries in death overs", () => {
      function boundaryWeight(
        phase: MatchPhase
      ): number {
        return BATTING_RUN_WEIGHTS[phase]
          .filter(
            option =>
              option.value === 4 ||
              option.value === 6
          )
          .reduce(
            (sum, option) =>
              sum + option.weight,
            0
          );
      }

      expect(
        boundaryWeight("death")
      ).toBeGreaterThan(
        boundaryWeight("powerplay")
      );

      expect(
        boundaryWeight("powerplay")
      ).toBeGreaterThan(
        boundaryWeight("middle")
      );
    });
  });

  describe("Extras and dismissals", () => {
    it("no-ball run weights total 100", () => {
      expect(
        totalWeight(NO_BALL_RUN_WEIGHTS)
      ).toBe(100);
    });

    it("extra run weights total 100", () => {
      expect(
        totalWeight(EXTRA_RUN_WEIGHTS)
      ).toBe(100);
    });

    it("dismissal weights total 100", () => {
      expect(
        totalWeight(DISMISSAL_WEIGHTS)
      ).toBe(100);
    });

    it("extra runs are positive", () => {
      for (
        const option of EXTRA_RUN_WEIGHTS
      ) {
        expect(
          option.value
        ).toBeGreaterThan(0);
      }
    });

    it("contains five supported dismissals", () => {
      expect(
        DISMISSAL_WEIGHTS.map(
          option => option.value
        )
      ).toEqual([
        "caught",
        "bowled",
        "lbw",
        "run-out",
        "stumped",
      ]);
    });
  });

  describe("Match phase detection", () => {
    it("starts in powerplay", () => {
      expect(
        getMatchPhase(0)
      ).toBe("powerplay");
    });

    it("keeps the final powerplay ball", () => {
      expect(
        getMatchPhase(35)
      ).toBe("powerplay");
    });

    it("starts middle overs after six overs", () => {
      expect(
        getMatchPhase(36)
      ).toBe("middle");
    });

    it("keeps the final middle-over ball", () => {
      expect(
        getMatchPhase(89)
      ).toBe("middle");
    });

    it("starts death overs after fifteen overs", () => {
      expect(
        getMatchPhase(90)
      ).toBe("death");
    });

    it("keeps the final innings ball", () => {
      expect(
        getMatchPhase(119)
      ).toBe("death");
    });

    it("supports shortened matches", () => {
      expect(
        getMatchPhase(0, 10)
      ).toBe("powerplay");

      expect(
        getMatchPhase(18, 10)
      ).toBe("middle");

      expect(
        getMatchPhase(45, 10)
      ).toBe("death");
    });

    it("rejects completed innings", () => {
      expect(() =>
        getMatchPhase(120)
      ).toThrow();
    });

    it("rejects negative ball counts", () => {
      expect(() =>
        getMatchPhase(-1)
      ).toThrow();
    });

    it("rejects fractional ball counts", () => {
      expect(() =>
        getMatchPhase(2.5)
      ).toThrow();
    });

    it("rejects invalid innings lengths", () => {
      expect(() =>
        getMatchPhase(0, 0)
      ).toThrow();

      expect(() =>
        getMatchPhase(0, 21)
      ).toThrow();
    });
  });

  describe("Weighted selection integration", () => {
    it("selects normal deliveries", () => {
      expect(
        weightedChoice(
          DELIVERY_WEIGHTS.powerplay,
          () => 0
        )
      ).toBe("normal");
    });

    it("selects wicket deliveries", () => {
      expect(
        weightedChoice(
          DELIVERY_WEIGHTS.powerplay,
          () => 0.92
        )
      ).toBe("wicket");
    });

    it("selects six runs", () => {
      expect(
        weightedChoice(
          BATTING_RUN_WEIGHTS.death,
          () => 0.99
        )
      ).toBe(6);
    });

    it("selects a dismissal", () => {
      expect(
        weightedChoice(
          DISMISSAL_WEIGHTS,
          () => 0
        )
      ).toBe("caught");
    });
  });
});
