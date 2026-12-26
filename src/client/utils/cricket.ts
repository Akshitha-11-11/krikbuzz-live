
import type {
  MatchState,
  InningsState,
  StoredBallEvent
} from "@/types/cricket";

export function formatOvers(
  legalBalls: number,
  ballsPerOver = 6
): string {
  return `${Math.floor(
    legalBalls / ballsPerOver
  )}.${legalBalls % ballsPerOver}`;
}

export function formatScore(
  innings: InningsState
): string {
  return `${innings.runs}/${innings.wickets}`;
}

export function getRunRate(
  runs: number,
  legalBalls: number,
  ballsPerOver = 6
): number {
  return legalBalls > 0
    ? runs * ballsPerOver / legalBalls
    : 0;
}

export function getStrikeRate(
  runs: number,
  balls: number
): number {
  return balls > 0
    ? runs * 100 / balls
    : 0;
}

export function getRemainingBalls(
  match: MatchState,
  innings: InningsState
): number {
  if (innings.completed) {
    return 0;
  }

  return Math.max(
    0,
    match.config.oversPerInnings *
      match.config.ballsPerOver -
      innings.legalBalls
  );
}

export function getRequiredRunRate(
  match: MatchState,
  innings: InningsState
): number | null {
  if (innings.target === null) {
    return null;
  }

  const required = Math.max(
    0,
    innings.target - innings.runs
  );

  const remaining = getRemainingBalls(
    match,
    innings
  );

  if (required === 0) {
    return 0;
  }

  return remaining > 0
    ? required *
        match.config.ballsPerOver /
        remaining
    : null;
}

export function getCurrentInnings(
  match: MatchState
): InningsState | undefined {
  return match.innings.find(
    (innings) =>
      innings.number === match.currentInnings
  );
}

export function getPlayerName(
  match: MatchState,
  playerId: string
): string {
  for (const team of match.teams) {
    const player = team.players.find(
      (player) => player.id === playerId
    );

    if (player) {
      return player.name;
    }
  }

  return "Unknown player";
}

export function getBallLabel(
  event: StoredBallEvent
): string {
  if (event.outcome.wicket) {
    return "W";
  }

  switch (event.outcome.type) {
    case "wide":
      return `${event.totalRuns}Wd`;

    case "no-ball":
      return `${event.totalRuns}Nb`;

    case "bye":
      return `${event.totalRuns}B`;

    case "leg-bye":
      return `${event.totalRuns}Lb`;

    default:
      return String(event.totalRuns);
  }
}

export function getBallPosition(
  event: StoredBallEvent
): string {
  return `${event.over - 1}.${event.ball}`;
}

export function getResultText(
  match: MatchState
): string | null {
  if (!match.result) {
    return null;
  }

  if (match.result.type === "tie") {
    return "Match tied";
  }

  const result = match.result;

  const winner = match.teams.find(
    (team) =>
      team.id === result.winnerTeamId
  );

  const unit =
    result.margin === 1
      ? result.marginType === "runs"
        ? "run"
        : "wicket"
      : result.marginType;

  return `${winner?.name ?? "Winner"} won by ${result.margin} ${unit}`;
}

export function getDeliveryDescription(
  match: MatchState,
  event: StoredBallEvent
): string {
  const batter = getPlayerName(
    match,
    event.batterId
  );

  const bowler = getPlayerName(
    match,
    event.bowlerId
  );

  const prefix = `${bowler} to ${batter}`;

  if (event.outcome.wicket) {
    const dismissed = getPlayerName(
      match,
      event.outcome.wicket.playerId
    );

    return `${prefix}. Wicket! ${dismissed} dismissed (${event.outcome.wicket.type}).`;
  }

  switch (event.outcome.type) {
    case "wide":
      return `${prefix}. Wide, ${event.totalRuns} extra run(s).`;

    case "no-ball":
      return `${prefix}. No-ball, ${event.totalRuns} total run(s).`;

    case "bye":
      return `${prefix}. ${event.totalRuns} bye(s).`;

    case "leg-bye":
      return `${prefix}. ${event.totalRuns} leg-bye(s).`;
  }

  if (event.outcome.batterRuns === 4) {
    return `${prefix}. FOUR!`;
  }

  if (event.outcome.batterRuns === 6) {
    return `${prefix}. SIX!`;
  }

  if (event.totalRuns === 0) {
    return `${prefix}. No run.`;
  }

  return `${prefix}. ${event.totalRuns} run(s).`;
}
