
import {
  describe,
  expect,
  it,
} from "vitest";

import {
  isDismissalAllowed,
  getFreeHitWicketFraction,
  getDeliveryWeights,
  isFreeHitOutcomeAllowed,
  createFreeHitWicketDelivery,
} from "../src/server/services/simulation/free-hit";

import {
  DELIVERY_WEIGHTS,
} from "../src/server/services/simulation/probabilities";

import type {
  MatchPhase,
} from "../src/server/services/simulation/probabilities";

import type {
  DismissalType,
} from "../src/server/types/cricket";

import {
  createNormalDelivery,
} from "../src/server/services/simulation/deliveries";

import {
  createWicketDelivery,
} from "../src/server/services/simulation/wickets";

import {
  createWideDelivery,
  createNoBallDelivery,
  createByeDelivery,
  createLegByeDelivery,
} from "../src/server/services/simulation/extras";

import {
  getNextFreeHitState,
} from "../src/server/services/cricket/delivery-accounting";

const PLAYER_ID = "hyh-01";

const phases: MatchPhase[] = [
  "powerplay",
  "middle",
  "death",
];

const dismissals: DismissalType[] = [
  "caught",
  "bowled",
  "lbw",
  "run-out",
  "stumped",
];

const prohibited: DismissalType[] = [
  "caught",
  "bowled",
  "lbw",
  "stumped",
];

