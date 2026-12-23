
import { describe, it, expect } from "vitest";
import { Hono } from "hono";
import { sign } from "hono/jwt";

import { requireAuth } from "../src/server/middleware/auth";
import { requireRole } from "../src/server/middleware/role";
import { createToken } from "../src/server/utils/jwt";

import type { AppEnv } from "../src/server/types/app";

// Fictional test secret, not a real credential.
const TEST_SECRET =
  "unit-test-secret-not-for-production-123456";

const env = {
  JWT_SECRET: TEST_SECRET
} as unknown as Env;

const app = new Hono<AppEnv>();

app.get(
  "/protected",
  requireAuth,
  (c) => {
    return c.json({
      user: c.get("user")
    });
  }
);

app.get(
  "/admin",
  requireAuth,
  requireRole("admin"),
  (c) => {
    return c.json({
      message: "Admin access granted"
    });
  }
);

app.get(
  "/fan",
  requireAuth,
  requireRole("fan"),
  (c) => {
    return c.json({
      message: "Fan access granted"
    });
  }
);

app.get(
  "/role-only",
  requireRole("admin"),
  (c) => {
    return c.json({
      message: "Access granted"
    });
  }
);

async function getFanToken() {
  return createToken(
    {
      id: "fan-test-id",
      role: "fan"
    },
    TEST_SECRET
  );
}

async function getAdminToken() {
  return createToken(
    {
      id: "admin-test-id",
      role: "admin"
    },
    TEST_SECRET
  );
}

function requestWithToken(
  path: string,
  token: string
) {
  return app.request(
    path,
    {
      headers: {
        Authorization: `Bearer ${token}`
      }
    },
    env
  );
}

describe("Authentication middleware", () => {

  it("rejects missing authorization header", async () => {
    const response = await app.request(
      "/protected",
      {},
      env
    );

    expect(response.status).toBe(401);
  });

  it("rejects incorrect authorization format", async () => {
    const response = await app.request(
      "/protected",
      {
        headers: {
          Authorization: "Basic invalid"
        }
      },
      env
    );

    expect(response.status).toBe(401);
  });

  it("rejects invalid JWT", async () => {
    const response = await requestWithToken(
      "/protected",
      "invalid-token"
    );

    expect(response.status).toBe(401);
  });

  it("rejects expired JWT", async () => {
    const now = Math.floor(Date.now() / 1000);

    const token = await sign(
      {
        sub: "fan-test-id",
        role: "fan",
        iat: now - 3600,
        exp: now - 60
      },
      TEST_SECRET,
      "HS256"
    );

    const response = await requestWithToken(
      "/protected",
      token
    );

    expect(response.status).toBe(401);
  });

  it("accepts a valid fan token", async () => {
    const token = await getFanToken();

    const response = await requestWithToken(
      "/protected",
      token
    );

    expect(response.status).toBe(200);

    expect(await response.json()).toEqual({
      user: {
        id: "fan-test-id",
        role: "fan"
      }
    });
  });

  it("accepts a valid admin token", async () => {
    const token = await getAdminToken();

    const response = await requestWithToken(
      "/protected",
      token
    );

    expect(response.status).toBe(200);

    expect(await response.json()).toEqual({
      user: {
        id: "admin-test-id",
        role: "admin"
      }
    });
  });

  it("rejects missing JWT secret", async () => {
    const token = await getFanToken();

    const response = await app.request(
      "/protected",
      {
        headers: {
          Authorization: `Bearer ${token}`
        }
      },
      {} as unknown as Env
    );

    expect(response.status).toBe(503);
  });

});

describe("Role-based access control", () => {

  it("prevents fans from accessing admin routes", async () => {
    const token = await getFanToken();

    const response = await requestWithToken(
      "/admin",
      token
    );

    expect(response.status).toBe(403);
  });

  it("allows admins to access admin routes", async () => {
    const token = await getAdminToken();

    const response = await requestWithToken(
      "/admin",
      token
    );

    expect(response.status).toBe(200);
  });

  it("allows fans to access fan routes", async () => {
    const token = await getFanToken();

    const response = await requestWithToken(
      "/fan",
      token
    );

    expect(response.status).toBe(200);
  });

  it("prevents admins from accessing fan-only routes", async () => {
    const token = await getAdminToken();

    const response = await requestWithToken(
      "/fan",
      token
    );

    expect(response.status).toBe(403);
  });

  it("rejects role checks without authentication", async () => {
    const response = await app.request(
      "/role-only",
      {},
      env
    );

    expect(response.status).toBe(401);
  });

});
