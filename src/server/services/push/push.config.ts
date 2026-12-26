import type {
  VapidKeys
} from "@block65/webcrypto-web-push";

export const PUSH_CONFIG = Object.freeze({
  maxSubscriptions: 5,

  dailyNotificationLimit: 200,

  recentDeliveryLimit: 64,

  maxWicketAgeMs: 90_000,

  notificationTtl: 60,

  requestTimeoutMs: 5000,

  utcDayMs: 86_400_000
});

interface PushSecrets {
  VAPID_SUBJECT?: string;
  VAPID_PUBLIC_KEY?: string;
  VAPID_PRIVATE_KEY?: string;
}

export function getVapidKeys(
  env: Env
): VapidKeys | null {
  const secrets = env as Env & PushSecrets;

  if (
    !secrets.VAPID_SUBJECT ||
    !secrets.VAPID_PUBLIC_KEY ||
    !secrets.VAPID_PRIVATE_KEY
  ) {
    return null;
  }

  return {
    subject: secrets.VAPID_SUBJECT,
    publicKey: secrets.VAPID_PUBLIC_KEY,
    privateKey: secrets.VAPID_PRIVATE_KEY
  };
}

export interface PushWicket {
  seq: number;
  cycle: number;
  innings: number;
  player: string;
  score: string;
}

export interface PushWindow {
  latest: number;
  wickets: PushWicket[];
}