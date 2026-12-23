
import { describe, it, expect } from "vitest";
import { sign } from "hono/jwt";

import {
  createToken,
  verifyToken
} from "../src/server/utils/jwt";

const SECRET = "test-secret-for-unit-testing-only";
const WRONG_SECRET = "incorrect-test-secret";

describe("JWT authentication", () => {
  it("should generate a valid token", async () => {
    const token = await createToken(
      { id: "user-1", role: "fan" },
      SECRET
    );

    expect(token.split(".")).toHaveLength(3);
  });

  it("should verify a valid fan token", async () => {
    const token = await createToken(
      { id: "user-1", role: "fan" },
      SECRET
    );

    const user = await verifyToken(token, SECRET);

    expect(user).toEqual({
      id: "user-1",
      role: "fan"
    });
  });

  it("should verify a valid admin token", async () => {
    const token = await createToken(
      { id: "admin-1", role: "admin" },
      SECRET
    );

    const user = await verifyToken(token, SECRET);

    expect(user?.role).toBe("admin");
  });

  it("should reject an incorrect secret", async () => {
    const token = await createToken(
      { id: "user-1", role: "fan" },
      SECRET
    );

    expect(
      await verifyToken(token, WRONG_SECRET)
    ).toBeNull();
  });

  it("should reject an invalid token", async () => {
    expect(
      await verifyToken("invalid-token", SECRET)
    ).toBeNull();
  });

  it("should reject an expired token", async () => {
    const now = Math.floor(Date.now() / 1000);

    const token = await sign(
      {
        sub: "user-1",
        role: "fan",
        iat: now - 100,
        exp: now - 10
      },
      SECRET,
      "HS256"
    );

    expect(
      await verifyToken(token, SECRET)
    ).toBeNull();
  });

  it("should reject an unauthorized role", async () => {
    const token = await sign(
      {
        sub: "user-1",
        role: "superadmin",
        exp: Math.floor(Date.now() / 1000) + 3600
      },
      SECRET,
      "HS256"
    );

    expect(
      await verifyToken(token, SECRET)
    ).toBeNull();
  });

  it("should reject a tampered token", async () => {
    const token = await createToken(
      { id: "user-1", role: "fan" },
      SECRET
    );

    const [header, payload, signature] =
      token.split(".");

    const modifiedPayload = btoa(
      JSON.stringify({
        ...JSON.parse(atob(payload)),
        role: "admin"
      })
    )
      .replace(/=/g, "")
      .replace(/\+/g, "-")
      .replace(/\//g, "_");

    const tamperedToken =
      `${header}.${modifiedPayload}.${signature}`;

    expect(
      await verifyToken(tamperedToken, SECRET)
    ).toBeNull();
  });
});
