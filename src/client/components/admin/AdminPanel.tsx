
import { useState } from "react";

import {
  ShieldCheck,
  Play
} from "lucide-react";

import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";

import { useAuthStore } from "@/stores/auth.store";
import { useMatchStore } from "@/stores/match.store";

import {
  simulateDelivery
} from "@/services/match.api";

import {
  getErrorMessage
} from "@/services/api";

export function AdminPanel({
  matchId
}: {
  matchId: string;
}) {
  const user = useAuthStore(
    (state) => state.user
  );

  const token = useAuthStore(
    (state) => state.token
  );

  const connection = useMatchStore(
    (state) => state.connection
  );

  const [loading, setLoading] =
    useState(false);

  const [message, setMessage] =
    useState<string | null>(null);

  const [error, setError] =
    useState<string | null>(null);

  if (user?.role !== "admin" || !token) {
    return null;
  }

  async function simulate() {
    if (!token || loading) return;

    setLoading(true);
    setError(null);
    setMessage(null);

    try {
      await simulateDelivery(
        matchId,
        token
      );

      setMessage(
        "Delivery simulated successfully."
      );
    } catch (error) {
      setError(getErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card className="space-y-3">
      <div className="flex items-center gap-2">
        <ShieldCheck className="size-5 text-accent" />

        <h3 className="font-bold">
          Admin controls
        </h3>
      </div>

      <p className="text-sm text-muted">
        Generate an additional delivery
        without stopping the automatic
        match simulation.
      </p>

      <Button
        className="w-full"
        loading={loading}
        disabled={connection !== "live"}
        onClick={simulate}
      >
        <Play className="size-4" />
        Simulate next delivery
      </Button>

      {message && (
        <p role="status" className="text-sm text-accent">
          {message}
        </p>
      )}

      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
    </Card>
  );
}
