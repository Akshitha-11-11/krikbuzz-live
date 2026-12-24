
import {
  describe,
  expect,
  it,
} from "vitest";

import {
  isValidDismissalType,
  isBowlerCreditedDismissal,
  createWicket,
  createWicketDelivery,
  generateDismissalType,
  generateWicketDelivery,
} from "../src/server/services/simulation/wickets";

import type {
  DismissalType,
} from "../src/server/types/cricket";

import {
  createSeededRandom,
} from "../src/server/services/simulation/random";

import {
  isLegalDelivery,
  getTotalRuns,
} from "../src/server/services/cricket/scoring";

import {
  getBowlerRunsConceded,
  countsAsBallFaced,
  shouldRotateStrike,
} from "../src/server/services/cricket/delivery-accounting";

const PLAYER_ID = "hyh-01";

const dismissals: DismissalType[] = [
  "caught",
  "bowled",
  "lbw",
  "run-out",
  "stumped",
];

describe("Wicket generation", () => {
  describe("Dismissal validation", () => {
    it.each(dismissals)(
      "accepts %s dismissals",
      (type) => {
        expect(
          isValidDismissalType(type)
        ).toBe(true);
      }
    );

    it.each([
      "",
      "invalid",
      "retired-hurt",
      "hit-wicket",
      "Caught",
    ])(
      "rejects unsupported dismissal: %s",
      (type) => {
        expect(
          isValidDismissalType(type)
        ).toBe(false);
      }
    );
  });

  describe("Bowler wicket attribution", () => {
    it.each<DismissalType>([
      "caught",
      "bowled",
      "lbw",
      "stumped",
    ])(
      "credits the bowler for %s",
      (type) => {
        expect(
          isBowlerCreditedDismissal(type)
        ).toBe(true);
      }
    );

    it("does not credit run-outs", () => {
      expect(
        isBowlerCreditedDismissal(
          "run-out"
        )
      ).toBe(false);
    });

    it("rejects invalid dismissals", () => {
      expect(() =>
        isBowlerCreditedDismissal(
          "invalid" as DismissalType
        )
      ).toThrow(
        "Invalid dismissal type"
      );
    });
  });

  describe("Wicket creation", () => {
    it.each(dismissals)(
      "creates a %s wicket",
      (type) => {
        expect(
          createWicket(
            PLAYER_ID,
            type
          )
        ).toEqual({
          playerId: PLAYER_ID,
          type,
          creditedToBowler:
            type !== "run-out",
        });
      }
    );

    it("rejects an empty player ID", () => {
      expect(() =>
        createWicket("", "caught")
      ).toThrow(
        "Dismissed player ID is required"
      );
    });

    it("rejects whitespace player IDs", () => {
      expect(() =>
        createWicket("   ", "caught")
      ).toThrow(
        "Dismissed player ID is required"
      );
    });

    it("rejects invalid dismissal types", () => {
      expect(() =>
        createWicket(
          PLAYER_ID,
          "invalid" as DismissalType
        )
      ).toThrow(
        "Invalid dismissal type"
      );
    });

    it("returns independent wicket objects", () => {
      const first = createWicket(
        PLAYER_ID,
        "caught"
      );

      const second = createWicket(
        PLAYER_ID,
        "caught"
      );

      first.type = "bowled";

      expect(
        second.type
      ).toBe("caught");
    });
  });

  describe("Wicket delivery creation", () => {
    it.each(dismissals)(
      "creates a legal %s delivery",
      (type) => {
        const delivery =
          createWicketDelivery(
            PLAYER_ID,
            type
          );

        expect(delivery).toEqual({
          type: "normal",
          batterRuns: 0,
          extraRuns: 0,
          wicket: {
            playerId: PLAYER_ID,
            type,
            creditedToBowler:
              type !== "run-out",
          },
        });
      }
    );

    it("rejects missing player IDs", () => {
      expect(() =>
        createWicketDelivery(
          "",
          "bowled"
        )
      ).toThrow();
    });
  });

  describe("Weighted dismissal generation", () => {
    it("generates caught dismissals", () => {
      expect(
        generateDismissalType(
          () => 0.20
        )
      ).toBe("caught");
    });

    it("generates bowled dismissals", () => {
      expect(
        generateDismissalType(
          () => 0.60
        )
      ).toBe("bowled");
    });

    it("generates LBW dismissals", () => {
      expect(
        generateDismissalType(
          () => 0.85
        )
      ).toBe("lbw");
    });

    it("generates run-outs", () => {
      expect(
        generateDismissalType(
          () => 0.95
        )
      ).toBe("run-out");
    });

    it("generates stumped dismissals", () => {
      expect(
        generateDismissalType(
          () => 0.99
        )
      ).toBe("stumped");
    });

    it("rejects invalid random values", () => {
      expect(() =>
        generateDismissalType(
          () => 1
        )
      ).toThrow();
    });
  });

  describe("Wicket generator integration", () => {
    it("generates a complete wicket delivery", () => {
      expect(
        generateWicketDelivery(
          PLAYER_ID,
          () => 0
        )
      ).toEqual(
        createWicketDelivery(
          PLAYER_ID,
          "caught"
        )
      );
    });

    it("generates a run-out without bowler credit", () => {
      const delivery =
        generateWicketDelivery(
          PLAYER_ID,
          () => 0.95
        );

      expect(
        delivery.wicket?.type
      ).toBe("run-out");

      expect(
        delivery.wicket?.creditedToBowler
      ).toBe(false);
    });

    it("preserves the dismissed player ID", () => {
      const delivery =
        generateWicketDelivery(
          "mbt-05",
          () => 0.60
        );

      expect(
        delivery.wicket?.playerId
      ).toBe("mbt-05");
    });
  });

  describe("Scoring integration", () => {
    const delivery =
      createWicketDelivery(
        PLAYER_ID,
        "bowled"
      );

    it("counts as a legal delivery", () => {
      expect(
        isLegalDelivery(
          delivery.type
        )
      ).toBe(true);
    });

    it("does not add team runs", () => {
      expect(
        getTotalRuns(delivery)
      ).toBe(0);
    });

    it("does not add bowler runs conceded", () => {
      expect(
        getBowlerRunsConceded(delivery)
      ).toBe(0);
    });

    it("counts as a ball faced", () => {
      expect(
        countsAsBallFaced(delivery)
      ).toBe(true);
    });

    it("does not rotate strike through runs", () => {
      expect(
        shouldRotateStrike(delivery)
      ).toBe(false);
    });
  });

  describe("Deterministic simulations", () => {
    it("reproduces wicket sequences", () => {
      const randomA =
        createSeededRandom(42);

      const randomB =
        createSeededRandom(42);

      const sequenceA = Array.from(
        { length: 100 },
        () => generateWicketDelivery(
          PLAYER_ID,
          randomA
        )
      );

      const sequenceB = Array.from(
        { length: 100 },
        () => generateWicketDelivery(
          PLAYER_ID,
          randomB
        )
      );

      expect(sequenceA).toEqual(
        sequenceB
      );
    });

    it("generates valid wicket outcomes", () => {
      const random =
        createSeededRandom(123);

      for (let i = 0; i < 1000; i++) {
        const delivery =
          generateWicketDelivery(
            PLAYER_ID,
            random
          );

        expect(
          delivery.wicket
        ).not.toBeNull();

        expect(
          dismissals
        ).toContain(
          delivery.wicket?.type
        );

        expect(
          delivery.batterRuns
        ).toBe(0);

        expect(
          delivery.extraRuns
        ).toBe(0);

        expect(
          delivery.wicket?.creditedToBowler
        ).toBe(
          delivery.wicket?.type !== "run-out"
        );
      }
    });

    it("generates all supported dismissal types", () => {
      const random =
        createSeededRandom(42);

      const observed =
        new Set<DismissalType>();

      for (let i = 0; i < 1000; i++) {
        observed.add(
          generateDismissalType(random)
        );
      }

      expect(observed.size).toBe(5);
    });
  });
});
