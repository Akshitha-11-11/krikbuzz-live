import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

const BASE_URL =
  process.env.BASE_URL ??
  "http://127.0.0.1:8788";

const HISTORY =
  "/api/matches/demo/predictions/me";

async function request(path, options = {}) {
  const response = await fetch(
    BASE_URL + path,
    {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...options.headers
      }
    }
  );

  return {
    status: response.status,
    body: await response.json()
  };
}

function auth(token) {
  return {
    Authorization: `Bearer ${token}`
  };
}

async function createFan(name) {
  const result = await request(
    "/api/auth/signup",
    {
      method: "POST",
      body: JSON.stringify({
        name,
        email: `history-${randomUUID()}@example.com`,
        password: `Test-${randomUUID()}`
      })
    }
  );

  assert.equal(result.status, 201);
  assert.ok(result.body.token);

  return result.body;
}

const anonymous = await request(HISTORY);

assert.equal(anonymous.status, 401);
console.log("PASS: Authentication enforced");

const fanA = await createFan("History Fan A");
const fanB = await createFan("History Fan B");

console.log("PASS: Independent fan accounts created");

const empty = await request(HISTORY, {
  headers: auth(fanA.token)
});

assert.equal(empty.status, 200);
assert.deepEqual(empty.body, []);

console.log("PASS: Empty initial history");

const state = await request("/api/matches/demo");

assert.equal(state.status, 200);

const match = state.body;

let innings = match.currentInnings;

const current = match.innings.find(
  item => item.number === innings
);

let over =
  Math.floor(
    current.legalBalls /
    match.config.ballsPerOver
  ) + 2;

if (
  over > match.config.oversPerInnings &&
  innings === 1
) {
  innings = 2;
  over = 1;
}

assert.ok(
  over <= match.config.oversPerInnings,
  "Wait for the next match cycle and rerun."
);

const submitted = await request(
  "/api/matches/demo/predictions",
  {
    method: "POST",
    headers: auth(fanA.token),
    body: JSON.stringify({
      innings,
      over,
      bucket: "6-10"
    })
  }
);

assert.equal(
  submitted.status,
  201,
  JSON.stringify(submitted.body)
);

console.log("PASS: Prediction submitted");

const own = await request(HISTORY, {
  headers: auth(fanA.token)
});

assert.equal(own.status, 200);

const prediction = own.body.find(
  item => item.id === submitted.body.id
);

assert.ok(prediction);

console.log("PASS: Persisted history returned");

assert.equal(prediction.bucket, "6-10");
assert.equal(prediction.innings, innings);
assert.equal(prediction.over, over);
assert.equal(prediction.userId, submitted.body.userId);

console.log("PASS: Prediction details preserved");

const other = await request(HISTORY, {
  headers: auth(fanB.token)
});

assert.equal(other.status, 200);
assert.deepEqual(other.body, []);

console.log("PASS: Account isolation enforced");

const manipulated = await request(
  `${HISTORY}?userId=${encodeURIComponent(prediction.userId)}`,
  {
    headers: auth(fanB.token)
  }
);

assert.equal(manipulated.status, 200);
assert.deepEqual(manipulated.body, []);

console.log("PASS: Ownership bypass rejected");

console.log("\nALL 8 PREDICTION HISTORY CHECKS PASSED");
