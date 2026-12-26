import { z } from "zod";

export function isAllowedPushEndpoint(
  endpoint: string
): boolean {
  try {
    const url = new URL(endpoint);

    if (
      url.protocol !== "https:" ||
      url.username ||
      url.password ||
      url.port ||
      url.hash
    ) {
      return false;
    }

    const host = url.hostname;

    if (
      host === "fcm.googleapis.com" ||
      host === "android.googleapis.com"
    ) {
      return url.pathname.startsWith(
        "/fcm/send/"
      );
    }

    if (
      host === "updates.push.services.mozilla.com"
    ) {
      return url.pathname.startsWith(
        "/wpush/"
      );
    }

    if (host === "web.push.apple.com") {
      return url.pathname.length > 1;
    }

    if (
      host.endsWith(".notify.windows.com")
    ) {
      return url.pathname === "/w/";
    }

    return false;
  } catch {
    return false;
  }
}

export const pushSubscriptionSchema =
  z.object({
    endpoint: z.string()
      .max(4096)
      .refine(isAllowedPushEndpoint),

    expirationTime: z.number()
      .nonnegative()
      .nullable()
      .default(null),

    keys: z.object({
      p256dh: z.string()
        .regex(/^[A-Za-z0-9_-]{87}$/),

      auth: z.string()
        .regex(/^[A-Za-z0-9_-]{22}$/)
    })
  });