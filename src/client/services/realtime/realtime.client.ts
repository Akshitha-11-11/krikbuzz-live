
import {
  REALTIME_CONFIG,
  createWebSocketUrl,
  getReconnectDelay
} from "./realtime.config";

import type {
  RealtimeOptions
} from "./realtime.types";

import type {
  ServerMessage
} from "../../../server/types/realtime";

export class RealtimeClient {
  private socket: WebSocket | null = null;

  private stopped = true;
  private attempt = 0;
  private generation = 0;

  private reconnectTimer:
    number | undefined;

  private heartbeatTimer:
    number | undefined;

  private connectionTimer:
    number | undefined;

  private recoveryController:
    AbortController | null = null;

  private lastMessageAt = 0;

  constructor(
    private readonly options: RealtimeOptions
  ) {}

  start(): void {
    if (!this.stopped) return;

    this.stopped = false;

    window.addEventListener(
      "online",
      this.handleOnline
    );

    window.addEventListener(
      "offline",
      this.handleOffline
    );

    if (navigator.onLine) {
      this.connect();
    } else {
      this.options.callbacks
        .onStatusChange("offline");
    }
  }

  stop(): void {
    this.stopped = true;

    window.removeEventListener(
      "online",
      this.handleOnline
    );

    window.removeEventListener(
      "offline",
      this.handleOffline
    );

    this.cleanup();
  }

  private cleanup(): void {
    this.generation++;

    window.clearTimeout(
      this.reconnectTimer
    );

    window.clearTimeout(
      this.connectionTimer
    );

    window.clearInterval(
      this.heartbeatTimer
    );

    this.recoveryController?.abort();
    this.recoveryController = null;

    const socket = this.socket;
    this.socket = null;

    if (socket) {
      socket.onopen = null;
      socket.onmessage = null;
      socket.onerror = null;
      socket.onclose = null;

      socket.close();
    }
  }

  private handleOffline = (): void => {
    this.cleanup();

    this.options.callbacks
      .onStatusChange("offline");
  };

  private handleOnline = (): void => {
    if (this.stopped) return;

    this.scheduleReconnect(true);
  };

  private connect(): void {
    if (this.stopped) return;

    if (!navigator.onLine) {
      this.handleOffline();
      return;
    }

    this.cleanup();

    const generation = this.generation;
    const callbacks = this.options.callbacks;

    callbacks.onStatusChange(
      this.attempt === 0
        ? "connecting"
        : "reconnecting"
    );

    let socket: WebSocket;

    try {
      socket = new WebSocket(
        createWebSocketUrl(
          this.options.matchId,
          callbacks.getSequence()
        )
      );
    } catch {
      this.scheduleReconnect();
      return;
    }

    this.socket = socket;

    const isCurrent = () =>
      !this.stopped &&
      this.generation === generation &&
      this.socket === socket;

    this.connectionTimer =
      window.setTimeout(() => {
        if (isCurrent()) {
          this.scheduleReconnect();
        }
      }, REALTIME_CONFIG.connectionTimeoutMs);

    socket.onopen = () => {
      if (!isCurrent()) return;

      window.clearTimeout(
        this.connectionTimer
      );

      this.lastMessageAt = Date.now();

      callbacks.onStatusChange(
        "replaying"
      );

      this.startHeartbeat();
    };

    socket.onmessage = (event) => {
      if (!isCurrent()) return;

      this.lastMessageAt = Date.now();

      try {
        if (typeof event.data !== "string") {
          throw new Error(
            "Unsupported WebSocket message"
          );
        }

        const message =
          JSON.parse(event.data) as ServerMessage;

        if (
          !message ||
          typeof message.type !== "string"
        ) {
          throw new Error(
            "Invalid WebSocket message"
          );
        }

        callbacks.onMessage(message);

        if (
          message.type === "replay_complete"
        ) {
          this.attempt = 0;

          callbacks.onStatusChange(
            "live"
          );
        }
      } catch (error) {
        callbacks.onError(
          error instanceof Error
            ? error
            : new Error(
                "Unable to process live event"
              )
        );

        this.scheduleReconnect();
      }
    };

    socket.onerror = () => {
      if (!isCurrent()) return;

      this.scheduleReconnect();
    };

    socket.onclose = () => {
      if (!isCurrent()) return;

      this.scheduleReconnect();
    };
  }

  private startHeartbeat(): void {
    window.clearInterval(
      this.heartbeatTimer
    );

    this.heartbeatTimer =
      window.setInterval(() => {
        if (this.stopped) return;

        if (
          Date.now() - this.lastMessageAt >
          REALTIME_CONFIG.staleConnectionTimeoutMs
        ) {
          this.scheduleReconnect();
          return;
        }

        if (
          this.socket?.readyState ===
          WebSocket.OPEN
        ) {
          try {
            this.socket.send("ping");
          } catch {
            this.scheduleReconnect();
          }
        }
      }, REALTIME_CONFIG.heartbeatIntervalMs);
  }

  private scheduleReconnect(
    immediate = false
  ): void {
    this.cleanup();

    if (this.stopped) return;

    if (!navigator.onLine) {
      this.options.callbacks
        .onStatusChange("offline");

      return;
    }

    this.options.callbacks
      .onStatusChange("reconnecting");

    const delay = immediate
      ? 0
      : getReconnectDelay(this.attempt);

    this.attempt++;

    this.reconnectTimer =
      window.setTimeout(() => {
        void this.recoverAndConnect();
      }, delay);
  }

  private async recoverAndConnect():
    Promise<void> {
    if (this.stopped) return;

    const generation = this.generation;

    const controller =
      new AbortController();

    this.recoveryController = controller;

    try {
      await this.options.callbacks
        .onRecoveryRequired(
          controller.signal
        );

      if (
        this.stopped ||
        controller.signal.aborted ||
        generation !== this.generation
      ) {
        return;
      }

      this.connect();
    } catch (error) {
      if (
        this.stopped ||
        controller.signal.aborted ||
        generation !== this.generation
      ) {
        return;
      }

      this.options.callbacks.onError(
        error instanceof Error
          ? error
          : new Error("Recovery failed")
      );

      this.scheduleReconnect();
    }
  }
}
