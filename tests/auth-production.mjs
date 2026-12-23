
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";

const BASE_URL =
  "https://krikbuzz-live.aksh-dev.workers.dev";

const testUser = {
  name: "Production Test Fan",
  email: `smoke-${Date.now()}@example.com`,
  password: randomBytes(24).toString("hex")
};

async function request(path, body) {

  const start = performance.now();

  const response = await fetch(
    `${BASE_URL}${path}`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(20_000)
    }
  );

  const elapsed = Math.round(
    performance.now() - start
  );

  console.log({
    endpoint: path,
    status: response.status,
    responseTimeMs: elapsed
  });

  const data = await response.json();
  if (!response.ok) {
  console.log("Error response:", {
    status: response.status,
    error: data.error,
    retryAfter: data.retryAfter
  });
}

  return {
    status: response.status,
    headers: response.headers,
    data
  };
}

async function run() {

  console.log("\nProduction authentication checks\n");

  // 1. Fan signup

  const signup = await request(
    "/api/auth/signup",
    testUser
  );

  assert.equal(signup.status, 201);
  assert.equal(signup.data.user.role, "fan");
  assert.ok(signup.data.token);

  console.log("PASS: Production fan signup");

  // 2. Login

  const login = await request(
    "/api/auth/login",
    {
      email: testUser.email,
      password: testUser.password
    }
  );

  assert.equal(login.status, 200);

  assert.equal(
    login.data.user.id,
    signup.data.user.id
  );

  assert.ok(login.data.token);

  console.log("PASS: Production login");

  // 3. Incorrect password

  const invalid = await request(
    "/api/auth/login",
    {
      email: testUser.email,
      password: "IncorrectPassword123"
    }
  );

  assert.equal(invalid.status, 401);

  console.log("PASS: Incorrect password rejected");

  // 4. Sensitive data protection

  assert.deepEqual(
    Object.keys(login.data.user).sort(),
    ["id", "name", "email", "role"].sort()
  );

  console.log("PASS: Sensitive fields protected");

  // 5. Cache prevention

  assert.equal(
    login.headers.get("Cache-Control"),
    "no-store"
  );

  console.log("PASS: Authentication cache disabled");

  // 6. Admin provisioning disabled

  const admin = await request(
    "/api/auth/provision-admin",
    testUser
  );

  assert.equal(admin.status, 503);

  console.log("PASS: Admin provisioning disabled");

  console.log("\n6/6 production checks passed.");
}

run().catch(error => {
  console.error("FAIL:", error.message);
  process.exitCode = 1;
});
