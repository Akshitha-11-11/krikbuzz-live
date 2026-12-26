
import { useState } from "react";

import {
  Download,
  Smartphone,
  CheckCircle2
} from "lucide-react";

import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";

import {
  usePWAInstall
} from "@/hooks/usePWAInstall";

export function InstallApp() {
  const {
    installed,
    canInstall,
    install
  } = usePWAInstall();

  const [error, setError] =
    useState<string | null>(null);

  const [loading, setLoading] =
    useState(false);

  async function handleInstall() {
    setLoading(true);
    setError(null);

    try {
      await install();
    } catch {
      setError(
        "Installation could not be started. Try using your browser menu."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card className="space-y-3">
      <div className="flex items-center gap-2">
        <Smartphone
          className="size-5 text-accent"
        />

        <h3 className="font-bold">
          Krikbuzz on your device
        </h3>
      </div>

      <p className="text-sm text-muted">
        Install the app for quick access and
        view your last saved scorecard offline.
      </p>

      {installed ? (
        <p className="flex items-center
          gap-2 text-sm text-accent">
          <CheckCircle2 className="size-5" />
          Running as an installed app
        </p>
      ) : canInstall ? (
        <Button
          className="w-full"
          loading={loading}
          onClick={handleInstall}
        >
          <Download className="size-4" />
          Install Krikbuzz Live
        </Button>
      ) : (
        <p className="text-xs text-muted">
          If supported, open your browser menu
          and choose Install app or Add to Home
          Screen. On iOS, use Safari's Share menu.
        </p>
      )}

      {error && (
        <p role="alert"
          className="text-sm text-danger">
          {error}
        </p>
      )}
    </Card>
  );
}
