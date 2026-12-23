
import assert from "node:assert/strict";

const BASE_URL = "http://127.0.0.1:8788";

async function run() {

  console.log("\nHTTP rate limiting tests\n");

  const email = `ratelimit-${Date.now()}@example.com`;

  for (let attempt = 1; attempt <= 12; attempt++) {

    const response = await fetch(
      `${BASE_URL}/api/auth/login`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          email,
          password: "InvalidPassword123"
        }),
        signal: AbortSignal.timeout(15_000)
      }
    );

    const data = await response.json();

    const remaining = response.headers.get(
      "X-RateLimit-Remaining"
    );

    const retryAfter = response.headers.get(
      "Retry-After"
    );

    assert.equal(
      response.headers.get("Cache-Control"),
      "no-store"
    );

    if (attempt <= 10) {

      assert.equal(response.status, 401);

      assert.equal(
        Number(remaining),
        10 - attempt
      );

      assert.notEqual(remaining, null);

    } else {

      assert.equal(response.status, 429);
      assert.equal(remaining, "0");

      assert.ok(retryAfter !== null);
      assert.ok(Number(retryAfter) > 0);
      assert.ok(Number(retryAfter) <= 60);

      assert.equal(
        data.error,
        "Too many requests"
      );

      assert.equal(
        data.retryAfter,
        Number(retryAfter)
      );
    }

    console.log(
      `PASS: Attempt ${attempt}`,
      {
        status: response.status,
        remaining,
        retryAfter
      }
    );
  }

  console.log("\n12/12 rate limit checks passed.");
}

run().catch(error => {
  console.error("FAIL:", error.message);
  process.exitCode = 1;
});
