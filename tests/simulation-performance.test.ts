
import { describe, expect, it } from "vitest";

import {
  createDemoMatch,
} from "../src/server/services/cricket/match";

import {
  createSimulationContext,
} from "../src/server/services/simulation/context";

import {
  createSeededRandom,
} from "../src/server/services/simulation/random";

import {
  runSimulation,
} from "../src/server/services/simulation/runner";

import {
  getAverageRuns,
  getSimulatedRunRate,
} from "../src/server/services/simulation/statistics";

describe("Simulation performance", () => {
  it("benchmarks 100,000 deliveries", () => {
    const context = createSimulationContext(
      createDemoMatch()
    );

    const count = 100_000;

    // Warm up the engine.
    runSimulation(
      context,
      1000,
      createSeededRandom(1)
    );

    const start = performance.now();

    const stats = runSimulation(
      context,
      count,
      createSeededRandom(42)
    );

    const elapsed = performance.now() - start;

    console.log({
      event: "simulation_benchmark",
      deliveries: count,
      durationMs: Number(elapsed.toFixed(2)),
      averageDeliveryMs: Number(
        (elapsed / count).toFixed(6)
      ),
      deliveriesPerSecond: Math.round(
        count * 1000 / elapsed
      ),
      totalRuns: stats.totalRuns,
      wickets: stats.wickets,
      extras: stats.extraRuns,
      averageRuns: Number(
        getAverageRuns(stats).toFixed(3)
      ),
      runRate: Number(
        getSimulatedRunRate(stats).toFixed(2)
      ),
    });

    expect(stats.deliveries).toBe(count);
    expect(Number.isFinite(elapsed)).toBe(true);
    expect(elapsed).toBeGreaterThan(0);
  }, 30_000);
});
