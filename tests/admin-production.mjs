import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

const BASE_URL =
  process.env.BASE_URL ??
  "https://krikbuzz-live.aksh-dev.workers.dev";

const ADMIN_EMAIL = process.env.ADMIN_EMAIL;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;

assert.ok(
  ADMIN_EMAIL && ADMIN_PASSWORD,
  "Admin credentials are missing"
);

async function authenticate(endpoint, credentials) {
  const response = await fetch(
    `${BASE_URL}/api/auth/${endpoint}`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(credentials),
    }
  );

  assert.equal(
    response.status,
    endpoint === "signup" ? 201 : 200
  );

  const data = await response.json();

  assert.ok(data.token);
  assert.ok(data.user);

  return data;
}

async function simulate(token, matchId = "demo") {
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
  // Test 1: Anonymous access.

  const anonymous = await simulate();

  assert.equal(anonymous.status, 401);

  console.log("PASS: Anonymous user rejected");

  // Test 2: Invalid token.

  const invalid = await simulate("invalid-token");

  assert.equal(invalid.status, 401);

  console.log("PASS: Invalid token rejected");

  // Test 3: Real fan account.

  const fanCredentials = {
    email: `test-${randomUUID()}@example.com`,
    password: `Test@${randomUUID()}`,
  };

  const fanAccount = await authenticate("signup", {
    name: "Production Test Fan",
    ...fanCredentials,
  });

  assert.equal(fanAccount.user.role, "fan");

  const fanLogin = await authenticate(
    "login",
    fanCredentials
  );

  const fan = await simulate(fanLogin.token);

  assert.equal(fan.status, 403);

  console.log("PASS: Real fan access forbidden");

  // Test 4: Real admin login.

  const adminLogin = await authenticate("login", {
    email: ADMIN_EMAIL,
    password: ADMIN_PASSWORD,
  });

  assert.equal(adminLogin.user.role, "admin");

  const admin = await simulate(adminLogin.token);

  assert.equal(admin.status, 200);

  const event = await admin.json();

  assert.equal(event.type, "ball");
  assert.equal(event.matchId, "demo");
  assert.ok(event.seq > 0);

  console.log("PASS: Real admin generated delivery");

  // Test 5: Verify persistence.

  const replay = await fetch(
    `${BASE_URL}/api/matches/demo/balls?since=${event.seq - 1}&limit=1`
  );

  assert.equal(replay.status, 200);

  const { balls } = await replay.json();

  assert.equal(balls.length, 1);
  assert.deepEqual(balls[0], event);

  console.log("PASS: Manual delivery persisted");

  // Test 6: Unknown match.

  const unknown = await simulate(
    adminLogin.token,
    "unknown"
  );

  assert.equal(unknown.status, 404);

  console.log("PASS: Unknown match rejected");

  console.log("\nALL 6 PRODUCTION ADMIN TESTS PASSED");

} catch (error) {
  console.error("TEST FAILED:", error.message);
  process.exitCode = 1;
}