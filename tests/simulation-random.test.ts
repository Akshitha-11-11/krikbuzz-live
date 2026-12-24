
import {
  describe,
  expect,
  it,
} from "vitest";

import {
  systemRandom,
  randomUnit,
  randomInteger,
  chance,
  pickRandom,
  weightedChoice,
  createSeededRandom,
} from "../src/server/services/simulation/random";

describe("Random utilities", () => {
  describe("randomUnit", () => {
    it("accepts zero", () => {
      expect(randomUnit(() => 0)).toBe(0);
    });

    it("accepts values below one", () => {
      expect(
        randomUnit(() => 0.999)
      ).toBe(0.999);
    });

    it("rejects negative values", () => {
      expect(() =>
        randomUnit(() => -0.1)
      ).toThrow();
    });

    it("rejects one", () => {
      expect(() =>
        randomUnit(() => 1)
      ).toThrow();
    });

    it("rejects NaN", () => {
      expect(() =>
        randomUnit(() => NaN)
      ).toThrow();
    });

    it("generates valid system randomness", () => {
      for (let i = 0; i < 100; i++) {
        const value = systemRandom();

        expect(value).toBeGreaterThanOrEqual(0);
        expect(value).toBeLessThan(1);
      }
    });
  });

  describe("randomInteger", () => {
    it("includes the minimum", () => {
      expect(
        randomInteger(1, 6, () => 0)
      ).toBe(1);
    });

    it("includes the maximum", () => {
      expect(
        randomInteger(1, 6, () => 0.999)
      ).toBe(6);
    });

    it("supports equal boundaries", () => {
      expect(
        randomInteger(5, 5, () => 0.5)
      ).toBe(5);
    });

    it("supports negative integers", () => {
      expect(
        randomInteger(-5, -1, () => 0)
      ).toBe(-5);
    });

    it("rejects reversed ranges", () => {
      expect(() =>
        randomInteger(6, 1)
      ).toThrow();
    });

    it("rejects decimal boundaries", () => {
      expect(() =>
        randomInteger(1.5, 6)
      ).toThrow();
    });
  });

  describe("chance", () => {
    it("returns true below the probability", () => {
      expect(
        chance(0.05, () => 0.02)
      ).toBe(true);
    });

    it("returns false above the probability", () => {
      expect(
        chance(0.05, () => 0.8)
      ).toBe(false);
    });

    it("returns false at the boundary", () => {
      expect(
        chance(0.5, () => 0.5)
      ).toBe(false);
    });

    it("never succeeds at probability zero", () => {
      expect(
        chance(0, () => 0)
      ).toBe(false);
    });

    it("always succeeds at probability one", () => {
      expect(
        chance(1, () => 0.999)
      ).toBe(true);
    });

    it("rejects invalid probabilities", () => {
      expect(() => chance(-0.1)).toThrow();
      expect(() => chance(1.1)).toThrow();
      expect(() => chance(NaN)).toThrow();
    });
  });

  describe("pickRandom", () => {
    const items = ["bowled", "caught", "lbw"];

    it("selects the first item", () => {
      expect(
        pickRandom(items, () => 0)
      ).toBe("bowled");
    });

    it("selects the last item", () => {
      expect(
        pickRandom(items, () => 0.999)
      ).toBe("lbw");
    });

    it("rejects empty arrays", () => {
      expect(() =>
        pickRandom([])
      ).toThrow();
    });
  });

  describe("weightedChoice", () => {
    const options = [
      { value: 0, weight: 40 },
      { value: 1, weight: 35 },
      { value: 4, weight: 20 },
      { value: 6, weight: 5 },
    ];

    it("selects the first weighted outcome", () => {
      expect(
        weightedChoice(options, () => 0)
      ).toBe(0);
    });

    it("selects a middle weighted outcome", () => {
      expect(
        weightedChoice(options, () => 0.85)
      ).toBe(4);
    });

    it("selects the final weighted outcome", () => {
      expect(
        weightedChoice(options, () => 0.999)
      ).toBe(6);
    });

    it("handles exact boundaries", () => {
      expect(
        weightedChoice(options, () => 0.4)
      ).toBe(1);
    });

    it("ignores zero-weight outcomes", () => {
      expect(
        weightedChoice(
          [
            { value: "excluded", weight: 0 },
            { value: "included", weight: 10 },
          ],
          () => 0
        )
      ).toBe("included");
    });

    it("supports weights not totaling 100", () => {
      expect(
        weightedChoice(
          [
            { value: "A", weight: 1 },
            { value: "B", weight: 3 },
          ],
          () => 0.5
        )
      ).toBe("B");
    });

    it("rejects empty weighted options", () => {
      expect(() =>
        weightedChoice([])
      ).toThrow();
    });

    it("rejects negative weights", () => {
      expect(() =>
        weightedChoice([
          { value: 1, weight: -1 },
        ])
      ).toThrow();
    });

    it("rejects zero total weight", () => {
      expect(() =>
        weightedChoice([
          { value: 1, weight: 0 },
        ])
      ).toThrow();
    });

    it("rejects non-finite weights", () => {
      expect(() =>
        weightedChoice([
          { value: 1, weight: Infinity },
        ])
      ).toThrow();
    });
  });

  describe("createSeededRandom", () => {
    it("reproduces the same random sequence", () => {
      const first = createSeededRandom(42);
      const second = createSeededRandom(42);

      for (let i = 0; i < 100; i++) {
        expect(first()).toBe(second());
      }
    });

    it("produces different sequences for different seeds", () => {
      const first = createSeededRandom(42);
      const second = createSeededRandom(99);

      const sequenceA = Array.from(
        { length: 10 },
        () => first()
      );

      const sequenceB = Array.from(
        { length: 10 },
        () => second()
      );

      expect(sequenceA).not.toEqual(sequenceB);
    });

    it("generates values within the valid range", () => {
      const random = createSeededRandom(123);

      for (let i = 0; i < 1000; i++) {
        const value = random();

        expect(value).toBeGreaterThanOrEqual(0);
        expect(value).toBeLessThan(1);
      }
    });

    it("supports a seed of zero", () => {
      const random = createSeededRandom(0);

      expect(
        Number.isFinite(random())
      ).toBe(true);
    });

    it("rejects invalid seeds", () => {
      expect(() =>
        createSeededRandom(-1)
      ).toThrow();

      expect(() =>
        createSeededRandom(1.5)
      ).toThrow();

      expect(() =>
        createSeededRandom(0x100000000)
      ).toThrow();
    });
  });
});
