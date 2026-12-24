
import assert from "node:assert/strict";
import WebSocket from "ws";

const BASE_URL = "http://127.0.0.1:8788";
const WS_URL = "ws://127.0.0.1:8788";

let socket;

try {
  const response = await fetch(
    `${BASE_URL}/api/matches/demo`
  );

  assert.equal(response.status, 200);

  const initial = await response.json();

  let lastSeq = initial.sequence;
  let completedEvent = null;

  console.log("Starting cycle:", initial.cycle);
  console.log("Starting sequence:", lastSeq);

  console.log(
    "Waiting for automatic match completion..."
  );

  const restartedEvent = await new Promise(
    (resolve, reject) => {
      const timeout = setTimeout(() => {
        reject(new Error("Restart test timed out"));
      }, 20 * 60 * 1000);

      function fail(error) {
        clearTimeout(timeout);
        reject(error);
      }

      socket = new WebSocket(
        `${WS_URL}/ws?matchId=demo&since=${lastSeq}`
      );

      socket.on("error", fail);

      socket.on("close", () => {
        fail(new Error("Connection closed"));
      });

      socket.on("message", raw => {
        try {
          const event = JSON.parse(raw.toString());

          if (event.type !== "ball") return;

          assert.equal(
            event.seq,
            lastSeq + 1,
            "Sequence gap detected"
          );

          lastSeq = event.seq;

          if (event.matchCompleted) {
            completedEvent = event;

            console.log(
              "PASS: Match completed",
              {
                cycle: event.cycle,
                sequence: event.seq,
                score: event.score,
              }
            );

            return;
          }

          if (
            completedEvent &&
            event.cycle === completedEvent.cycle + 1
          ) {
            assert.equal(
              event.seq,
              completedEvent.seq + 1
            );

            assert.equal(event.matchId, "demo");
            assert.equal(event.innings, 1);
            assert.equal(event.over, 1);
            assert.equal(event.ball, 1);

            assert.equal(
              event.score.runs,
              event.totalRuns
            );

            assert.equal(
              event.score.legalBalls,
              event.isLegal ? 1 : 0
            );

            clearTimeout(timeout);
            resolve(event);
          }

          if (event.seq % 20 === 0) {
            console.log(
              `Cycle ${event.cycle} | ` +
              `Seq ${event.seq} | ` +
              `${event.score.runs}/` +
              `${event.score.wickets} | ` +
              `${event.score.overs} overs`
            );
          }

        } catch (error) {
          fail(error);
        }
      });
    }
  );

  console.log("PASS: Automatic restart");
  console.log("PASS: Continuous sequence");
  console.log("PASS: Fresh innings");
  console.log("PASS: Score reset");

  const replay = await fetch(
    `${BASE_URL}/api/matches/demo/balls` +
    `?since=${completedEvent.seq - 1}`
  );

  assert.equal(replay.status, 200);

  const balls = await replay.json();

  assert.equal(
    balls[0].seq,
    completedEvent.seq
  );

  assert.equal(
    balls[1].seq,
    restartedEvent.seq
  );

  assert.equal(
    balls[1].cycle,
    balls[0].cycle + 1
  );

  console.log("PASS: Cross-cycle replay");

  console.log("\nAUTOMATIC RESTART TEST PASSED");

  console.table({
    completedCycle: completedEvent.cycle,
    finalSequence: completedEvent.seq,
    restartedCycle: restartedEvent.cycle,
    newSequence: restartedEvent.seq,
    sequenceErrors: 0,
  });

} catch (error) {
  console.error("TEST FAILED:", error.message);
  process.exitCode = 1;

} finally {
  socket?.terminate();
}
