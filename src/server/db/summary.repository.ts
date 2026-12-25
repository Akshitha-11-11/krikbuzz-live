
import type {
  InningsNumber,
} from "../types/cricket";

import type {
  InningsSummary,
  SummaryFacts,
  SummaryHighlight,
  SummaryRecord,
} from "../types/summary";

import type {
  TransactionRunner,
} from "./transaction";

export class SummaryRepository {
  constructor(
    private readonly sql: SqlStorage,
    private readonly transaction: TransactionRunner
  ) {}

  private mapRecord(
    row: SummaryRecord
  ): InningsSummary {
    const facts = JSON.parse(
      row.facts_json
    ) as SummaryFacts;

    const highlights = JSON.parse(
      row.highlights_json
    ) as SummaryHighlight[];

    if (
      facts.matchId !== row.match_id ||
      facts.cycle !== row.cycle ||
      facts.innings !== row.innings ||
      facts.asOfSequence !== row.as_of_sequence
    ) {
      throw new Error(
        "Summary metadata mismatch"
      );
    }

    return {
      matchId: row.match_id,
      cycle: row.cycle,
      innings: row.innings as InningsNumber,
      asOfSequence: row.as_of_sequence,
      status: row.status,
      facts,
      highlights,
      model: row.model,
      createdAt: row.created_at,
      generatedAt: row.generated_at,
    };
  }

  getSummary(
    matchId: string,
    cycle: number,
    innings: InningsNumber
  ): InningsSummary | null {
    const row = this.sql.exec<SummaryRecord>(
      `
      SELECT *
      FROM innings_summaries
      WHERE match_id = ?
        AND cycle = ?
        AND innings = ?
      `,
      matchId,
      cycle,
      innings
    ).toArray()[0];

    return row ? this.mapRecord(row) : null;
  }

  enqueue(
    facts: SummaryFacts,
    now = Date.now()
  ): boolean {
    const result = this.sql.exec(
      `
      INSERT INTO innings_summaries (
        match_id,
        cycle,
        innings,
        as_of_sequence,
        status,
        facts_json,
        highlights_json,
        created_at
      )
      VALUES (?, ?, ?, ?, 'pending', ?, '[]', ?)
      ON CONFLICT (
        match_id,
        cycle,
        innings
      ) DO NOTHING
      `,
      facts.matchId,
      facts.cycle,
      facts.innings,
      facts.asOfSequence,
      JSON.stringify(facts),
      now
    );

    return result.rowsWritten > 0;
  }

  getNextPending(): InningsSummary | null {
    const row = this.sql.exec<SummaryRecord>(
      `
      SELECT *
      FROM innings_summaries
      WHERE status = 'pending'
      ORDER BY created_at ASC,
               cycle ASC,
               innings ASC
      LIMIT 1
      `
    ).toArray()[0];

    return row ? this.mapRecord(row) : null;
  }

  getCycleSummaries(
    matchId: string,
    cycle: number
  ): InningsSummary[] {
    return this.sql.exec<SummaryRecord>(
      `
      SELECT *
      FROM innings_summaries
      WHERE match_id = ?
        AND cycle = ?
      ORDER BY innings ASC
      `,
      matchId,
      cycle
    ).toArray().map(
      row => this.mapRecord(row)
    );
  }

  complete(
    matchId: string,
    cycle: number,
    innings: InningsNumber,
    highlights: SummaryHighlight[],
    status: "ready" | "fallback",
    model: string | null,
    now = Date.now()
  ): boolean {
    if (highlights.length !== 3) {
      throw new Error(
        "Exactly three highlights are required"
      );
    }

    const categories = new Set([
      "batting",
      "bowling",
      "scoring",
      "boundaries",
      "milestone",
      "result",
    ]);

    const texts = new Set<string>();

    for (const highlight of highlights) {
      if (
        !categories.has(highlight.category) ||
        typeof highlight.text !== "string" ||
        highlight.text.trim().length === 0 ||
        highlight.text.length > 280 ||
        /[\u0000-\u001F\u007F-\u009F<>]/u
          .test(highlight.text)
      ) {
        throw new Error("Invalid highlight");
      }

      const normalized =
        highlight.text.trim().toLowerCase();

      if (texts.has(normalized)) {
        throw new Error("Duplicate highlight");
      }

      texts.add(normalized);
    }

    if (status === "ready" && !model) {
      throw new Error(
        "AI model is required for ready summary"
      );
    }

    return this.transaction(() => {
      const existing = this.getSummary(
        matchId,
        cycle,
        innings
      );

      if (!existing) {
        throw new Error("Summary job not found");
      }

      if (existing.status !== "pending") {
        return false;
      }

      const result = this.sql.exec(
        `
        UPDATE innings_summaries
        SET status = ?,
            highlights_json = ?,
            model = ?,
            generated_at = ?
        WHERE match_id = ?
          AND cycle = ?
          AND innings = ?
          AND status = 'pending'
        `,
        status,
        JSON.stringify(highlights),
        model,
        now,
        matchId,
        cycle,
        innings
      );

      return result.rowsWritten > 0;
    });
  }
}
