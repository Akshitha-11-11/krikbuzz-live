import { describe, it, expect } from "vitest";

import {
  isAllowedPushEndpoint,
  pushSubscriptionSchema
} from "../src/server/validation/push.schema";

describe("Push endpoint validation", () => {
  it.each([
    "https://fcm.googleapis.com/fcm/send/test",
    "https://updates.push.services.mozilla.com/wpush/v2/test",
    "https://web.push.apple.com/test",
    "https://wns2-am3p.notify.windows.com/w/?token=test"
  ])("accepts supported endpoint %s", endpoint => {
    expect(isAllowedPushEndpoint(endpoint)).toBe(true);
  });

  it.each([
    "http://fcm.googleapis.com/fcm/send/test",
    "https://example.com/test",
    "http://127.0.0.1/test",
    "https://localhost/test",
    "https://169.254.169.254/test",
    "https://fcm.googleapis.com.example.com/fcm/send/test",
    "https://fcm.googleapis.com:8080/fcm/send/test",
    "https://user@fcm.googleapis.com/fcm/send/test",
    "https://fcm.googleapis.com/fcm/send/test#fragment",
    "https://fcm.googleapis.com/invalid",
    "not-a-url"
  ])("rejects unsafe endpoint %s", endpoint => {
    expect(isAllowedPushEndpoint(endpoint)).toBe(false);
  });
});

describe("Push subscription schema", () => {
  const valid = {
    endpoint: "https://fcm.googleapis.com/fcm/send/test",
    expirationTime: null,
    keys: {
      p256dh: "B" + "A".repeat(86),
      auth: "A".repeat(22)
    }
  };

  it("accepts a structurally valid subscription", () => {
    expect(pushSubscriptionSchema.safeParse(valid).success).toBe(true);
  });

  it("rejects missing endpoint", () => {
    expect(pushSubscriptionSchema.safeParse({
      keys: valid.keys
    }).success).toBe(false);
  });

  it("rejects malformed public key", () => {
    expect(pushSubscriptionSchema.safeParse({
      ...valid,
      keys: { ...valid.keys, p256dh: "invalid" }
    }).success).toBe(false);
  });

  it("rejects malformed auth key", () => {
    expect(pushSubscriptionSchema.safeParse({
      ...valid,
      keys: { ...valid.keys, auth: "invalid" }
    }).success).toBe(false);
  });

  it("rejects negative expiration", () => {
    expect(pushSubscriptionSchema.safeParse({
      ...valid,
      expirationTime: -1
    }).success).toBe(false);
  });
});
