
import type {
  ServerMessage
} from "../../../server/types/realtime";

import type {
  ConnectionStatus
} from "@/types/cricket";

export interface RealtimeCallbacks {
  getSequence: () => number;

  onMessage: (message: ServerMessage) => void;

  onStatusChange: (
    status: ConnectionStatus
  ) => void;

  onRecoveryRequired: (
    signal: AbortSignal
  ) => Promise<void>;

  onError: (error: Error) => void;
}

export interface RealtimeOptions {
  matchId: string;
  callbacks: RealtimeCallbacks;
}
