
import { describe, it, expect } from "vitest";

import { sha256 } from "../src/server/utils/hash";

describe("SHA-256 hashing utility", () => {

  it("returns a 64-character hexadecimal hash", async () => {
    const result = await sha256("example");

    expect(result).toMatch(/^[a-f0-9]{64}$/);
  });

  it("produces the same hash for identical inputs", async () => {
    const first = await sha256("test@example.com");
    const second = await sha256("test@example.com");

    expect(first).toBe(second);
  });

  it("produces different hashes for different inputs", async () => {
    const first = await sha256("first@example.com");
    const second = await sha256("second@example.com");

    expect(first).not.toBe(second);
  });

  it("produces the expected standard SHA-256 hash", async () => {
    const result = await sha256("abc");

    expect(result).toBe(
      "ba7816bf8f01cfea414140de5dae2223" +
      "b00361a396177a9cb410ff61f20015ad"
    );
  });

  it("produces identical keys for normalized emails", async () => {
    const first = "  TEST@EXAMPLE.COM  ";
    const second = "test@example.com";

    expect(
      await sha256(first.trim().toLowerCase())
    ).toBe(
      await sha256(second.trim().toLowerCase())
    );
  });

});
