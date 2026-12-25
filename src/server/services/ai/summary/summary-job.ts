
import type {
  AIProvider,
} from "../providers/ai-provider";

import type {
  InningsSummary,
} from "../../../types/summary";

import {
  SummaryService,
} from "./summary.service";

export async function runSummaryJob(
  env: Env,
  provider: AIProvider
): Promise<number> {
  const startedAt = Date.now();

  const id = env.MATCH.idFromName("demo");
  const stub = env.MATCH.get(id);

  const pendingResponse =
    await stub.fetch(
      "https://match.internal/summary/pending"
    );

  if (!pendingResponse.ok) {
    throw new Error(
      "Unable to retrieve pending summary"
    );
  }

  const pending =
    await pendingResponse.json<
      InningsSummary | null
    >();

  if (pending === null) {
    return 0;
  }

  if (pending.status !== "pending") {
    throw new Error(
      "Unexpected summary job status"
    );
  }

  const service =
    new SummaryService(provider);

  const result =
    await service.generate(pending.facts);

  const completion =
    await stub.fetch(
      "https://match.internal/summary/complete",
      {
        method: "POST",

        headers: {
          "Content-Type": "application/json",
        },

        body: JSON.stringify({
          matchId: pending.matchId,
          cycle: pending.cycle,
          innings: pending.innings,
          highlights: result.highlights,
          status: result.status,
          model: result.model,
        }),
      }
    );

  if (!completion.ok) {
    throw new Error(
      `Summary persistence failed: ${completion.status}`
    );
  }

  const response =
    await completion.json<{
      saved: boolean;
    }>();

  console.log(JSON.stringify({
    event: "summary_job_completed",
    matchId: pending.matchId,
    cycle: pending.cycle,
    innings: pending.innings,
    status: result.status,
    saved: response.saved,
    durationMs: Date.now() - startedAt,
  }));

  return response.saved ? 1 : 0;
}
