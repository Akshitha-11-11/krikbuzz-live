
import { useEffect, useState } from "react";

interface InstallPromptEvent extends Event {
  prompt(): Promise<void>;

  userChoice: Promise<{
    outcome: "accepted" | "dismissed";
    platform: string;
  }>;
}

function isStandalone(): boolean {
  return window.matchMedia(
    "(display-mode: standalone)"
  ).matches ||
    (
      navigator as Navigator & {
        standalone?: boolean;
      }
    ).standalone === true;
}

export function usePWAInstall() {
  const [promptEvent, setPromptEvent] =
    useState<InstallPromptEvent | null>(null);

  const [installed, setInstalled] =
    useState(isStandalone);

  useEffect(() => {
    function handlePrompt(event: Event) {
      event.preventDefault();

      setPromptEvent(
        event as InstallPromptEvent
      );
    }

    function handleInstalled() {
      setInstalled(true);
      setPromptEvent(null);
    }

    window.addEventListener(
      "beforeinstallprompt",
      handlePrompt
    );

    window.addEventListener(
      "appinstalled",
      handleInstalled
    );

    return () => {
      window.removeEventListener(
        "beforeinstallprompt",
        handlePrompt
      );

      window.removeEventListener(
        "appinstalled",
        handleInstalled
      );
    };
  }, []);

  async function install(): Promise<boolean> {
    if (!promptEvent) return false;

    try {
      await promptEvent.prompt();

      const result =
        await promptEvent.userChoice;

      return result.outcome === "accepted";
    } finally {
      setPromptEvent(null);
    }
  }

  return {
    installed,
    canInstall: Boolean(promptEvent),
    install
  };
}
