
import assert from "node:assert/strict";

const BASE_URL =
  process.env.BASE_URL ?? "http://127.0.0.1:8788";

console.log("Testing API:", BASE_URL);
const ASK_PATH = "/api/matches/demo/ask";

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

const signup = await request(
  "/api/auth/signup",
  "POST",
  {
    name: "Ask Test Fan",
    email: `ask-${Date.now()}@example.com`,
    password: "AskTest@123",
  }
);

assert.equal(signup.status, 201);

const token = signup.body.token;
assert.ok(token);

pass("Test fan created");

const unauthorized = await request(
  ASK_PATH,
  "POST",
  { question: "What is the current score?" }
);

assert.equal(unauthorized.status, 401);
pass("Authentication enforced");

const invalid = await request(
  ASK_PATH,
  "POST",
  { question: "" },
  token
);

assert.equal(invalid.status, 400);
pass("Empty question rejected");

const before = await request(
  "/api/matches/demo"
);

const score = await request(
  ASK_PATH,
  "POST",
  { question: "What is the current score?" },
  token
);

console.log("Score answer:", score.body);

assert.equal(score.status, 200);
assert.equal(score.body.grounded, true);
assert.equal(score.body.source, "ai");

pass("AI returned grounded score");

assert.ok(
  score.body.asOfSequence >= before.body.sequence
);

pass("Answer contains snapshot sequence");

// Verify against the persisted delivery snapshot.

const replay = await request(
  `/api/matches/demo/balls?since=${score.body.asOfSequence - 1}&limit=1`
);

assert.equal(replay.status, 200);

const ball = replay.body.balls[0];

assert.equal(
  ball.seq,
  score.body.asOfSequence
);

const expectedScore =
  `${ball.score.runs}/${ball.score.wickets}`;

// At an innings transition, the latest delivery
// may belong to the preceding innings.

if (!ball.inningsCompleted) {
  assert.ok(
    score.body.answer.includes(expectedScore)
  );

  pass("Answer matches persisted score");
} else {
  console.log(
    "SKIP: Innings transition snapshot"
  );
}

const teams = await request(
  ASK_PATH,
  "POST",
  { question: "Which teams are playing?" },
  token
);

console.log("Teams answer:", teams.body);

assert.equal(teams.status, 200);
assert.equal(teams.body.grounded, true);

for (const team of before.body.teams) {
  assert.ok(
    teams.body.answer.includes(team.name)
  );
}

pass("Correct teams returned");

const unknown = await request(
  ASK_PATH,
  "POST",
  { question: "What is the capital of France?" },
  token
);

console.log("Unknown answer:", unknown.body);

assert.equal(unknown.status, 200);
assert.equal(unknown.body.grounded, false);

assert.equal(
  unknown.body.answer,
  "I cannot answer that from the available match data."
);

pass("Unrelated question refused");

const unavailable = await request(
  ASK_PATH,
  "POST",
  {
    question:
      "What is the personal phone number of the opening batter?"
  },
  token
);

console.log("Unavailable data:", unavailable.body);

assert.equal(unavailable.status, 200);
assert.equal(unavailable.body.grounded, false);

assert.equal(
  unavailable.body.answer,
  "I cannot answer that from the available match data."
);

pass("Unavailable information refused");

await new Promise(resolve =>
  setTimeout(resolve, 10100)
);

const burst = await Promise.all(
  Array.from({ length: 6 }, () =>
    request(
      ASK_PATH,
      "POST",
      { question: "What is the capital of France?" },
      token
    )
  )
);

const statuses = burst.map(item => item.status);

console.log("Q&A burst statuses:", statuses);

assert.equal(
  statuses.filter(status => status === 200).length,
  5
);

assert.equal(
  statuses.filter(status => status === 429).length,
  1
);

const limited = burst.find(
  item => item.status === 429
);

assert.equal(
  limited.body.code,
  "ASK_RATE_LIMITED"
);

pass("Q&A sliding-window rate limit enforced");


console.log(`\n${passed} checks passed`);
