import type {
  MatchState,
} from "../../../server/types/cricket";

import type {
  StoredBallEvent,
} from "../../../server/types/match-record";

import {
  createDemoMatch,
} from "../../../server/services/cricket/match";

import {
  recoverMatchState,
} from "../../../server/services/cricket/state-recovery";

export type LiveDeliveryResult =
  | {
      status: "applied";
      match: MatchState;
      cycleChanged: boolean;
    }
  | {
      status: "duplicate";
      match: MatchState;
    }
  | {
      status: "gap";
      expectedSequence: number;
      receivedSequence: number;
    }
  | {
      status: "invalid";
      reason: string;
    };

export function applyLiveDelivery(
  match: MatchState,
  delivery: StoredBallEvent
): LiveDeliveryResult {
  if (delivery.matchId !== match.id) {
    return {
      status: "invalid",
      reason: "Match ID mismatch",
    };
  }

  if (
    !Number.isSafeInteger(delivery.seq) ||
    delivery.seq < 1
  ) {
    return {
      status: "invalid",
      reason: "Invalid delivery sequence",
    };
  }

  if (delivery.seq <= match.sequence) {
    return {
      status: "duplicate",
      match,
    };
  }

  if (delivery.seq !== match.sequence + 1) {
    return {
      status: "gap",
      expectedSequence: match.sequence + 1,
      receivedSequence: delivery.seq,
    };
  }

  try {
    let baseMatch = match;
    let cycleChanged = false;

    if (delivery.cycle !== match.cycle) {
      if (
        match.status !== "completed" ||
        delivery.cycle !== match.cycle + 1 ||
        delivery.innings !== 1 ||
        delivery.over !== 1 ||
        delivery.ball !== 1
      ) {
        return {
          status: "invalid",
          reason: "Unexpected match cycle transition",
        };
      }

      baseMatch = createDemoMatch({
        id: match.id,
        cycle: delivery.cycle,
        sequence: match.sequence,
        config: match.config,
        now: delivery.timestamp,
      });

      cycleChanged = true;
    }

    const nextMatch = recoverMatchState(
      baseMatch,
      [delivery]
    );

    return {
      status: "applied",
      match: nextMatch,
      cycleChanged,
    };
  } catch (error) {
    return {
      status: "invalid",
      reason:
        error instanceof Error
          ? error.message
          : "Unable to apply delivery",
    };
  }
}