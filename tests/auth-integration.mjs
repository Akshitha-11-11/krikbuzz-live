
import assert from "node:assert/strict";

const BASE_URL = "http://127.0.0.1:8788";

const testUser = {
  name: "Integration Test User",
  email: `integration-${Date.now()}@example.com`,
  password: "TestOnly@12345"
};

let passed = 0;

async function request(path, body) {

  const response = await fetch(
    `${BASE_URL}${path}`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(15_000)
    }
  );

  return {
    status: response.status,
    headers: response.headers,
    data: await response.json()
  };
}

async function test(name, callback) {

  try {
    await callback();
    passed++;
    console.log(`PASS: ${name}`);
  } catch (error) {
    console.error(`FAIL: ${name}`);
    throw error;
  }
}

async function run() {

  console.log("\nAuthentication integration tests\n");

  await test("Fan signup", async () => {

    const result = await request(
      "/api/auth/signup",
      testUser
    );

    assert.equal(result.status, 201);
    assert.equal(result.data.user.role, "fan");
    assert.equal(result.data.user.email, testUser.email);
    assert.ok(result.data.user.id);
    assert.equal(typeof result.data.token, "string");
  });

  await test("Successful login", async () => {

    const result = await request(
      "/api/auth/login",
      {
        email: testUser.email,
        password: testUser.password
      }
    );

    assert.equal(result.status, 200);
    assert.equal(result.data.user.role, "fan");
    assert.equal(typeof result.data.token, "string");
  });

  await test("Duplicate email rejected", async () => {

    const result = await request(
      "/api/auth/signup",
      testUser
    );

    assert.equal(result.status, 409);
  });

  await test("Incorrect password rejected", async () => {

    const result = await request(
      "/api/auth/login",
      {
        email: testUser.email,
        password: "IncorrectPassword123"
      }
    );

    assert.equal(result.status, 401);
  });

  await test("Unknown account rejected", async () => {

    const result = await request(
      "/api/auth/login",
      {
        email: `unknown-${Date.now()}@example.com`,
        password: testUser.password
      }
    );

    assert.equal(result.status, 401);
    assert.equal(
      result.data.error,
      "Invalid email or password"
    );
  });

  await test("Invalid signup rejected", async () => {

    const result = await request(
      "/api/auth/signup",
      {
        name: "A",
        email: "invalid-email",
        password: "123"
      }
    );

    assert.equal(result.status, 400);
  });

  await test("Admin privilege escalation rejected", async () => {

    const result = await request(
      "/api/auth/signup",
      {
        ...testUser,
        role: "admin"
      }
    );

    assert.equal(result.status, 400);
  });

  await test("Email normalization works", async () => {

    const result = await request(
      "/api/auth/login",
      {
        email: `  ${testUser.email.toUpperCase()}  `,
        password: testUser.password
      }
    );

    assert.equal(result.status, 200);
    assert.equal(result.data.user.email, testUser.email);
  });

  await test("Sensitive fields are not exposed", async () => {

    const result = await request(
      "/api/auth/login",
      {
        email: testUser.email,
        password: testUser.password
      }
    );

    assert.equal(result.status, 200);

    assert.deepEqual(
      Object.keys(result.data.user).sort(),
      ["id", "name", "email", "role"].sort()
    );
  });

  await test("Authentication responses are not cached", async () => {

    const result = await request(
      "/api/auth/login",
      {
        email: testUser.email,
        password: testUser.password
      }
    );

    assert.equal(result.status, 200);

    assert.equal(
      result.headers.get("Cache-Control"),
      "no-store"
    );
  });

  await test("Admin provisioning is disabled", async () => {

    const result = await request(
      "/api/auth/provision-admin",
      testUser
    );

    assert.equal(result.status, 503);
  });

  console.log(`\n${passed}/11 integration tests passed.`);
}

run().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
