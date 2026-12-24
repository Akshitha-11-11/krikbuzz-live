
// Player and team information

export type PlayerRole =
  | "batter"
  | "bowler"
  | "all-rounder"
  | "wicket-keeper";

export interface Player {
  id: string;
  name: string;
  role: PlayerRole;
}

export interface Team {
  id: string;
  name: string;
  shortName: string;
  players: Player[];
}

// Match configuration

export type MatchFormat = "T20";

export type MatchStatus =
  | "scheduled"
  | "live"
  | "completed";

export type InningsNumber = 1 | 2;

export interface MatchConfig {
  format: MatchFormat;
  oversPerInnings: number;
  ballsPerOver: number;
  maxWickets: number;
  deliveryIntervalMs: number;
}

// Delivery information

export type DeliveryType =
  | "normal"
  | "wide"
  | "no-ball"
  | "bye"
  | "leg-bye";

export type DismissalType =
  | "bowled"
  | "caught"
  | "lbw"
  | "run-out"
  | "stumped";

export interface Wicket {
  playerId: string;
  type: DismissalType;
  creditedToBowler: boolean;
}

export interface DeliveryOutcome {
  type: DeliveryType;
  batterRuns: number;
  extraRuns: number;
  wicket: Wicket | null;
}

// Extras breakdown

export interface Extras {
  wides: number;
  noBalls: number;
  byes: number;
  legByes: number;
  total: number;
}

// Individual batting statistics

export interface BatterStats {
  playerId: string;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  isOut: boolean;
  dismissal: DismissalType | null;
}

// Individual bowling statistics

export interface BowlerStats {
  playerId: string;
  legalBalls: number;
  runsConceded: number;
  wickets: number;
  wides: number;
  noBalls: number;
}

// Innings state

export interface InningsState {
  number: InningsNumber;

  battingTeamId: string;
  bowlingTeamId: string;

  runs: number;
  wickets: number;
  legalBalls: number;

  extras: Extras;

  strikerId: string;
  nonStrikerId: string;
  bowlerId: string;

  nextBatterIndex: number;

  battingStats: Record<string, BatterStats>;
  bowlingStats: Record<string, BowlerStats>;

  target: number | null;
  completed: boolean;
  freeHit: boolean;
}

// Match result

export type MatchResult =
  | {
      type: "win";
      winnerTeamId: string;
      marginType: "runs" | "wickets";
      margin: number;
    }
  | {
      type: "tie";
    };

// Complete authoritative match state

export interface MatchState {
  id: string;
  cycle: number;

  config: MatchConfig;

  teams: [Team, Team];

  status: MatchStatus;

  currentInnings: InningsNumber;
  innings: InningsState[];

  sequence: number;

  result: MatchResult | null;

  startedAt: number | null;
  completedAt: number | null;
  updatedAt: number;
}

// Score snapshot attached to each delivery

export interface ScoreSnapshot {
  runs: number;
  wickets: number;
  legalBalls: number;
  overs: string;
  extras: number;
  target: number | null;
}

// Persistent delivery event

export interface BallEvent {
  type: "ball";

  matchId: string;
  cycle: number;
  seq: number;

  innings: InningsNumber;

  over: number;
  ball: number;

  batterId: string;
  nonStrikerId: string;
  bowlerId: string;

  outcome: DeliveryOutcome;

  totalRuns: number;
  isLegal: boolean;
  isFreeHit: boolean;

  score: ScoreSnapshot;

  inningsCompleted: boolean;
  matchCompleted: boolean;

  timestamp: number;
}
