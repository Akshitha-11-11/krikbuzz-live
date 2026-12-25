
import type {
  InningsNumber,
} from "./cricket";

export type SummaryStatus =
  | "pending"
  | "ready"
  | "fallback";

export type HighlightCategory =
  | "batting"
  | "bowling"
  | "scoring"
  | "boundaries"
  | "milestone"
  | "result";

export interface SummaryHighlight {
  category: HighlightCategory;
  text: string;
}

export interface SummaryCandidate
  extends SummaryHighlight {
  id: string;
  priority: number;
}

export interface SummaryFacts {
  matchId: string;
  cycle: number;
  innings: InningsNumber;
  asOfSequence: number;

  battingTeam: string;
  bowlingTeam: string;

  runs: number;
  wickets: number;
  legalBalls: number;
  overs: string;
  extras: number;
  runRate: number;

  fours: number;
  sixes: number;
  target: number | null;

  topBatters: {
    name: string;
    runs: number;
    balls: number;
    fours: number;
    sixes: number;
    strikeRate: number;
  }[];

  topBowlers: {
    name: string;
    wickets: number;
    runsConceded: number;
    legalBalls: number;
    economy: number | null;
  }[];

  result: string | null;
}

export interface InningsSummary {
  matchId: string;
  cycle: number;
  innings: InningsNumber;
  asOfSequence: number;

  status: SummaryStatus;
  facts: SummaryFacts;
  highlights: SummaryHighlight[];

  model: string | null;
  createdAt: number;
  generatedAt: number | null;
}

export interface SummaryRecord
  extends Record<string, SqlStorageValue> {
  match_id: string;
  cycle: number;
  innings: number;
  as_of_sequence: number;
  status: SummaryStatus;
  facts_json: string;
  highlights_json: string;
  model: string | null;
  created_at: number;
  generated_at: number | null;
}
