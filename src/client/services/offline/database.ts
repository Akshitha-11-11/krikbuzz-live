
import { openDB } from "idb";
import type { DBSchema } from "idb";

import type {
  MatchState,
  StoredBallEvent
} from "@/types/cricket";

export interface OfflineMatchSnapshot {
  matchId: string;
  match: MatchState;
  balls: StoredBallEvent[];
  savedAt: number;
}

interface KrikbuzzDatabase extends DBSchema {
  snapshots: {
    key: string;
    value: OfflineMatchSnapshot;
  };

  visits: {
    key: string;
    value: {
      matchId: string;
      sequence: number;
      cycle: number;
      visitedAt: number;
    };
  };
}

let database:
  ReturnType<typeof openDB<KrikbuzzDatabase>>
  | undefined;

export function getOfflineDatabase() {
  if (!database) {
    database = openDB<KrikbuzzDatabase>(
      "krikbuzz-offline",
      1,
      {
        upgrade(db) {
          if (
            !db.objectStoreNames.contains(
              "snapshots"
            )
          ) {
            db.createObjectStore(
              "snapshots",
              { keyPath: "matchId" }
            );
          }

          if (
            !db.objectStoreNames.contains(
              "visits"
            )
          ) {
            db.createObjectStore(
              "visits",
              { keyPath: "matchId" }
            );
          }
        }
      }
    ).catch((error) => {
      database = undefined;
      throw error;
    });
  }

  return database;
}
