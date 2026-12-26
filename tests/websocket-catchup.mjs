
import assert from "node:assert/strict";
import WebSocket from "ws";

const BASE_URL =
  process.env.BASE_URL ??
  "http://127.0.0.1:8788";

const WS_URL =
  BASE_URL.replace(/^http/, "ws");

let passed = 0;

async function test(name, callback) {
  await callback();
  passed++;
  console.log(`PASS: ${name}`);
}

async function getMatch() {
  const response = await fetch(
    `${BASE_URL}/api/matches/demo`
  );

  assert.equal(response.status, 200);

  return response.json();
}

function connect(since, mode) {
  return new Promise((resolve, reject) => {
    const url = new URL(`${WS_URL}/ws`);

    url.searchParams.set("matchId", "demo");
    url.searchParams.set("since", String(since));

    if (mode !== undefined) {
      url.searchParams.set("replay", mode);
    }

    const socket = new WebSocket(url);

    const balls = [];
    let connected = null;

    const timeout = setTimeout(() => {
      socket.terminate();
      reject(new Error("Connection timed out"));
    }, 30000);

    socket.on("message", (data) => {
      try {
        const message = JSON.parse(
          data.toString()
        );

        if (message.type === "connected") {
          connected = message;
        }

        if (message.type === "ball") {
          balls.push(message);
        }

        if (message.type === "replay_complete") {
          clearTimeout(timeout);
          socket.close();

          resolve({
            status: 101,
            connected,
            balls,
            complete: message,
          });
        }
      } catch (error) {
        clearTimeout(timeout);
        socket.terminate();
        reject(error);
      }
    });

    socket.on(
      "unexpected-response",
      (_, response) => {
        let body = "";

        response.on("data", (chunk) => {
          body += chunk.toString();
        });

        response.on("end", () => {
          clearTimeout(timeout);

          try {
            resolve({
              status: response.statusCode,
              body: JSON.parse(body),
            });
          } catch (error) {
            reject(error);
          } finally {
            socket.terminate();
          }
        });
      }
    );

    socket.on("error", (error) => {
      clearTimeout(timeout);
      reject(error);
    });

    socket.on("close", () => {
      clearTimeout(timeout);
      reject(
        new Error("Socket closed before replay completed")
      );
    });
  });
}

function assertReplay(result, since) {
  assert.equal(result.status, 101);
  assert.ok(result.connected);

  const latest =
    result.connected.latestSequence;

  assert.equal(
    result.balls.length,
    latest - since
  );

  result.balls.forEach((ball, index) => {
    assert.equal(
      ball.seq,
      since + index + 1
    );
  });

  assert.equal(
    result.complete.latestSequence,
    latest
  );
}

async function main() {
  const match = await getMatch();

  console.log(
    "Initial match sequence:",
    match.sequence
  );

  assert.ok(
    match.sequence > 500,
    "More than 500 stored deliveries required"
  );

  await test(
    "Default mode preserves full replay",
    async () => {
      const result = await connect(0);

      assertReplay(result, 0);

      console.log(
        "Historical deliveries replayed:",
        result.balls.length
      );
    }
  );

  await test(
    "Explicit full mode preserves replay",
    async () => {
      const current = await getMatch();

      const since = current.sequence - 20;

      const result = await connect(
        since,
        "full"
      );

      assertReplay(result, since);
    }
  );

  await test(
    "Optimized mode supports small gaps",
    async () => {
      const current = await getMatch();

      const since = current.sequence - 10;

      const result = await connect(
        since,
        "optimized"
      );

      assertReplay(result, since);
    }
  );

  await test(
    "Optimized mode rejects large gaps",
    async () => {
      const result = await connect(
        0,
        "optimized"
      );

      assert.equal(result.status, 409);

      assert.equal(
        result.body.code,
        "REPLAY_CATCHUP_REQUIRED"
      );

      assert.ok(
        result.body.missingDeliveries > 500
      );

      assert.equal(
        result.body.websocketCatchupLimit,
        500
      );

      assert.equal(
        result.body.replayUrl,
        "/api/matches/demo/balls?since=0"
      );
    }
  );

  await test(
    "Invalid replay mode returns HTTP 400",
    async () => {
      const result = await connect(
        0,
        "invalid"
      );

      assert.equal(result.status, 400);
    }
  );

  await test(
    "Future sequence returns HTTP 400",
    async () => {
      const current = await getMatch();

      const result = await connect(
        current.sequence + 10000,
        "optimized"
      );

      assert.equal(result.status, 400);
    }
  );

  await test(
    "REST catch-up followed by WebSocket reconnect",
    async () => {
      const rejected = await connect(
        0,
        "optimized"
      );

      assert.equal(rejected.status, 409);

      const response = await fetch(
        `${BASE_URL}${rejected.body.replayUrl}`
      );

      assert.equal(response.status, 200);

      const body = await response.json();

assert.ok(
  Array.isArray(body.balls),
  "Expected public ball history response"
);

const balls = body.balls;

      assert.ok(balls.length > 500);

      balls.forEach((ball, index) => {
        assert.equal(ball.seq, index + 1);
      });

      const lastSequence =
        balls.at(-1).seq;

      const result = await connect(
        lastSequence,
        "optimized"
      );

      assertReplay(result, lastSequence);

      console.log(
        "REST catch-up sequence:",
        lastSequence
      );

      console.log(
        "Remaining WebSocket deliveries:",
        result.balls.length
      );
    }
  );

  console.log(
    `\nWEBSOCKET CATCH-UP TEST PASSED: ${passed}/7`
  );
}

main().catch((error) => {
  console.error("CATCH-UP TEST FAILED");
  console.error(error);
  process.exitCode = 1;
});
