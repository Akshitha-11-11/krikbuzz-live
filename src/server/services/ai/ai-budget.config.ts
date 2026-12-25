
import type { AITask } from "./ai.config";

export const AI_BUDGET_CONFIG = Object.freeze({
  dailyProviderLimit: 10_000,

  dailyApplicationLimit: 8_000,

  safetyReserve: 2_000,

  utcDayMs: 86_400_000,

  // Store fractional neurons as integers.
  unitsPerNeuron: 1_000_000,
});

export const AI_TASK_BUDGETS:
  Readonly<Record<AITask, number>> =
  Object.freeze({
    commentary: 4_000,
    moderation: 1_500,
    ask: 2_000,
    summary: 500,
  });

// Provisional reservations, not measured
// maximum consumption guarantees.
export const AI_TASK_RESERVATIONS:
  Readonly<Record<AITask, number>> =
  Object.freeze({
    commentary: 2,
    moderation: 2,
    ask: 5,
    summary: 4,
  });

export function neuronsToUnits(
  neurons: number
): number {
  if (
    !Number.isFinite(neurons) ||
    neurons < 0
  ) {
    throw new Error(
      "Invalid neuron amount"
    );
  }

  const units = Math.ceil(
    neurons *
      AI_BUDGET_CONFIG.unitsPerNeuron
  );

  if (!Number.isSafeInteger(units)) {
    throw new Error(
      "Neuron amount exceeds safe range"
    );
  }

  return units;
}

export function unitsToNeurons(
  units: number
): number {
  if (
    !Number.isSafeInteger(units) ||
    units < 0
  ) {
    throw new Error(
      "Invalid neuron units"
    );
  }

  return (
    units /
    AI_BUDGET_CONFIG.unitsPerNeuron
  );
}

export function getAIBudgetDayStart(
  now: number = Date.now()
): number {
  if (
    !Number.isSafeInteger(now) ||
    now < 0
  ) {
    throw new Error(
      "Invalid AI budget timestamp"
    );
  }

  return Math.floor(
    now / AI_BUDGET_CONFIG.utcDayMs
  ) * AI_BUDGET_CONFIG.utcDayMs;
}

export function getAIBudgetResetAt(
  now: number = Date.now()
): number {
  return (
    getAIBudgetDayStart(now) +
    AI_BUDGET_CONFIG.utcDayMs
  );
}
