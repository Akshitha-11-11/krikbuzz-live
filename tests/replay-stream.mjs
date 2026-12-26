
import assert from "node:assert/strict";

const BASE_URL =
  process.env.BASE_URL ??
  "http://127.0.0.1:8788";

const MATCH_URL =
  `${BASE_URL}/api/matches/demo`;

let passed = 0;

async function test(name, callback) {
  await callback();
  passed++;
  console.log(`PASS: ${name}`);
}

async function getMatch() {
  const response = await fetch(MATCH_URL);

  assert.equal(response.status, 200);

  return response.json();
}

async function getReplay(since) {
  const response = await fetch(
    `${MATCH_URL}/balls?since=${since}`
  );

  assert.equal(response.status, 200);

  const body = await response.json();

  assert.ok(
    Array.isArray(body.balls),
    "Expected public response to contain a balls array"
  );

  return body.balls;
}

function assertContinuity(balls, since) {
  for (let i = 0; i < balls.length; i++) {
    assert.equal(
      balls[i].seq,
      since + i + 1
    );
  }
}

async function main() {
  const match = await getMatch();

  console.log("Initial match sequence:", match.sequence);

  await test("Returns a valid balls response object", async () => {
    const balls = await getReplay(
      Math.max(0, match.sequence - 10)
    );

    assert.ok(Array.isArray(balls));
  });

  await test("Preserves response headers", async () => {
    const response = await fetch(
      `${MATCH_URL}/balls?since=${match.sequence}`
    );

    assert.equal(response.status, 200);

    assert.ok(
      response.headers
        .get("content-type")
        ?.includes("application/json")
    );

    assert.equal(
      response.headers.get("cache-control"),
      "no-store"
    );

    await response.json();
  });

  await test("Returns complete multi-batch history", async () => {
    assert.ok(
      match.sequence > 1000,
      "At least 1001 deliveries required"
    );

    const balls = await getReplay(0);

    assert.ok(balls.length > 1000);

    assert.equal(balls[0].seq, 1);

    assert.ok(
      balls.at(-1).seq >= match.sequence
    );

    assertContinuity(balls, 0);

    console.log(
      "Historical deliveries received:",
      balls.length
    );
  });

  await test("Supports nonzero replay cursors", async () => {
    const since = Math.max(
      0,
      match.sequence - 30
    );

    const balls = await getReplay(since);

    assert.ok(balls.length >= 30);

    assertContinuity(balls, since);
  });

  await test("Preserves delivery and commentary fields", async () => {
    const balls = await getReplay(
      Math.max(0, match.sequence - 10)
    );

    for (const ball of balls) {
      assert.equal(ball.type, "ball");
      assert.equal(ball.matchId, "demo");

      assert.ok(ball.score);
      assert.ok(ball.outcome);

      assert.ok(
        Object.hasOwn(ball, "commentary")
      );

      assert.ok(
        ["pending", "ready", "fallback"]
          .includes(ball.commentaryStatus)
      );
    }
  });

  await test("Returns empty array for future cursor", async () => {
    const current = await getMatch();

    const balls = await getReplay(
      current.sequence + 10000
    );

    assert.deepEqual(balls, []);
  });

  await test("Rejects invalid replay cursors", async () => {
    for (const since of [
      "-1",
      "abc",
      "1.5",
      "9007199254740992",
    ]) {
      const response = await fetch(
        `${MATCH_URL}/balls?since=${since}`
      );

      assert.equal(response.status, 400);

      await response.json();
    }
  });

  await test("Supports incremental response reading", async () => {
    const response = await fetch(
      `${MATCH_URL}/balls?since=0`
    );

    assert.equal(response.status, 200);
    assert.ok(response.body);

    const reader = response.body.getReader();
    const decoder = new TextDecoder();

    let json = "";
    let chunks = 0;

    while (true) {
      const { done, value } =
        await reader.read();

      if (done) break;

      chunks++;

      json += decoder.decode(value, {
        stream: true,
      });
    }

    json += decoder.decode();

    const body = JSON.parse(json);

assert.ok(Array.isArray(body.balls));

const balls = body.balls;

    assert.ok(balls.length > 1000);

    assertContinuity(balls, 0);

    console.log("HTTP chunks received:", chunks);
    console.log("Deliveries decoded:", balls.length);
  });

  await test("Supports cancelling a replay response", async () => {
    const response = await fetch(
      `${MATCH_URL}/balls?since=0`
    );

    assert.equal(response.status, 200);
    assert.ok(response.body);

    const reader = response.body.getReader();

    const first = await reader.read();

    assert.equal(first.done, false);

    await reader.cancel();

    const current = await getMatch();

    assert.equal(current.status, "live");
  });

  console.log(
    `\nREPLAY STREAM TEST PASSED: ${passed}/9`
  );
}

main().catch((error) => {
  console.error("REPLAY STREAM TEST FAILED");
  console.error(error);
  process.exitCode = 1;
});
