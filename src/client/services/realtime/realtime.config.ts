export const REALTIME_CONFIG = Object.freeze({
  initialReconnectDelayMs: 1000,
  maxReconnectDelayMs: 30000,
  reconnectMultiplier: 2,

  heartbeatIntervalMs: 20000,
  connectionTimeoutMs: 10000,
  staleConnectionTimeoutMs: 45000,

  websocketCatchupLimit: 500,
  replayPageSize: 500,

  maxRecentDeliveries: 300,
});

export function getReconnectDelay(
  attempt: number
): number {
  const delay = Math.min(
    REALTIME_CONFIG.maxReconnectDelayMs,
    REALTIME_CONFIG.initialReconnectDelayMs *
      Math.pow(
        REALTIME_CONFIG.reconnectMultiplier,
        Math.min(10, Math.max(0, attempt))
      )
  );

  return Math.min(
    REALTIME_CONFIG.maxReconnectDelayMs,
    Math.round(delay * (0.8 + Math.random() * 0.4))
  );
}

export function createWebSocketUrl(
  matchId: string,
  since: number
): string {
  const url = new URL(
    "/ws",
    window.location.origin
  );

  url.protocol =
    window.location.protocol === "https:"
      ? "wss:"
      : "ws:";

  url.searchParams.set("matchId", matchId);
  url.searchParams.set("since", String(since));
  url.searchParams.set("replay", "optimized");

  return url.toString();
}