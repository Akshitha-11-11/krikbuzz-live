
import {
  describe,
  expect,
  it,
} from "vitest";

import {
  isValidExtraRuns,
  createWideDelivery,
  createNoBallDelivery,
  createByeDelivery,
  createLegByeDelivery,
  generateNoBallDelivery,
  generateByeDelivery,
  generateLegByeDelivery,
  generateExtraDelivery,
} from "../src/server/services/simulation/extras";

import type {
  ExtraDeliveryType,
} from "../src/server/services/simulation/extras";

import {
  isLegalDelivery,
  getTotalRuns,
} from "../src/server/services/cricket/scoring";

import {
  createSeededRandom,
} from "../src/server/services/simulation/random";

describe("Extra delivery generation", () => {
  describe("Extra run validation", () => {
    it.each([1, 2, 3, 4])(
      "accepts %i extra runs",
      (runs) => {
        expect(
          isValidExtraRuns(runs)
        ).toBe(true);
      }
    );

    it.each([
      -1,
      0,
      5,
      1.5,
      NaN,
      Infinity,
    ])(
      "rejects invalid extras: %s",
      (runs) => {
        expect(
          isValidExtraRuns(runs)
        ).toBe(false);
      }
    );
  });

  describe("Wide deliveries", () => {
    it("creates a wide", () => {
      expect(
        createWideDelivery()
      ).toEqual({
        type: "wide",
        batterRuns: 0,
        extraRuns: 1,
        wicket: null,
      });
    });

    it("does not count as a legal ball", () => {
      expect(
        isLegalDelivery(
          createWideDelivery().type
        )
      ).toBe(false);
    });

    it("adds one team run", () => {
      expect(
        getTotalRuns(
          createWideDelivery()
        )
      ).toBe(1);
    });
  });

  describe("No-ball deliveries", () => {
    it.each([0, 1, 2, 3, 4, 6])(
      "creates a no-ball with %i batter runs",
      (runs) => {
        expect(
          createNoBallDelivery(runs)
        ).toEqual({
          type: "no-ball",
          batterRuns: runs,
          extraRuns: 1,
          wicket: null,
        });
      }
    );

    it("defaults to zero batter runs", () => {
      expect(
        createNoBallDelivery().batterRuns
      ).toBe(0);
    });

    it("rejects invalid batter runs", () => {
      expect(() =>
        createNoBallDelivery(5)
      ).toThrow("Invalid batter runs");
    });

    it("does not count as a legal ball", () => {
      expect(
        isLegalDelivery(
          createNoBallDelivery().type
        )
      ).toBe(false);
    });

    it("adds batter runs and penalty", () => {
      expect(
        getTotalRuns(
          createNoBallDelivery(6)
        )
      ).toBe(7);
    });
  });

  describe("Bye deliveries", () => {
    it.each([1, 2, 3, 4])(
      "creates %i bye runs",
      (runs) => {
        expect(
          createByeDelivery(runs)
        ).toEqual({
          type: "bye",
          batterRuns: 0,
          extraRuns: runs,
          wicket: null,
        });
      }
    );

    it("rejects invalid bye runs", () => {
      expect(() =>
        createByeDelivery(0)
      ).toThrow("Invalid extra runs");
    });

    it("counts as a legal delivery", () => {
      expect(
        isLegalDelivery(
          createByeDelivery(1).type
        )
      ).toBe(true);
    });
  });

  describe("Leg-bye deliveries", () => {
    it.each([1, 2, 3, 4])(
      "creates %i leg-bye runs",
      (runs) => {
        expect(
          createLegByeDelivery(runs)
        ).toEqual({
          type: "leg-bye",
          batterRuns: 0,
          extraRuns: runs,
          wicket: null,
        });
      }
    );

    it("rejects invalid leg-bye runs", () => {
      expect(() =>
        createLegByeDelivery(5)
      ).toThrow("Invalid extra runs");
    });

    it("counts as a legal delivery", () => {
      expect(
        isLegalDelivery(
          createLegByeDelivery(1).type
        )
      ).toBe(true);
    });
  });

  describe("Weighted generation", () => {
    it("generates a penalty-only no-ball", () => {
      expect(
        generateNoBallDelivery(() => 0)
      ).toEqual(
        createNoBallDelivery(0)
      );
    });

    it("generates a no-ball with six runs", () => {
      expect(
        generateNoBallDelivery(() => 0.99)
      ).toEqual(
        createNoBallDelivery(6)
      );
    });

    it("generates one bye", () => {
      expect(
        generateByeDelivery(() => 0)
      ).toEqual(
        createByeDelivery(1)
      );
    });

    it("generates four byes", () => {
      expect(
        generateByeDelivery(() => 0.99)
      ).toEqual(
        createByeDelivery(4)
      );
    });

    it("generates one leg-bye", () => {
      expect(
        generateLegByeDelivery(() => 0)
      ).toEqual(
        createLegByeDelivery(1)
      );
    });

    it("generates four leg-byes", () => {
      expect(
        generateLegByeDelivery(() => 0.99)
      ).toEqual(
        createLegByeDelivery(4)
      );
    });
  });

  describe("Unified extras generator", () => {
    it.each<ExtraDeliveryType>([
      "wide",
      "no-ball",
      "bye",
      "leg-bye",
    ])(
      "generates %s deliveries",
      (type) => {
        expect(
          generateExtraDelivery(
            type,
            () => 0
          ).type
        ).toBe(type);
      }
    );

    it("rejects unsupported types", () => {
      expect(() =>
        generateExtraDelivery(
          "normal" as ExtraDeliveryType
        )
      ).toThrow(
        "Invalid extra delivery type"
      );
    });

    it("does not consume randomness for a wide", () => {
      const random = () => {
        throw new Error(
          "Unexpected random call"
        );
      };

      expect(
        generateExtraDelivery(
          "wide",
          random
        )
      ).toEqual(
        createWideDelivery()
      );
    });
  });

  describe("Deterministic simulations", () => {
    it("generates valid no-ball outcomes", () => {
      const random =
        createSeededRandom(42);

      for (let i = 0; i < 1000; i++) {
        const outcome =
          generateNoBallDelivery(random);

        expect(
          outcome.extraRuns
        ).toBe(1);

        expect(
          [0, 1, 2, 3, 4, 6]
        ).toContain(
          outcome.batterRuns
        );

        expect(
          outcome.wicket
        ).toBeNull();
      }
    });

    it("generates valid bye outcomes", () => {
      const random =
        createSeededRandom(42);

      for (let i = 0; i < 1000; i++) {
        const outcome =
          generateByeDelivery(random);

        expect(
          isValidExtraRuns(
            outcome.extraRuns
          )
        ).toBe(true);

        expect(
          outcome.batterRuns
        ).toBe(0);
      }
    });

    it("generates valid leg-bye outcomes", () => {
      const random =
        createSeededRandom(42);

      for (let i = 0; i < 1000; i++) {
        const outcome =
          generateLegByeDelivery(random);

        expect(
          isValidExtraRuns(
            outcome.extraRuns
          )
        ).toBe(true);

        expect(
          outcome.batterRuns
        ).toBe(0);
      }
    });
  });
});
