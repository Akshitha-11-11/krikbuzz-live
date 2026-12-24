
import WebSocket from "ws";
import assert from "node:assert/strict";

const BASE_URL =
  process.env.BASE_URL ?? "http://127.0.0.1:8788";

const WS_URL = BASE_URL.replace(/^http/, "ws");
console.log("Testing API:", BASE_URL);
console.log("Testing WebSocket:", WS_URL);

const CLIENT_COUNT = 50;
const DELIVERY_COUNT = 10;

const clients = [];
const ready = new Set();
const deliveries = new Map();

let baseline = null;
let maxLatency = 0;

try {
  const response = await fetch(
    `${BASE_URL}/api/matches/demo`
  );

  assert.equal(response.status, 200);

  const match = await response.json();

  console.log("Starting sequence:", match.sequence);
  console.log("Connecting 50 clients...");

  await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      reject(new Error("Load test timed out"));
    }, 60000);

    function fail(error) {
      clearTimeout(timeout);
      reject(error);
    }

    for (let i = 0; i < CLIENT_COUNT; i++) {
      const socket = new WebSocket(
        `${WS_URL}/ws?matchId=demo&since=${match.sequence}`
      );

      clients.push(socket);

      let lastSeq = match.sequence;

      socket.on("error", fail);

      socket.on("close", () => {
        if (deliveries.size < DELIVERY_COUNT) {
          fail(new Error(`Client ${i} disconnected`));
        }
      });

      socket.on("message", (raw) => {
        try {
          const event = JSON.parse(raw.toString());

          if (event.type === "replay_complete") {
            ready.add(i);

            if (ready.size === CLIENT_COUNT) {
              baseline = event.latestSequence;

              console.log("All 50 clients connected");
              console.log("Live baseline:", baseline);
            }

            return;
          }

          if (event.type !== "ball") return;

          assert.equal(
            event.seq,
            lastSeq + 1,
            `Sequence error for client ${i}`
          );

          lastSeq = event.seq;

          if (
            baseline === null ||
            event.seq <= baseline ||
            event.seq > baseline + DELIVERY_COUNT
          ) {
            return;
          }

          if (!deliveries.has(event.seq)) {
            deliveries.set(event.seq, new Set());
          }

          const recipients = deliveries.get(event.seq);

          assert.ok(
            !recipients.has(i),
            "Duplicate delivery"
          );

          recipients.add(i);

          const latency = Date.now() - event.timestamp;

          maxLatency = Math.max(maxLatency, latency);

          if (recipients.size === CLIENT_COUNT) {
            console.log(
              `Ball ${event.seq}: 50/50 clients received`
            );
          }

          const completed = [...deliveries.values()]
            .filter(set => set.size === CLIENT_COUNT)
            .length;

          if (completed === DELIVERY_COUNT) {
            clearTimeout(timeout);
            resolve();
          }
        } catch (error) {
          fail(error);
        }
      });
    }
  });

  console.log("\nLOAD TEST PASSED");

  console.table({
    clients: CLIENT_COUNT,
    deliveries: DELIVERY_COUNT,
    expectedMessages: CLIENT_COUNT * DELIVERY_COUNT,
    receivedMessages: [...deliveries.values()]
      .reduce((sum, set) => sum + set.size, 0),
    maximumLatencyMs: maxLatency,
    withinOneSecond: maxLatency <= 1000,
    sequenceErrors: 0,
    duplicateMessages: 0,
  });

  assert.ok(
    maxLatency <= 1000,
    "Delivery latency exceeded one second"
  );

} catch (error) {
  console.error("LOAD TEST FAILED:", error.message);
  process.exitCode = 1;

} finally {
  for (const socket of clients) {
    socket.terminate();
  }
}
