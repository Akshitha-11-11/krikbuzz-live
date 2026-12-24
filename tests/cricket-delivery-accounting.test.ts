
import {
  describe,
  expect,
  it,
} from "vitest";

import {
  getBowlerRunsConceded,
  countsAsBallFaced,
  getStrikeRotationRuns,
  shouldRotateStrike,
  getNextFreeHitState,
} from "../src/server/services/cricket/delivery-accounting";

import {
  createNormalDelivery,
} from "../src/server/services/simulation/deliveries";

import {
  createWideDelivery,
  createNoBallDelivery,
  createByeDelivery,
  createLegByeDelivery,
} from "../src/server/services/simulation/extras";

describe("Delivery accounting", () => {
  describe("Bowler runs conceded", () => {
    it("charges normal batting runs", () => {
      expect(
        getBowlerRunsConceded(
          createNormalDelivery(4)
        )
      ).toBe(4);
    });

    it("charges wides", () => {
      expect(
        getBowlerRunsConceded(
          createWideDelivery()
        )
      ).toBe(1);
    });

    it("charges no-ball penalties", () => {
      expect(
        getBowlerRunsConceded(
          createNoBallDelivery()
        )
      ).toBe(1);
    });

    it("charges no-ball batter runs", () => {
      expect(
        getBowlerRunsConceded(
          createNoBallDelivery(6)
        )
      ).toBe(7);
    });

    it("does not charge byes", () => {
      expect(
        getBowlerRunsConceded(
          createByeDelivery(4)
        )
      ).toBe(0);
    });

    it("does not charge leg-byes", () => {
      expect(
        getBowlerRunsConceded(
          createLegByeDelivery(4)
        )
      ).toBe(0);
    });
  });

  describe("Balls faced", () => {
    it("counts normal deliveries", () => {
      expect(
        countsAsBallFaced(
          createNormalDelivery(0)
        )
      ).toBe(true);
    });

    it("does not count wides", () => {
      expect(
        countsAsBallFaced(
          createWideDelivery()
        )
      ).toBe(false);
    });

    it("counts no-balls", () => {
      expect(
        countsAsBallFaced(
          createNoBallDelivery()
        )
      ).toBe(true);
    });

    it("counts byes", () => {
      expect(
        countsAsBallFaced(
          createByeDelivery(1)
        )
      ).toBe(true);
    });

    it("counts leg-byes", () => {
      expect(
        countsAsBallFaced(
          createLegByeDelivery(1)
        )
      ).toBe(true);
    });
  });

  describe("Strike rotation runs", () => {
    it("uses normal batter runs", () => {
      expect(
        getStrikeRotationRuns(
          createNormalDelivery(3)
        )
      ).toBe(3);
    });

    it("excludes the wide penalty", () => {
      expect(
        getStrikeRotationRuns(
          createWideDelivery()
        )
      ).toBe(0);
    });

    it("excludes the no-ball penalty", () => {
      expect(
        getStrikeRotationRuns(
          createNoBallDelivery(2)
        )
      ).toBe(2);
    });

    it("uses bye runs", () => {
      expect(
        getStrikeRotationRuns(
          createByeDelivery(3)
        )
      ).toBe(3);
    });

    it("uses leg-bye runs", () => {
      expect(
        getStrikeRotationRuns(
          createLegByeDelivery(2)
        )
      ).toBe(2);
    });
  });

  describe("Strike rotation decisions", () => {
    it.each([1, 3])(
      "rotates strike for %i runs",
      (runs) => {
        expect(
          shouldRotateStrike(
            createNormalDelivery(runs)
          )
        ).toBe(true);
      }
    );

    it.each([0, 2, 4, 6])(
      "retains strike for %i runs",
      (runs) => {
        expect(
          shouldRotateStrike(
            createNormalDelivery(runs)
          )
        ).toBe(false);
      }
    );

    it("retains strike on a wide", () => {
      expect(
        shouldRotateStrike(
          createWideDelivery()
        )
      ).toBe(false);
    });

    it("retains strike on a penalty-only no-ball", () => {
      expect(
        shouldRotateStrike(
          createNoBallDelivery()
        )
      ).toBe(false);
    });

    it("rotates strike on a no-ball single", () => {
      expect(
        shouldRotateStrike(
          createNoBallDelivery(1)
        )
      ).toBe(true);
    });

    it("retains strike on a no-ball double", () => {
      expect(
        shouldRotateStrike(
          createNoBallDelivery(2)
        )
      ).toBe(false);
    });

    it("rotates strike for odd bye runs", () => {
      expect(
        shouldRotateStrike(
          createByeDelivery(3)
        )
      ).toBe(true);
    });

    it("retains strike for even leg-bye runs", () => {
      expect(
        shouldRotateStrike(
          createLegByeDelivery(2)
        )
      ).toBe(false);
    });
  });

  describe("Free-hit state", () => {
    it("activates after a no-ball", () => {
      expect(
        getNextFreeHitState(
          false,
          createNoBallDelivery()
        )
      ).toBe(true);
    });

    it("remains active after another no-ball", () => {
      expect(
        getNextFreeHitState(
          true,
          createNoBallDelivery()
        )
      ).toBe(true);
    });

    it("remains active after a wide", () => {
      expect(
        getNextFreeHitState(
          true,
          createWideDelivery()
        )
      ).toBe(true);
    });

    it("does not activate after an ordinary wide", () => {
      expect(
        getNextFreeHitState(
          false,
          createWideDelivery()
        )
      ).toBe(false);
    });

    it("expires after a normal legal delivery", () => {
      expect(
        getNextFreeHitState(
          true,
          createNormalDelivery(4)
        )
      ).toBe(false);
    });

    it("expires after a bye", () => {
      expect(
        getNextFreeHitState(
          true,
          createByeDelivery(1)
        )
      ).toBe(false);
    });

    it("expires after a leg-bye", () => {
      expect(
        getNextFreeHitState(
          true,
          createLegByeDelivery(1)
        )
      ).toBe(false);
    });

    it("remains inactive after a normal delivery", () => {
      expect(
        getNextFreeHitState(
          false,
          createNormalDelivery(0)
        )
      ).toBe(false);
    });
  });
});
