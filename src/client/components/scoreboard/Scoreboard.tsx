
import { Activity } from "lucide-react";

import { Card } from "@/components/ui/Card";

import type {
  MatchState,
  StoredBallEvent
} from "@/types/cricket";

import {
  formatOvers,
  formatScore,
  getCurrentInnings,
  getRunRate,
  getRequiredRunRate,
  getRemainingBalls,
  getBallLabel,
  getResultText
} from "@/utils/cricket";

interface ScoreboardProps {
  match: MatchState;
  balls: StoredBallEvent[];
}

export function Scoreboard({
  match,
  balls
}: ScoreboardProps) {
  const innings = getCurrentInnings(match);

  if (!innings) {
    return (
      <Card>
        Match information is unavailable.
      </Card>
    );
  }

  const remaining = getRemainingBalls(
    match,
    innings
  );

  const requiredRate = getRequiredRunRate(
    match,
    innings
  );

  const recent = balls
    .filter(
      (ball) =>
        ball.cycle === match.cycle &&
        ball.innings === innings.number &&
        ball.seq <= match.sequence
    )
    .slice(-6);

  const progress = Math.min(
    100,
    innings.legalBalls /
      (
        match.config.oversPerInnings *
        match.config.ballsPerOver
      ) * 100
  );

  const result = getResultText(match);

  return (
    <Card className="overflow-hidden">
      <div className="mb-5 flex items-center
        justify-between gap-3">

        <div className="flex items-center
          gap-2 text-xs font-semibold text-muted">

          <Activity className="size-4" />

          {match.config.format}
          {" · "}
          MATCH {match.cycle}
        </div>

        <span className={[
          "rounded-full px-3 py-1",
          "text-xs font-bold uppercase",
          match.status === "live"
            ? "bg-accent-soft text-accent"
            : "bg-elevated text-muted"
        ].join(" ")}>
          {match.status === "live"
            ? "● Live"
            : match.status}
        </span>
      </div>

      <div className="divide-y divide-border">
        {match.teams.map((team, index) => {
          const teamInnings =
            match.innings.find(
              (item) =>
                item.battingTeamId === team.id
            );

          const batting =
            innings.battingTeamId === team.id &&
            match.status === "live" &&
            !innings.completed;

          return (
            <div
              key={team.id}
              className="flex items-center
                gap-3 py-4 sm:gap-4"
            >
              <div className={[
                "flex size-12 shrink-0",
                "items-center justify-center",
                "rounded-xl text-xs font-bold",
                index === 0
                  ? "bg-emerald-900 text-emerald-200"
                  : "bg-blue-900 text-blue-200"
              ].join(" ")}>
                {team.shortName}
              </div>

              <div className="min-w-0 flex-1">
                <h2 className="font-semibold
                  sm:text-lg">
                  {team.name}
                </h2>

                {batting && (
                  <p className="text-xs
                    text-accent">
                    Batting
                  </p>
                )}
              </div>

              <div className="shrink-0 text-right">
                {teamInnings ? (
                  <>
                    <div className="score-number
                      text-3xl sm:text-4xl">
                      {formatScore(teamInnings)}
                    </div>

                    <p className="text-xs text-muted">
                      {formatOvers(
                        teamInnings.legalBalls,
                        match.config.ballsPerOver
                      )} overs
                    </p>
                  </>
                ) : (
                  <span className="text-sm text-muted">
                    Yet to bat
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-4 grid grid-cols-3
        gap-3 border-t border-border pt-4">

        <Metric
          label="Current RR"
          value={getRunRate(
            innings.runs,
            innings.legalBalls,
            match.config.ballsPerOver
          ).toFixed(2)}
        />

        <Metric
          label="Balls left"
          value={String(remaining)}
        />

        <Metric
          label={
            innings.target === null
              ? "Innings"
              : "Required RR"
          }
          value={
            innings.target === null
              ? `${innings.number} / 2`
              : requiredRate?.toFixed(2) ?? "—"
          }
        />
      </div>

      <div
        role="progressbar"
        aria-label="Innings progress"
        aria-valuenow={innings.legalBalls}
        aria-valuemin={0}
        aria-valuemax={
          match.config.oversPerInnings *
          match.config.ballsPerOver
        }
        className="mt-4 h-1.5 overflow-hidden
          rounded-full bg-elevated"
      >
        <div
          className="h-full rounded-full
            bg-accent transition-all"
          style={{ width: `${progress}%` }}
        />
      </div>

      {result ? (
        <div className="mt-4 rounded-lg
          bg-accent-soft p-3 text-sm
          font-semibold text-accent">
          {result}
        </div>
      ) : innings.target !== null ? (
        <div className="mt-4 rounded-lg
          bg-elevated p-3 text-sm">

          Need{" "}
          <strong>
            {Math.max(
              0,
              innings.target - innings.runs
            )}
          </strong>{" "}
          runs from{" "}
          <strong>{remaining}</strong> balls.
        </div>
      ) : null}

      {innings.freeHit && !innings.completed && (
        <p className="mt-3 text-sm
          font-semibold text-warning">
          Free hit on the next delivery
        </p>
      )}

      <div className="mt-5 flex flex-wrap
        items-center gap-2">

        <span className="mr-1 text-xs text-muted">
          Recent
        </span>

        {recent.length === 0 && (
          <span className="text-xs text-muted">
            No deliveries yet
          </span>
        )}

        {recent.map((ball) => (
          <BallIndicator
            key={ball.seq}
            ball={ball}
          />
        ))}
      </div>
    </Card>
  );
}

function Metric({
  label,
  value
}: {
  label: string;
  value: string;
}) {
  return (
    <div>
      <p className="text-xs text-muted">
        {label}
      </p>

      <p className="mt-1 text-xl
        font-bold tabular-nums">
        {value}
      </p>
    </div>
  );
}

export function BallIndicator({
  ball
}: {
  ball: StoredBallEvent;
}) {
  const wicket = Boolean(
    ball.outcome.wicket
  );

  const boundary =
    ball.outcome.batterRuns === 4 ||
    ball.outcome.batterRuns === 6;

  const label = getBallLabel(ball);

  return (
    <span
      title={
        wicket
          ? `Wicket, ${ball.totalRuns} runs`
          : `${ball.totalRuns} runs, ${ball.outcome.type}`
      }
      className={[
        "inline-flex min-h-8 min-w-8",
        "items-center justify-center",
        "rounded-full px-2 text-xs font-bold",

        wicket
          ? "bg-red-900 text-red-100"
          : boundary
            ? "bg-accent-soft text-accent"
            : !ball.isLegal
              ? "bg-elevated text-warning"
              : "bg-elevated text-foreground"
      ].join(" ")}
    >
      {label}
    </span>
  );
}
