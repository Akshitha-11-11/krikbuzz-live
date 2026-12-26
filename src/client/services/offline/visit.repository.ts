
import { getOfflineDatabase } from "./database";

export interface MatchVisit {
  matchId: string;
  sequence: number;
  cycle: number;
  visitedAt: number;
}

export async function getLastVisit(
  matchId: string
): Promise<MatchVisit | null> {
  const db = await getOfflineDatabase();

  return (
    await db.get("visits", matchId)
  ) ?? null;
}

export async function saveLastVisit(
  visit: MatchVisit
): Promise<void> {
  const db = await getOfflineDatabase();

  const transaction = db.transaction(
    "visits",
    "readwrite"
  );

  const existing =
    await transaction.store.get(visit.matchId);

  if (
    !existing ||
    existing.sequence <= visit.sequence
  ) {
    await transaction.store.put(visit);
  }

  await transaction.done;
}