describe("Free-hit restrictions", () => {
  describe("Dismissal permissions", () => {
    it.each(dismissals)(
      "allows %s on ordinary deliveries",
      (type) => {
        expect(
          isDismissalAllowed(type, false)
        ).toBe(true);
      }
    );

    it.each(prohibited)(
      "prohibits %s on free hits",
      (type) => {
        expect(
          isDismissalAllowed(type, true)
        ).toBe(false);
      }
    );

    it("allows run-outs on free hits", () => {
      expect(
        isDismissalAllowed(
          "run-out",
          true
        )
      ).toBe(true);
    });

    it("rejects unsupported dismissals", () => {
      expect(() =>
        isDismissalAllowed(
          "invalid" as DismissalType,
          true
        )
      ).toThrow(
        "Invalid dismissal type"
      );
    });
  });

  describe("Free-hit wicket fraction", () => {
    it("preserves the run-out fraction", () => {
      expect(
        getFreeHitWicketFraction()
      ).toBeCloseTo(0.07);
    });
  });

  describe("Ordinary delivery weights", () => {
    it.each(phases)(
      "preserves ordinary %s weights",
      (phase) => {
        expect(
          getDeliveryWeights(
            phase,
            false
          )
        ).toEqual(
          DELIVERY_WEIGHTS[phase]
        );
      }
    );
  });

  describe("Adjusted delivery weights", () => {
    it.each(phases)(
      "preserves total probability in %s",
      (phase) => {
        const weights =
          getDeliveryWeights(
            phase,
            true
          );

        const total = weights.reduce(
          (sum, option) =>
            sum + option.weight,
          0
        );

        expect(total).toBeCloseTo(100);
      }
    );

    it.each(phases)(
      "reduces wicket probability in %s",
      (phase) => {
        const original =
          DELIVERY_WEIGHTS[phase].find(
            option =>
              option.value === "wicket"
          )!.weight;

        const adjusted =
          getDeliveryWeights(
            phase,
            true
          ).find(
            option =>
              option.value === "wicket"
          )!.weight;

        expect(adjusted).toBeCloseTo(
          original * 0.07
        );
      }
    );

    it.each(phases)(
      "redistributes removed weight in %s",
      (phase) => {
        const original =
          DELIVERY_WEIGHTS[phase];

        const normal = original.find(
          option =>
            option.value === "normal"
        )!.weight;

        const wicket = original.find(
          option =>
            option.value === "wicket"
        )!.weight;

        const adjusted =
          getDeliveryWeights(
            phase,
            true
          ).find(
            option =>
              option.value === "normal"
          )!.weight;

        expect(adjusted).toBeCloseTo(
          normal + wicket * 0.93
        );
      }
    );

    it.each(phases)(
      "preserves extra probabilities in %s",
      (phase) => {
        const adjusted =
          getDeliveryWeights(
            phase,
            true
          );

        const extras = [
          "wide",
          "no-ball",
          "bye",
          "leg-bye",
        ];

        for (const type of extras) {
          expect(
            adjusted.find(
              option =>
                option.value === type
            )?.weight
          ).toBe(
            DELIVERY_WEIGHTS[phase].find(
              option =>
                option.value === type
            )?.weight
          );
        }
      }
    );

    it("does not mutate original weights", () => {
      const before = JSON.stringify(
        DELIVERY_WEIGHTS
      );

      for (const phase of phases) {
        getDeliveryWeights(
          phase,
          true
        );
      }

      expect(
        JSON.stringify(DELIVERY_WEIGHTS)
      ).toBe(before);
    });

    it("returns independent weight objects", () => {
      const first =
        getDeliveryWeights(
          "powerplay",
          false
        );

      first[0].weight = 0;

      const second =
        getDeliveryWeights(
          "powerplay",
          false
        );

      expect(
        second[0].weight
      ).toBe(91);
    });

    it("rejects invalid match phases", () => {
      expect(() =>
        getDeliveryWeights(
          "invalid" as MatchPhase,
          true
        )
      ).toThrow(
        "Invalid match phase"
      );
    });
  });

  describe("Free-hit outcome validation", () => {
    it.each(prohibited)(
      "rejects %s wicket outcomes",
      (type) => {
        expect(
          isFreeHitOutcomeAllowed(
            createWicketDelivery(
              PLAYER_ID,
              type
            ),
            true
          )
        ).toBe(false);
      }
    );

    it("allows run-out outcomes", () => {
      expect(
        isFreeHitOutcomeAllowed(
          createWicketDelivery(
            PLAYER_ID,
            "run-out"
          ),
          true
        )
      ).toBe(true);
    });

    it("allows ordinary wicket outcomes", () => {
      expect(
        isFreeHitOutcomeAllowed(
          createWicketDelivery(
            PLAYER_ID,
            "caught"
          ),
          false
        )
      ).toBe(true);
    });

    it("allows normal batting outcomes", () => {
      expect(
        isFreeHitOutcomeAllowed(
          createNormalDelivery(6),
          true
        )
      ).toBe(true);
    });

    it("allows wides", () => {
      expect(
        isFreeHitOutcomeAllowed(
          createWideDelivery(),
          true
        )
      ).toBe(true);
    });

    it("allows no-balls", () => {
      expect(
        isFreeHitOutcomeAllowed(
          createNoBallDelivery(4),
          true
        )
      ).toBe(true);
    });

    it("allows byes", () => {
      expect(
        isFreeHitOutcomeAllowed(
          createByeDelivery(2),
          true
        )
      ).toBe(true);
    });

    it("allows leg-byes", () => {
      expect(
        isFreeHitOutcomeAllowed(
          createLegByeDelivery(1),
          true
        )
      ).toBe(true);
    });
  });

  describe("Free-hit wicket generation", () => {
    it("creates a run-out delivery", () => {
      expect(
        createFreeHitWicketDelivery(
          PLAYER_ID
        )
      ).toEqual(
        createWicketDelivery(
          PLAYER_ID,
          "run-out"
        )
      );
    });

    it("does not credit the bowler", () => {
      expect(
        createFreeHitWicketDelivery(
          PLAYER_ID
        ).wicket?.creditedToBowler
      ).toBe(false);
    });

    it("preserves the striker ID", () => {
      expect(
        createFreeHitWicketDelivery(
          "mbt-02"
        ).wicket?.playerId
      ).toBe("mbt-02");
    });

    it("rejects missing striker IDs", () => {
      expect(() =>
        createFreeHitWicketDelivery("")
      ).toThrow();
    });
  });

  describe("Free-hit lifecycle integration", () => {
    it("carries a free hit through illegal deliveries", () => {
      let freeHit = false;

      freeHit = getNextFreeHitState(
        freeHit,
        createNoBallDelivery()
      );

      expect(freeHit).toBe(true);

      freeHit = getNextFreeHitState(
        freeHit,
        createWideDelivery()
      );

      expect(freeHit).toBe(true);

      freeHit = getNextFreeHitState(
        freeHit,
        createNoBallDelivery(4)
      );

      expect(freeHit).toBe(true);

      freeHit = getNextFreeHitState(
        freeHit,
        createNormalDelivery(6)
      );

      expect(freeHit).toBe(false);
    });

    it("expires after a legal run-out", () => {
      expect(
        getNextFreeHitState(
          true,
          createFreeHitWicketDelivery(
            PLAYER_ID
          )
        )
      ).toBe(false);
    });

    it("does not activate after ordinary wickets", () => {
      expect(
        getNextFreeHitState(
          false,
          createWicketDelivery(
            PLAYER_ID,
            "bowled"
          )
        )
      ).toBe(false);
    });
  });
});
