
import type {
  MatchState,
  BallEvent,
} from "../../types/cricket";

import { processDelivery } from "./delivery-processor";

export function recoverMatchState(
  checkpoint: MatchState,
  events: readonly BallEvent[]
): MatchState {
  let state = structuredClone(checkpoint);

  for (const storedEvent of events) {
    if (storedEvent.matchId !== state.id) {
      throw new Error("Recovery match ID mismatch");
    }

    if (storedEvent.cycle !== state.cycle) {
      throw new Error("Recovery cycle mismatch");
    }

    if (storedEvent.seq !== state.sequence + 1) {
      throw new Error("Recovery sequence gap");
    }

    if (state.status !== "live") {
      throw new Error("Cannot replay a completed match");
    }

    if (storedEvent.timestamp < state.updatedAt) {
      throw new Error("Recovery timestamp mismatch");
    }

    const { event, nextState } = processDelivery(
      state,
      storedEvent.outcome,
      storedEvent.timestamp
    );

    if (
      event.innings !== storedEvent.innings ||
      event.over !== storedEvent.over ||
      event.ball !== storedEvent.ball ||
      event.batterId !== storedEvent.batterId ||
      event.nonStrikerId !== storedEvent.nonStrikerId ||
      event.bowlerId !== storedEvent.bowlerId ||
      event.totalRuns !== storedEvent.totalRuns ||
      event.isLegal !== storedEvent.isLegal ||
      event.isFreeHit !== storedEvent.isFreeHit ||
      event.inningsCompleted !==
        storedEvent.inningsCompleted ||
      event.matchCompleted !==
        storedEvent.matchCompleted ||
      event.score.runs !== storedEvent.score.runs ||
      event.score.wickets !== storedEvent.score.wickets ||
      event.score.legalBalls !==
        storedEvent.score.legalBalls ||
      event.score.overs !== storedEvent.score.overs ||
      event.score.extras !== storedEvent.score.extras ||
      event.score.target !== storedEvent.score.target
    ) {
      throw new Error(
        `Recovery event mismatch at sequence ${storedEvent.seq}`
      );
    }

    state = nextState;
  }

  return state;
}
