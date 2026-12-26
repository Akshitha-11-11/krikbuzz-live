import { apiRequest } from "./api";

export function supportsPush(): boolean {
  return (
    window.isSecureContext &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

function decodePublicKey(
  key: string
): Uint8Array<ArrayBuffer> {
  const base64 = key
    .replace(/-/g, "+")
    .replace(/_/g, "/");

  const padded = base64.padEnd(
    Math.ceil(base64.length / 4) * 4,
    "="
  );

  const decoded = atob(padded);

  return Uint8Array.from(
    decoded,
    char => char.charCodeAt(0)
  );
}

async function getRegistration() {
  const registration =
    await navigator.serviceWorker
      .getRegistration();

  if (!registration?.active) {
    throw new Error(
      "Service worker is not active. Refresh the application."
    );
  }

  return registration;
}

export async function getPushStatus(
  token: string
): Promise<boolean> {
  if (!supportsPush()) return false;

  const registration =
    await navigator.serviceWorker
      .getRegistration();

  const subscription =
    await registration?.pushManager
      .getSubscription();

  if (!subscription) return false;

  const response = await apiRequest<{
    subscribed: boolean;
    endpoint: string | null;
  }>("/api/push/status", { token });

  return (
    response.subscribed &&
    response.endpoint === subscription.endpoint
  );
}

export async function enablePush(
  token: string
): Promise<void> {
  if (!supportsPush()) {
    throw new Error(
      "Push notifications are not supported."
    );
  }

  const permission =
    await Notification.requestPermission();

  if (permission !== "granted") {
    throw new Error(
      "Notification permission was not granted."
    );
  }

  const registration =
    await getRegistration();

  const { publicKey } =
    await apiRequest<{ publicKey: string }>(
      "/api/push/public-key"
    );

  const existing =
    await registration.pushManager
      .getSubscription();

  const subscription =
    existing ??
    await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey:
        decodePublicKey(publicKey)
    });

  try {
    await apiRequest(
      "/api/push/subscribe",
      {
        method: "POST",
        token,
        body: JSON.stringify(
          subscription.toJSON()
        )
      }
    );
  } catch (error) {
    if (!existing) {
      await subscription.unsubscribe()
        .catch(() => undefined);
    }

    throw error;
  }
}

export async function disablePush(
  token: string
): Promise<void> {
  await apiRequest(
    "/api/push/subscribe",
    {
      method: "DELETE",
      token
    }
  );

  const registration =
    await navigator.serviceWorker
      .getRegistration();

  const subscription =
    await registration?.pushManager
      .getSubscription();

  await subscription?.unsubscribe();
}