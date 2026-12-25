
export interface AskInput {
  question: string;
}

export interface AskResponse {
  answer: string;
  matchId: string;
  cycle: number;
  asOfSequence: number;
  grounded: boolean;
  source: "ai" | "fallback";
}

export interface AskBatterContext {
  name: string;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  isOut: boolean;
}

export interface AskBowlerContext {
  name: string;
  legalBalls: number;
  runsConceded: number;
  wickets: number;
}

export interface AskInningsContext {
  innings: number;
  battingTeam: string;
  bowlingTeam: string;
  runs: number;
  wickets: number;
  overs: string;
  extras: number;
  target: number | null;
  runsRequired: number | null;
  ballsRemaining: number;
  completed: boolean;
  batters: AskBatterContext[];
  bowlers: AskBowlerContext[];
}

export interface AskDeliveryContext {
  seq: number;
  innings: number;
  over: number;
  ball: number;
  batter: string;
  bowler: string;
  deliveryType: string;
  totalRuns: number;
  wicket: boolean;
  score: string;
}

export interface AskContext {
  matchId: string;
  cycle: number;
  sequence: number;
  status: string;
  currentInnings: number;
  teams: string[];
  innings: AskInningsContext[];
  recentDeliveries: AskDeliveryContext[];
  result: string | null;
}
