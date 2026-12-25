
import type { AIProvider } from "./ai-provider";

import type {
  AIRequest,
  AIResponse,
} from "../ai.types";

import {
  AIError,
} from "../ai.errors";
import {
  unitsToNeurons,
} from "../ai-budget.config";

import {
  isAIError,
} from "../ai.errors";
import type {
  AIReservationResult,
} from "../../../types/ai-budget";

import type {
  AITask,
} from "../ai.config";

export interface AIBudgetStore {
  reserve(
    task: AITask
  ): AIReservationResult |
    Promise<AIReservationResult>;

  reconcile(
    reservationId: string,
    actualNeurons: number | null
  ): boolean | Promise<boolean>;
}

export class BudgetedAIProvider
  implements AIProvider {
  readonly name: string;

  constructor(
    private readonly provider: AIProvider,
    private readonly budget: AIBudgetStore
  ) {
    this.name = provider.name;
  }


async generate(
  request: AIRequest
): Promise<AIResponse> {
  let reservation: AIReservationResult;

  try {
    reservation = await this.budget.reserve(
      request.task
    );
  } catch {
    throw new AIError(
      "PROVIDER_ERROR",
      "AI budget storage unavailable",
      false
    );
  }

  if (!reservation.allowed) {
    console.warn(JSON.stringify({
      event: "ai_budget_denied",
      task: request.task,
      reason: reservation.reason,
      resetAt: reservation.resetAt,
    }));

    throw new AIError(
      "QUOTA_EXCEEDED",
      "Daily AI budget exhausted",
      false
    );
  }

  let response: AIResponse;

  try {
    response =
      await this.provider.generate(request);
  } catch (error) {
    try {
      await this.budget.reconcile(
        reservation.reservationId,
        null
      );
    } catch {
      console.error(JSON.stringify({
        event: "ai_reconciliation_failed",
        task: request.task,
        usageKnown: false,
      }));
    }

    console.warn(JSON.stringify({
      event: "ai_inference_failed",
      task: request.task,
      provider: this.provider.name,
      errorCode: isAIError(error)
        ? error.code
        : "UNEXPECTED_ERROR",
      reservedNeurons: unitsToNeurons(
        reservation.reservedUnits
      ),
    }));

    throw error;
  }

  let reconciled = false;

  try {
    reconciled = await this.budget.reconcile(
      reservation.reservationId,
      response.usage.neurons
    );
  } catch {
    console.error(JSON.stringify({
      event: "ai_reconciliation_failed",
      task: request.task,
      usageKnown:
        response.usage.neurons !== null,
    }));
  }

  console.log(JSON.stringify({
    event: "ai_usage_accounted",

    task: request.task,
    provider: response.provider,
    model: response.model,

    inputTokens: response.usage.inputTokens,
    outputTokens: response.usage.outputTokens,

    actualNeurons: response.usage.neurons,

    reservedNeurons: unitsToNeurons(
      reservation.reservedUnits
    ),

    usageKnown:
      response.usage.neurons !== null,

    reconciled,

    durationMs: response.durationMs,
  }));

  return response;
}
  }