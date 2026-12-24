
import {
  describe,
  expect,
  it,
} from "vitest";

import {
  isValidBatterRuns,
  createNormalDelivery,
  generateNormalDelivery,
} from "../src/server/services/simulation/deliveries";

import type {
  MatchPhase,
} from "../src/server/services/simulation/probabilities";

import {
  createSeededRandom,
} from "../src/server/services/simulation/random";

import {
  isLegalDelivery,
  getTotalRuns,
} from "../src/server/services/cricket/scoring";

describe("Normal delivery generation", () => {
  describe("Batter run validation", () => {
    it.each([0, 1, 2, 3, 4, 6])(
      "accepts %i batter runs",
      (runs) => {
        expect(
          isValidBatterRuns(runs)
        ).toBe(true);
      }
    );

    it.each([
      -1,
      5,
      7,
      1.5,
      NaN,
      Infinity,
    ])(
      "rejects unsupported runs: %s",
      (runs) => {
        expect(
          isValidBatterRuns(runs)
        ).toBe(false);
      }
    );
  });

  describe("Normal delivery creation", () => {
    it.each([0, 1, 2, 3, 4, 6])(
      "creates a %i-run delivery",
      (runs) => {
        expect(
          createNormalDelivery(runs)
        ).toEqual({
          type: "normal",
          batterRuns: runs,
          extraRuns: 0,
          wicket: null,
        });
      }
    );

    it("rejects invalid batter runs", () => {
      expect(() =>
        createNormalDelivery(5)
      ).toThrow("Invalid batter runs");
    });

    it("returns independent delivery objects", () => {
      const first =
        createNormalDelivery(4);

      const second =
        createNormalDelivery(4);

      first.batterRuns = 0;

      expect(
        second.batterRuns
      ).toBe(4);
    });
  });

  describe("Powerplay generation", () => {
    it("generates a dot ball", () => {
      const delivery =
        generateNormalDelivery(
          "powerplay",
          () => 0
        );

      expect(
        delivery.batterRuns
      ).toBe(0);
    });

    it("generates a single", () => {
      const delivery =
        generateNormalDelivery(
          "powerplay",
          () => 0.4
        );

      expect(
        delivery.batterRuns
      ).toBe(1);
    });

    it("generates two runs", () => {
      const delivery =
        generateNormalDelivery(
          "powerplay",
          () => 0.65
        );

      expect(
        delivery.batterRuns
      ).toBe(2);
    });

    it("generates three runs", () => {
      const delivery =
        generateNormalDelivery(
          "powerplay",
          () => 0.73
        );

      expect(
        delivery.batterRuns
      ).toBe(3);
    });

    it("generates a four", () => {
      const delivery =
        generateNormalDelivery(
          "powerplay",
          () => 0.85
        );

      expect(
        delivery.batterRuns
      ).toBe(4);
    });

    it("generates a six", () => {
      const delivery =
        generateNormalDelivery(
          "powerplay",
          () => 0.99
        );

      expect(
        delivery.batterRuns
      ).toBe(6);
    });
  });

  describe("Phase-specific generation", () => {
    it("uses middle-over probabilities", () => {
      const delivery =
        generateNormalDelivery(
          "middle",
          () => 0.30
        );

      expect(
        delivery.batterRuns
      ).toBe(1);
    });

    it("uses death-over probabilities", () => {
      const delivery =
        generateNormalDelivery(
          "death",
          () => 0.90
        );

      expect(
        delivery.batterRuns
      ).toBe(6);
    });

    it("produces different phase outcomes", () => {
      const powerplay =
        generateNormalDelivery(
          "powerplay",
          () => 0.90
        );

      const death =
        generateNormalDelivery(
          "death",
          () => 0.90
        );

      expect(
        powerplay.batterRuns
      ).toBe(4);

      expect(
        death.batterRuns
      ).toBe(6);
    });

    it("rejects invalid phases", () => {
      expect(() =>
        generateNormalDelivery(
          "invalid" as MatchPhase
        )
      ).toThrow("Invalid match phase");
    });

    it("rejects invalid random values", () => {
      expect(() =>
        generateNormalDelivery(
          "powerplay",
          () => 1
        )
      ).toThrow();
    });
  });

  describe("Scoring integration", () => {
    it("generates legal deliveries", () => {
      const delivery =
        createNormalDelivery(4);

      expect(
        isLegalDelivery(delivery.type)
      ).toBe(true);
    });

    it("calculates total runs correctly", () => {
      const delivery =
        createNormalDelivery(6);

      expect(
        getTotalRuns(delivery)
      ).toBe(6);
    });

    it("does not generate extras", () => {
      const random =
        createSeededRandom(42);

      for (let i = 0; i < 100; i++) {
        const delivery =
          generateNormalDelivery(
            "powerplay",
            random
          );

        expect(
          delivery.extraRuns
        ).toBe(0);
      }
    });

    it("does not generate wickets", () => {
      const random =
        createSeededRandom(42);

      for (let i = 0; i < 100; i++) {
        const delivery =
          generateNormalDelivery(
            "death",
            random
          );

        expect(
          delivery.wicket
        ).toBeNull();
      }
    });
  });

  describe("Deterministic simulations", () => {
    it("reproduces identical delivery sequences", () => {
      const randomA =
        createSeededRandom(42);

      const randomB =
        createSeededRandom(42);

      const sequenceA = Array.from(
        { length: 100 },
        () => generateNormalDelivery(
          "powerplay",
          randomA
        )
      );

      const sequenceB = Array.from(
        { length: 100 },
        () => generateNormalDelivery(
          "powerplay",
          randomB
        )
      );

      expect(sequenceA).toEqual(
        sequenceB
      );
    });

    it.each<MatchPhase>([
      "powerplay",
      "middle",
      "death",
    ])(
      "generates valid outcomes in %s",
      (phase) => {
        const random =
          createSeededRandom(123);

        for (let i = 0; i < 1000; i++) {
          const delivery =
            generateNormalDelivery(
              phase,
              random
            );

          expect(
            isValidBatterRuns(
              delivery.batterRuns
            )
          ).toBe(true);

          expect(
            delivery.type
          ).toBe("normal");

          expect(
            delivery.extraRuns
          ).toBe(0);

          expect(
            delivery.wicket
          ).toBeNull();
        }
      }
    );
  });
});
