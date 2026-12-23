
import assert from "node:assert/strict";

const BASE_URL =
  "https://krikbuzz-live.aksh-dev.workers.dev";

const email = `rate-test-${Date.now()}@example.com`;

async function run() {
  let blocked = false;

  console.log("\nProduction rate limiting test\n");

  for (let i = 1; i <= 12; i++) {
    const response = await fetch(
      `${BASE_URL}/api/auth/login`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          email,
          password: "InvalidTestPassword123"
        }),
        signal: AbortSignal.timeout(15000)
      }
    );

    const data = await response.json();

    const remaining = response.headers.get(
      "X-RateLimit-Remaining"
    );

    const retryAfter = response.headers.get(
      "Retry-After"
    );

    console.log({
      attempt: i,
      status: response.status,
      remaining,
      retryAfter
    });

    assert.equal(
      response.headers.get("Cache-Control"),
      "no-store"
    );

    if (response.status === 429) {
      assert.equal(remaining, "0");
      assert.ok(Number(retryAfter) > 0);
      assert.ok(Number(retryAfter) <= 60);
      assert.equal(
        Number(retryAfter),
        data.retryAfter
      );

      blocked = true;

      console.log(
        "\nPASS: Production rate limit enforced."
      );

      break;
    }

    assert.equal(response.status, 401);
  }

  assert.ok(
    blocked,
    "Rate limit not reached within test window"
  );

  console.log(
    "PASS: Retry-After header verified."
  );

  console.log(
    "PASS: Cache prevention verified."
  );

  console.log(
    "\nProduction rate limiting checks passed."
  );
}

run().catch(error => {
  console.error("FAIL:", error.message);
  process.exitCode = 1;
});
