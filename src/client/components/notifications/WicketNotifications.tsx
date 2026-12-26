import {
  useEffect,
  useState
} from "react";

import {
  Bell,
  BellOff
} from "lucide-react";

import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";

import {
  useAuthStore
} from "@/stores/auth.store";

import {
  supportsPush,
  getPushStatus,
  enablePush,
  disablePush
} from "@/services/push.api";

export function WicketNotifications() {
  const token = useAuthStore(
    state => state.token
  );

  const [enabled, setEnabled] =
    useState(false);

  const [busy, setBusy] =
    useState(false);

  const [message, setMessage] =
    useState("");

  const supported = supportsPush();

  useEffect(() => {
    let active = true;

    setEnabled(false);
    setMessage("");

    if (token && supported) {
      getPushStatus(token)
        .then(status => {
          if (active) setEnabled(status);
        })
        .catch(() => {
          if (active) {
            setMessage(
              "Unable to check notification status."
            );
          }
        });
    }

    return () => {
      active = false;
    };
  }, [token, supported]);

  async function toggleNotifications() {
    if (!token || busy) return;

    setBusy(true);
    setMessage("");

    try {
      if (enabled) {
        await disablePush(token);

        setEnabled(false);
        setMessage(
          "Wicket notifications disabled."
        );
      } else {
        await enablePush(token);

        setEnabled(true);
        setMessage(
          "Wicket notifications enabled."
        );
      }
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Unable to update notifications."
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="space-y-4 p-4">
      <div className="flex items-center gap-3">
        {enabled ? (
          <Bell
            size={22}
            className="text-emerald-500"
          />
        ) : (
          <BellOff size={22} />
        )}

        <div>
          <h3 className="font-semibold">
            Wicket alerts
          </h3>

          <p className="text-sm opacity-70">
            Receive wicket notifications
            even when the match tab is closed.
          </p>
        </div>
      </div>

      {!supported ? (
        <p className="text-sm opacity-70">
          Notifications are unavailable
          in this browser.
        </p>
      ) : !token ? (
        <p className="text-sm opacity-70">
          Sign in to enable wicket notifications.
        </p>
      ) : (
        <Button
          variant={
            enabled ? "secondary" : "primary"
          }
          onClick={toggleNotifications}
          disabled={busy}
          className="w-full"
        >
          {busy
            ? "Updating..."
            : enabled
              ? "Disable notifications"
              : "Enable notifications"}
        </Button>
      )}

      {message && (
        <p
          role="status"
          aria-live="polite"
          className="text-sm"
        >
          {message}
        </p>
      )}
    </Card>
  );
}