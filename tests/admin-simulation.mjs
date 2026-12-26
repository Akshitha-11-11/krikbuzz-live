
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { sign } from "hono/jwt";

const BASE_URL = "http://127.0.0.1:8788";

const envFile = readFileSync(
  ".dev.vars",
  "utf8"
);

const secret = envFile
  .match(/^JWT_SECRET\s*=\s*(.+)$/m)?.[1]
  ?.trim()
  .replace(/^["']|["']$/g, "");

assert.ok(
  secret && secret.length >= 32,
  "Local JWT secret is missing"
);

async function createTestToken(role) {
  const now = Math.floor(Date.now() / 1000);

  return sign(
    {
      sub: randomUUID(),
      role,
      iat: now,
      exp: now + 300,
    },
    secret,
    "HS256"
  );
}

async function simulate(
  token,
  matchId = "demo"
) {
  return fetch(
    `${BASE_URL}/api/matches/${matchId}/simulate`,
    {
      method: "POST",
      headers: token
        ? { Authorization: `Bearer ${token}` }
        : {},
    }
  );
}

try {
  // Test 1: No authentication.

  const anonymous = await simulate();

  assert.equal(anonymous.status, 401);

  console.log("PASS: Anonymous user rejected");

  // Test 2: Invalid token.

  const invalid = await simulate("invalid-token");

  assert.equal(invalid.status, 401);

  console.log("PASS: Invalid token rejected");

  // Test 3: Fan authorization.

  const fanToken = await createTestToken("fan");

  const fan = await simulate(fanToken);

  assert.equal(fan.status, 403);

  console.log("PASS: Fan access forbidden");

  // Test 4: Admin authorization.

  const adminToken = await createTestToken("admin");

  const admin = await simulate(adminToken);

  assert.equal(admin.status, 200);

  const event = await admin.json();

  assert.equal(event.type, "ball");
  assert.equal(event.matchId, "demo");
  assert.ok(event.seq > 0);

  console.log("PASS: Admin generated delivery");

  // Test 5: Verify persistence.

  const replay = await fetch(
    `${BASE_URL}/api/matches/demo/balls?since=${event.seq - 1}`
  );

  assert.equal(replay.status, 200);

  const { balls } = await replay.json();

  assert.deepEqual(balls[0], event);

  console.log("PASS: Manual delivery persisted");

  // Test 6: Unknown match.

  const unknown = await simulate(
    adminToken,
    "unknown"
  );

  assert.equal(unknown.status, 404);

  console.log("PASS: Unknown match rejected");

  console.log("\nALL 6 ADMIN TESTS PASSED");

} catch (error) {
  console.error("TEST FAILED:", error.message);
  process.exitCode = 1;
}
