
import assert from "node:assert/strict";

const BASE_URL =
  process.env.BASE_URL ?? "http://127.0.0.1:8788";

console.log("Testing API:", BASE_URL);

let passed = 0;

function pass(message) {
  passed++;
  console.log(`PASS: ${message}`);
}

async function request(path, method = "GET", body, token) {
  const response = await fetch(`${BASE_URL}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token
        ? { Authorization: `Bearer ${token}` }
        : {}),
    },
    ...(body !== undefined
      ? { body: JSON.stringify(body) }
      : {}),
  });

  return {
    status: response.status,
    body: await response.json(),
  };
}

// 1. Create an isolated test fan.

const signup = await request(
  "/api/auth/signup",
  "POST",
  {
    name: "Prediction Test Fan",
    email: `prediction-${Date.now()}@example.com`,
    password: "PredictionTest@123",
  }
);

assert.equal(signup.status, 201);

const token = signup.body.token;

assert.ok(token);

pass("Test fan created");

// 2. Retrieve current match state.

const state = await request("/api/matches/demo");

assert.equal(state.status, 200);

const match = state.body;

const innings = match.innings.find(
  item => item.number === match.currentInnings
);

const currentOver =
  Math.floor(
    innings.legalBalls /
    match.config.ballsPerOver
  ) + 1;

const prediction = {
  innings: match.currentInnings,
  over: Math.min(
    currentOver + 2,
    match.config.oversPerInnings
  ),
  bucket: "6-10",
};

const path = "/api/matches/demo/predictions";

// 3. Reject unauthenticated predictions.

const unauthorized = await request(
  path,
  "POST",
  prediction
);

assert.equal(unauthorized.status, 401);

pass("Unauthenticated prediction rejected");

// 4. Reject invalid bucket.

const invalid = await request(
  path,
  "POST",
  { ...prediction, bucket: "invalid" },
  token
);

assert.equal(invalid.status, 400);

pass("Invalid bucket rejected");

// 5. Reject invalid over.

const invalidOver = await request(
  path,
  "POST",
  { ...prediction, over: 21 },
  token
);

assert.equal(invalidOver.status, 400);

pass("Invalid over rejected");

// 6. Submit a future prediction.

if (
  currentOver >= match.config.oversPerInnings &&
  match.currentInnings === 2
) {
  throw new Error(
    "Match nearing completion. Retry in next cycle."
  );
}

if (currentOver >= match.config.oversPerInnings) {
  prediction.innings = 2;
  prediction.over = 2;
}

const accepted = await request(
  path,
  "POST",
  prediction,
  token
);

assert.equal(
  accepted.status,
  201,
  JSON.stringify(accepted.body)
);

assert.equal(accepted.body.status, "pending");
assert.equal(accepted.body.points, null);

pass("Future prediction accepted");

// 7. Reject duplicate prediction.

const duplicate = await request(
  path,
  "POST",
  prediction,
  token
);

assert.equal(duplicate.status, 409);

pass("Duplicate prediction rejected");

// 8. Reject prediction for completed over.

if (currentOver > 1) {
  const locked = await request(
    path,
    "POST",
    {
      innings: match.currentInnings,
      over: currentOver - 1,
      bucket: "0-5",
    },
    token
  );

  assert.equal(locked.status, 409);

  pass("Completed over prediction rejected");
} else {
  console.log("SKIP: No completed over yet");
}

// 9. Verify public leaderboard.

const leaderboard = await request(
  "/api/matches/demo/leaderboard"
);

assert.equal(leaderboard.status, 200);
assert.ok(Array.isArray(leaderboard.body));

pass("Public leaderboard accessible");

console.log(`\n${passed} checks passed`);
console.log("Submitted prediction:", accepted.body);
