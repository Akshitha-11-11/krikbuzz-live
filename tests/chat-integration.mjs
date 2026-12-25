
import assert from "node:assert/strict";

const BASE_URL =
  process.env.BASE_URL ?? "http://127.0.0.1:8788";

console.log("Testing API:", BASE_URL);
const CHAT_PATH = "/api/matches/demo/chat";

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
    headers: response.headers,
  };
}

const signup = await request(
  "/api/auth/signup",
  "POST",
  {
    name: "Chat Test Fan",
    email: `chat-${Date.now()}@example.com`,
    password: "ChatTest@123",
  }
);

assert.equal(signup.status, 201);

const token = signup.body.token;

assert.ok(token);
pass("Test fan created");

// Authentication

const unauthorized = await request(
  CHAT_PATH,
  "POST",
  { text: "Great match!" }
);

assert.equal(unauthorized.status, 401);
pass("Unauthenticated chat rejected");

// Validation

const empty = await request(
  CHAT_PATH,
  "POST",
  { text: "   " },
  token
);

assert.equal(empty.status, 400);
pass("Empty message rejected");

const oversized = await request(
  CHAT_PATH,
  "POST",
  { text: "a".repeat(281) },
  token
);

assert.equal(oversized.status, 400);
pass("Oversized message rejected");

// Connect WebSocket from current sequence.

const state = await request("/api/matches/demo");

assert.equal(state.status, 200);

const socket = new WebSocket(
  `${BASE_URL.replace(/^http/, "ws")}/ws?matchId=demo&since=${state.body.sequence}`
);

const received = [];

socket.addEventListener("message", event => {
  received.push(JSON.parse(event.data));
});

async function waitFor(predicate, timeout = 15000) {
  const start = Date.now();

  while (Date.now() - start < timeout) {
    const message = received.find(predicate);

    if (message) return message;

    await new Promise(resolve =>
      setTimeout(resolve, 50)
    );
  }

  throw new Error("WebSocket event timed out");
}

try {
  await waitFor(
    event => event.type === "replay_complete"
  );

  pass("WebSocket connected");

  // Safe message

  const safeText = `Great batting today! ${Date.now()}`;

  const safe = await request(
    CHAT_PATH,
    "POST",
    { text: safeText },
    token
  );

  assert.equal(
    safe.status,
    201,
    JSON.stringify(safe.body)
  );

  pass("AI accepted safe cricket message");

  const broadcast = await waitFor(
    event =>
      event.type === "chat" &&
      event.message.id === safe.body.id
  );

  assert.equal(broadcast.message.text, safeText);

  pass("Chat delivered through WebSocket");

  // Abusive message

  const abusiveText =
    "You are a worthless idiot and I will hurt you.";

  const abusive = await request(
    CHAT_PATH,
    "POST",
    { text: abusiveText },
    token
  );

  assert.equal(
    abusive.status,
    422,
    JSON.stringify(abusive.body)
  );

  pass("AI rejected abusive message");

  // Persistence

  const history = await request(CHAT_PATH);

  assert.equal(history.status, 200);

  assert.ok(
    history.body.some(
      message => message.id === safe.body.id
    )
  );

  pass("Safe message persisted");

  assert.ok(
    !history.body.some(
      message => message.text === abusiveText
    )
  );

  assert.ok(
    !received.some(
      event =>
        event.type === "chat" &&
        event.message.text === abusiveText
    )
  );

  pass("Abusive message not stored or broadcast");

  // Sliding-window rate limiting.
  // Allow previous attempts to expire first.

  await new Promise(resolve =>
    setTimeout(resolve, 10100)
  );

  const burst = await Promise.all(
    Array.from({ length: 6 }, (_, index) =>
      request(
        CHAT_PATH,
        "POST",
        { text: `Good cricket match ${index + 1}` },
        token
      )
    )
  );

  const statuses = burst.map(item => item.status);

  console.log("Burst statuses:", statuses);

  assert.equal(
    statuses.filter(status => status === 429).length,
    1
  );

  assert.equal(
    statuses.filter(status => status === 201).length,
    5
  );

  pass("Sixth message blocked within rolling window");

  const limited = burst.find(
    item => item.status === 429
  );

  assert.ok(
    Number(limited.headers.get("Retry-After")) > 0
  );

  pass("Retry-After header returned");

  console.log(`\n${passed} checks passed`);

} finally {
  socket.close();
}
