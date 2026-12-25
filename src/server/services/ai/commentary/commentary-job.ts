
import type {
  AIProvider,
} from "../providers/ai-provider";

import type {
  StoredBallEvent,
} from "../../../types/match-record";

import {
  extractCommentaryBatchFacts,
} from "./commentary-facts";

import {
  CommentaryService,
} from "./commentary.service";

import {
  getCommentaryBatchStart,
} from "../../../db/commentary.config";

import {
  generateFallbackBatch,
} from "./commentary-fallback";

import {
  COMMENTARY_BATCH_SIZE,
} from "../../../db/commentary.config";

export const COMMENTARY_JOB_INTERVAL_MS =
  22_400;

export async function runCommentaryJob(
  env: Env,
  provider: AIProvider
): Promise<number> {
  const match = env.MATCH.get(
    env.MATCH.idFromName("demo")
  );

  const pendingResponse = await match.fetch(
    "https://match.internal/commentary/pending"
  );

  if (!pendingResponse.ok) {
    throw new Error(
      "Unable to retrieve pending commentary"
    );
  }

  const deliveries =
    await pendingResponse.json<
      StoredBallEvent[]
    >();

  if (!Array.isArray(deliveries)) {
    throw new Error(
      "Invalid pending commentary response"
    );
  }

  if (deliveries.length === 0) {
    return 0;
  }

  if (
    deliveries.length >
      COMMENTARY_BATCH_SIZE
  ) {
    throw new Error(
      "Pending commentary batch too large"
    );
  }

  const facts =
    extractCommentaryBatchFacts(deliveries);

  const service =
    new CommentaryService(provider);

  let entries;

  try {
    const result = await service.generate(
      facts,
      { mode: "selection" }
    );

    entries = result.entries;
  } catch {
    entries =
      generateFallbackBatch(facts);
  }

  const firstSeq =
    getCommentaryBatchStart(
      deliveries[0].seq
    );

  const lastSeq =
    deliveries[deliveries.length - 1].seq;

  // Retrieve existing entries if we are
  // extending a partially completed batch.
  let previousEntries:
    typeof entries = [];

  if (deliveries[0].seq > firstSeq) {
    const response = await match.fetch(
      `https://match.internal/commentary/batch?firstSeq=${firstSeq}`
    );

    if (!response.ok) {
      throw new Error(
        "Unable to retrieve partial batch"
      );
    }

    previousEntries =
      await response.json<typeof entries>();
  }

  const response = await match.fetch(
    "https://match.internal/commentary/save",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        firstSeq,
        lastSeq,
        entries: [
          ...previousEntries,
          ...entries,
        ],
        createdAt: Date.now(),
      }),
    }
  );

  if (!response.ok) {
    throw new Error(
      "Unable to persist commentary batch"
    );
  }

  console.log(JSON.stringify({
    event: "commentary_batch_completed",
    firstSeq,
    lastSeq,
    readyCount: entries.filter(
      (entry) => entry.status === "ready"
    ).length,
    fallbackCount: entries.filter(
      (entry) => entry.status === "fallback"
    ).length,
  }));

  return entries.length;
}
