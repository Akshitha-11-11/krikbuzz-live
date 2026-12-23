import { describe, it, expect } from "vitest";

import { compareSecrets } from "../src/server/utils/secrets";

describe("Secret comparison", () => {

  it("accepts identical secrets", async () => {
    expect(
      await compareSecrets("test-secret", "test-secret")
    ).toBe(true);
  });

  it("rejects different secrets of equal length", async () => {
    expect(
      await compareSecrets("secret-123", "secret-456")
    ).toBe(false);
  });

  it("rejects secrets of different lengths", async () => {
    expect(
      await compareSecrets("short", "longer-secret")
    ).toBe(false);
  });

  it("rejects an empty provided secret", async () => {
    expect(
      await compareSecrets("", "test-secret")
    ).toBe(false);
  });

  it("treats secrets as case-sensitive", async () => {
    expect(
      await compareSecrets("Secret123", "secret123")
    ).toBe(false);
  });

  it("rejects a difference in the final character", async () => {
    expect(
      await compareSecrets("secret-123", "secret-124")
    ).toBe(false);
  });

});