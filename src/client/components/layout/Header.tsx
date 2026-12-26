
import {
  Activity,
  Zap,
  Settings,
  Wifi,
  WifiOff
} from "lucide-react";

import { Button } from "@/components/ui/Button";

import {
  usePreferencesStore
} from "@/stores/preferences.store";

import type {
  ConnectionStatus
} from "@/types/cricket";

import {
  AccountControl
} from "@/components/auth/AccountControl";

const connectionLabels:
  Record<ConnectionStatus, string> = {
    idle: "Snapshot",
    connecting: "Connecting",
    replaying: "Catching up",
    live: "Connected",
    reconnecting: "Reconnecting",
    offline: "Offline",
    error: "Connection error"
  };

export function Header({
  connection,
  onSettings
}: {
  connection: ConnectionStatus;
  onSettings: () => void;
}) {
  const liteMode = usePreferencesStore(
    (state) => state.liteMode
  );

  const setLiteMode = usePreferencesStore(
    (state) => state.setLiteMode
  );

  return (
    <header className="sticky top-0 z-30
      border-b border-border bg-surface">

      <div className="mx-auto flex max-w-7xl
        items-center justify-between gap-3
        px-4 py-4 sm:px-6">

        <div className="flex items-center gap-3">
          <Activity
            className="size-7 shrink-0 text-accent"
            aria-hidden="true"
          />

          <div>
            <h1 className="text-lg font-extrabold
              tracking-tight sm:text-xl">
              KRIKBUZZ
              <span className="ml-2 text-accent">
                LIVE
              </span>
            </h1>

            <p className="hidden text-xs
              text-muted sm:block">
              Cricket, reimagined.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1
          sm:gap-3">

          <div
            role="status"
            className="flex items-center
              gap-2 text-xs text-muted"
          >
            {connection === "offline" ||
             connection === "error" ? (
              <WifiOff className="size-4
                text-danger" />
            ) : (
              <Wifi className={
                connection === "live"
                  ? "size-4 text-accent"
                  : "size-4"
              } />
            )}

            <span className="hidden md:inline">
              {connectionLabels[connection]}
            </span>

            <span className="sr-only md:hidden">
              {connectionLabels[connection]}
            </span>
          </div>

          <Button
            variant="ghost"
            aria-label="Toggle Lite Mode"
            aria-pressed={liteMode}
            className="px-2 sm:px-3"
            onClick={() =>
              setLiteMode(!liteMode)
            }
          >
            <Zap className={
              liteMode
                ? "size-5 text-accent"
                : "size-5"
            } />

            <span className="hidden sm:inline">
              Lite
            </span>
          </Button>

          <Button
            variant="ghost"
            aria-label="Open settings"
            className="px-2"
            onClick={onSettings}
          >
            <Settings className="size-5" />
          </Button>
          <AccountControl />
        </div>
      </div>
    </header>
  );
}
