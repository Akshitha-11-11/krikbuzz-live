
import {
  getOfflineDatabase
} from "./database";

import type {
  OfflineMatchSnapshot
} from "./database";

import type {
  MatchState,
  StoredBallEvent
} from "@/types/cricket";

export async function saveOfflineSnapshot(
  match: MatchState,
  balls: StoredBallEvent[],
  liteMode = false
): Promise<void> {
  const db = await getOfflineDatabase();

  const snapshot: OfflineMatchSnapshot = {
    matchId: match.id,
    match,
    balls: balls
      .filter(
        (ball) =>
          ball.matchId === match.id &&
          ball.seq <= match.sequence
      )
      .slice(liteMode ? -30 : -120),
    savedAt: Date.now()
  };

  const transaction = db.transaction(
    "snapshots",
    "readwrite"
  );

  const existing = await transaction.store.get(
    match.id
  );

  if (
    !existing ||
    existing.match.sequence <= match.sequence
  ) {
    await transaction.store.put(snapshot);
  }

  await transaction.done;
}

export async function loadOfflineSnapshot(
  matchId: string
): Promise<OfflineMatchSnapshot | null> {
  const db = await getOfflineDatabase();

  return (
    await db.get("snapshots", matchId)
  ) ?? null;
}

export async function clearOfflineSnapshots():
  Promise<void> {
  const db = await getOfflineDatabase();

  await db.clear("snapshots");
}
