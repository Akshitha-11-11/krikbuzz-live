
import assert from "node:assert/strict";

const BASE_URL =
  "https://krikbuzz-live.aksh-dev.workers.dev";

const setupSecret = process.env.ADMIN_SETUP_SECRET;
const email = process.env.ADMIN_EMAIL;
const password = process.env.ADMIN_PASSWORD;

assert.ok(
  setupSecret && setupSecret.length >= 32,
  "Missing or invalid setup secret"
);

assert.ok(email, "Missing admin email");

assert.ok(
  password && password.length >= 16,
  "Use a password of at least 16 characters"
);

async function run() {
  const response = await fetch(
    `${BASE_URL}/api/auth/provision-admin`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Admin-Setup-Secret": setupSecret
      },
      body: JSON.stringify({
        name: "Krikbuzz Admin",
        email,
        password
      }),
      signal: AbortSignal.timeout(20000)
    }
  );

  const data = await response.json();

  console.log("Provisioning status:", response.status);

  if (!response.ok) {
    console.log("Error:", data.error);
    process.exitCode = 1;
    return;
  }

  assert.equal(response.status, 201);
  assert.equal(data.user.role, "admin");

  console.log("PASS: Admin account created");
  console.log("PASS: Admin role verified");

  const login = await fetch(
    `${BASE_URL}/api/auth/login`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        email,
        password
      }),
      signal: AbortSignal.timeout(20000)
    }
  );

  const loginData = await login.json();

  console.log("Login status:", login.status);

  assert.equal(login.status, 200);
  assert.equal(loginData.user.role, "admin");
  assert.equal(loginData.user.id, data.user.id);
  assert.ok(loginData.token);

  console.log("PASS: Admin login successful");
  console.log("PASS: Admin JWT issued");
  console.log("PASS: Account identity verified");
}

run().catch(error => {
  console.error("FAIL:", error.message);
  process.exitCode = 1;
});
