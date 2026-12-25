
import assert from "node:assert/strict";

const BASE_URL =
  process.env.BASE_URL ??
  "http://127.0.0.1:8788";

const WS_URL =
  BASE_URL.replace(/^http/, "ws");

const MATCH_PATH = "/api/matches/demo";

const stateResponse = await fetch(
  `${BASE_URL}${MATCH_PATH}`
);

assert.equal(stateResponse.status, 200);

const state = await stateResponse.json();

console.log("Starting cycle:", state.cycle);
console.log("Starting innings:", state.currentInnings);
console.log("Starting sequence:", state.sequence);

const socket = new WebSocket(
  `${WS_URL}/ws?matchId=demo&since=${state.sequence}`
);

const completedInnings = new Map();

let replayComplete = false;
let receivedBalls = 0;

await new Promise((resolve, reject) => {
  let finished = false;

  const timer = setTimeout(() => {
    finish(
      new Error(
        "Timed out waiting for innings summary"
      )
    );
  }, 12 * 60 * 1000);

  function finish(error) {
    if (finished) return;

    finished = true;

    clearTimeout(timer);
    socket.close();

    if (error) {
      reject(error);
    } else {
      resolve();
    }
  }

  socket.addEventListener(
    "message",
    async event => {
      try {
        const message = JSON.parse(
          event.data
        );

        if (message.type === "replay_complete") {
          replayComplete = true;

          console.log(
            "PASS: WebSocket replay completed"
          );

          return;
        }

        if (message.type === "ball") {
          receivedBalls++;

          if (message.inningsCompleted) {
            const key =
              `${message.cycle}:${message.innings}`;

            completedInnings.set(
              key,
              message
            );

            console.log(
              "Innings completed:",
              key,
              "sequence:",
              message.seq
            );
          }

          if (receivedBalls % 20 === 0) {
            console.log(
              "Live deliveries received:",
              receivedBalls
            );
          }

          return;
        }

        if (
          message.type !== "innings_summary"
        ) {
          return;
        }

        const summary = message.summary;

        const key =
          `${summary.cycle}:${summary.innings}`;

        const ball =
          completedInnings.get(key);

        // Ignore jobs for innings completed
        // before this client connected.

        if (!ball) {
          return;
        }

        assert.equal(replayComplete, true);
        assert.equal(message.matchId, "demo");

        console.log(
          "PASS: Live summary event received"
        );

        assert.equal(
          summary.asOfSequence,
          ball.seq
        );

        assert.equal(
          summary.facts.runs,
          ball.score.runs
        );

        assert.equal(
          summary.facts.wickets,
          ball.score.wickets
        );

        console.log(
          "PASS: Summary matches innings-ending delivery"
        );

        assert.equal(
          summary.highlights.length,
          3
        );

        assert.ok(
          ["ready", "fallback"]
            .includes(summary.status)
        );

        console.log(
          "PASS: Three completed highlights received"
        );

        const response = await fetch(
          `${BASE_URL}${MATCH_PATH}/summaries` +
          `?cycle=${summary.cycle}`
        );

        assert.equal(response.status, 200);

        const summaries =
          await response.json();

        const persisted = summaries.find(
          item =>
            item.innings === summary.innings
        );

        assert.deepEqual(
          persisted,
          summary
        );

        console.log(
          "PASS: WebSocket summary matches persisted summary"
        );

        console.log(
          "Summary status:",
          summary.status
        );

        console.log(
          "AI model:",
          summary.model
        );

        console.log(
          "Generation delay:",
          summary.generatedAt -
            summary.createdAt,
          "ms"
        );

        console.log(
          "\n5 checks passed"
        );

        finish();

      } catch (error) {
        finish(error);
      }
    }
  );

  socket.addEventListener(
    "error",
    () => finish(
      new Error("WebSocket connection failed")
    )
  );

  socket.addEventListener(
    "close",
    () => {
      if (!finished) {
        finish(
          new Error(
            "WebSocket closed unexpectedly"
          )
        );
      }
    }
  );
});
