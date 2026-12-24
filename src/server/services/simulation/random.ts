
export type RandomSource = () => number;

export interface WeightedOption<T> {
  value: T;
  weight: number;
}

// Production random number generator.

export const systemRandom: RandomSource =
  () => Math.random();

// Validate the output of a random source.

export function randomUnit(
  random: RandomSource = systemRandom
): number {
  const value = random();

  if (
    !Number.isFinite(value) ||
    value < 0 ||
    value >= 1
  ) {
    throw new Error(
      "Random source must return a value in [0, 1)"
    );
  }

  return value;
}

// Generate an integer within an inclusive range.

export function randomInteger(
  min: number,
  max: number,
  random: RandomSource = systemRandom
): number {
  if (
    !Number.isSafeInteger(min) ||
    !Number.isSafeInteger(max) ||
    min > max
  ) {
    throw new Error("Invalid integer range");
  }

  const range = max - min + 1;

  if (!Number.isSafeInteger(range)) {
    throw new Error("Integer range is too large");
  }

  return Math.floor(
    randomUnit(random) * range
  ) + min;
}

// Determine whether an event occurs.

export function chance(
  probability: number,
  random: RandomSource = systemRandom
): boolean {
  if (
    !Number.isFinite(probability) ||
    probability < 0 ||
    probability > 1
  ) {
    throw new Error("Invalid probability");
  }

  return randomUnit(random) < probability;
}

// Select an item uniformly from an array.

export function pickRandom<T>(
  items: readonly T[],
  random: RandomSource = systemRandom
): T {
  if (items.length === 0) {
    throw new Error(
      "Cannot select from an empty array"
    );
  }

  const index = randomInteger(
    0,
    items.length - 1,
    random
  );

  return items[index];
}

// Select an item according to its weight.

export function weightedChoice<T>(
  options: readonly WeightedOption<T>[],
  random: RandomSource = systemRandom
): T {
  if (options.length === 0) {
    throw new Error(
      "Weighted options cannot be empty"
    );
  }

  let totalWeight = 0;

  for (const option of options) {
    if (
      !Number.isFinite(option.weight) ||
      option.weight < 0
    ) {
      throw new Error("Invalid option weight");
    }

    totalWeight += option.weight;
  }

  if (
    !Number.isFinite(totalWeight) ||
    totalWeight <= 0
  ) {
    throw new Error(
      "Total weight must be positive and finite"
    );
  }

  const threshold =
    randomUnit(random) * totalWeight;

  let cumulative = 0;

  for (const option of options) {
    cumulative += option.weight;

    if (threshold < cumulative) {
      return option.value;
    }
  }

  // Protect against floating-point rounding.

  for (let i = options.length - 1; i >= 0; i--) {
    if (options[i].weight > 0) {
      return options[i].value;
    }
  }

  throw new Error("Weighted selection failed");
}

// Deterministic seeded random generator.
// Mulberry32 algorithm.

export function createSeededRandom(
  seed: number
): RandomSource {
  if (
    !Number.isSafeInteger(seed) ||
    seed < 0 ||
    seed > 0xffffffff
  ) {
    throw new Error("Invalid random seed");
  }

  let state = seed >>> 0;

  return () => {
    state = (state + 0x6d2b79f5) >>> 0;

    let value = state;

    value = Math.imul(
      value ^ (value >>> 15),
      value | 1
    );

    value ^= value + Math.imul(
      value ^ (value >>> 7),
      value | 61
    );

    return (
      (value ^ (value >>> 14)) >>> 0
    ) / 4294967296;
  };
}
