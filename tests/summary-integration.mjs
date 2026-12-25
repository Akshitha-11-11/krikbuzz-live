
import assert from "node:assert/strict";

const BASE_URL = "http://127.0.0.1:8788";
const PATH = "/api/matches/demo";

const cycle = Number(process.argv[2] ?? 14);

let passed = 0;

function pass(message) {
  passed++;
  console.log(`PASS: ${message}`);
}

async function get(path) {
  const response = await fetch(
    `${BASE_URL}${path}`
  );

  return {
    status: response.status,
    body: await response.json(),
  };
}

// Retrieve a known completed innings.

const response = await get(
  `${PATH}/summaries?cycle=${cycle}`
);

assert.equal(response.status, 200);
assert.ok(Array.isArray(response.body));

pass("Historical summary endpoint available");

const summary = response.body.find(
  item => item.innings === 1
);

assert.ok(summary);
assert.equal(summary.cycle, cycle);

pass("Correct historical cycle retrieved");

assert.ok(
  ["ready", "fallback"].includes(summary.status)
);

assert.equal(summary.highlights.length, 3);

pass("Completed summary has three highlights");

assert.equal(
  new Set(
    summary.highlights.map(item => item.category)
  ).size,
  3
);

pass("Highlights have distinct categories");

assert.equal(
  summary.facts.asOfSequence,
  summary.asOfSequence
);

pass("Summary snapshot metadata consistent");

// Retrieve the exact final innings delivery.

const replay = await get(
  `${PATH}/balls?since=${summary.asOfSequence - 1}&limit=1`
);

assert.equal(replay.status, 200);

const ball = replay.body[0];

assert.ok(ball);
assert.equal(ball.seq, summary.asOfSequence);
assert.equal(ball.cycle, cycle);
assert.equal(ball.innings, 1);
assert.equal(ball.inningsCompleted, true);

pass("Summary linked to actual innings completion");

assert.equal(
  summary.facts.runs,
  ball.score.runs
);

assert.equal(
  summary.facts.wickets,
  ball.score.wickets
);

assert.equal(
  summary.facts.legalBalls,
  ball.score.legalBalls
);

assert.equal(
  summary.facts.overs,
  ball.score.overs
);

assert.equal(
  summary.facts.extras,
  ball.score.extras
);

pass("Summary statistics match persisted delivery");

const expectedRunRate = Number(
  (
    summary.facts.runs * 6 /
    summary.facts.legalBalls
  ).toFixed(2)
);

assert.equal(
  summary.facts.runRate,
  expectedRunRate
);

pass("Run rate calculation correct");

for (const batter of summary.facts.topBatters) {
  const expected = batter.balls === 0
    ? 0
    : Number(
        (
          batter.runs / batter.balls * 100
        ).toFixed(2)
      );

  assert.equal(batter.strikeRate, expected);
}

pass("Batting strike rates correct");

for (const bowler of summary.facts.topBowlers) {
  const expected = bowler.legalBalls === 0
    ? null
    : Number(
        (
          bowler.runsConceded * 6 /
          bowler.legalBalls
        ).toFixed(2)
      );

  assert.equal(bowler.economy, expected);
}

pass("Bowling economy rates correct");

assert.ok(
  summary.generatedAt >= summary.createdAt
);

if (summary.status === "ready") {
  assert.ok(summary.model);
} else {
  assert.equal(summary.model, null);
}

pass("Generation metadata consistent");

// Verify repeated reads do not regenerate summaries.

const repeated = await get(
  `${PATH}/summaries?cycle=${cycle}`
);

const repeatedSummary = repeated.body.find(
  item => item.innings === 1
);

assert.deepEqual(repeatedSummary, summary);

pass("Repeated retrieval preserves cached summary");

// Invalid cycle.

const invalid = await get(
  `${PATH}/summaries?cycle=-1`
);

assert.equal(invalid.status, 400);

pass("Invalid cycle rejected");

// Future cycle.

const state = await get(PATH);

assert.equal(state.status, 200);

const future = await get(
  `${PATH}/summaries?cycle=${state.body.cycle + 100}`
);

assert.equal(future.status, 404);

pass("Future cycle rejected");

console.log("Summary status:", summary.status);
console.log("AI model:", summary.model);
console.log(`\n${passed} checks passed`);
