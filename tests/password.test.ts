
import { describe, it, expect } from "vitest";

import {
  hashPassword,
  verifyPassword
} from "../src/server/utils/password";

describe("Password security", () => {
  it("should hash a password", async () => {
    const password = "Cricket@123";

    const result = await hashPassword(password);

    expect(result.hash).not.toBe(password);
    expect(result.hash).toHaveLength(64);
    expect(result.salt).toHaveLength(32);
  });

  it("should generate unique salts", async () => {
    const first = await hashPassword("Cricket@123");
    const second = await hashPassword("Cricket@123");

    expect(first.salt).not.toBe(second.salt);
    expect(first.hash).not.toBe(second.hash);
  });

  it("should accept the correct password", async () => {
    const result = await hashPassword("Cricket@123");

    const valid = await verifyPassword(
      "Cricket@123",
      result.hash,
      result.salt,
      result.iterations
    );

    expect(valid).toBe(true);
  });

  it("should reject an incorrect password", async () => {
    const result = await hashPassword("Cricket@123");

    const valid = await verifyPassword(
      "WrongPassword",
      result.hash,
      result.salt,
      result.iterations
    );

    expect(valid).toBe(false);
  });
});
