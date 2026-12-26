
import { useState } from "react";

import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";

import type {
  MatchState,
  InningsNumber
} from "@/types/cricket";

import {
  formatOvers,
  getStrikeRate,
  getRunRate
} from "@/utils/cricket";

export function FullScorecard({
  match
}: {
  match: MatchState;
}) {
  const [selected, setSelected] =
    useState<InningsNumber | null>(null);

  const innings =
    match.innings.find(
      (item) =>
        item.number ===
        (selected ?? match.currentInnings)
    ) ?? match.innings[0];

  if (!innings) {
    return <Card>No scorecard available.</Card>;
  }

  const battingTeam = match.teams.find(
    (team) =>
      team.id === innings.battingTeamId
  );

  const bowlingTeam = match.teams.find(
    (team) =>
      team.id === innings.bowlingTeamId
  );

  const ballsPerOver =
    match.config.ballsPerOver;

  return (
    <Card className="space-y-5">
      <div className="flex flex-wrap
        items-center justify-between gap-3">

        <h2 className="text-lg font-bold">
          Full scorecard
        </h2>

        <div
          role="group"
          aria-label="Select innings"
          className="flex flex-wrap gap-2"
        >
          {match.innings.map((item) => (
            <Button
              key={item.number}
              variant={
                innings.number === item.number
                  ? "primary"
                  : "secondary"
              }
              aria-pressed={
                innings.number === item.number
              }
              onClick={() =>
                setSelected(item.number)
              }
            >
              Innings {item.number}
            </Button>
          ))}
        </div>
      </div>

      <div className="flex items-center
        justify-between rounded-lg
        bg-elevated p-4">

        <div>
          <h3 className="font-semibold">
            {battingTeam?.name}
          </h3>

          <p className="text-xs text-muted">
            {innings.completed
              ? "Innings completed"
              : "Batting innings"}
          </p>
        </div>

        <div className="text-right">
          <p className="score-number text-2xl">
            {innings.runs}/{innings.wickets}
          </p>

          <p className="text-xs text-muted">
            {formatOvers(
              innings.legalBalls,
              ballsPerOver
            )} overs
          </p>
        </div>
      </div>

      <div>
        <h3 className="mb-3 font-semibold">
          Batting
        </h3>

        <div className="overflow-x-auto">
          <table className="w-full
            min-w-[450px] text-sm text-left">

            <thead className="bg-elevated
              text-xs text-muted">
              <tr>
                <th scope="col" className="p-3">
                  Batter
                </th>

                {["R", "B", "4s", "6s", "SR"]
                  .map((label) => (
                    <th
                      scope="col"
                      key={label}
                      className="p-3 text-right"
                    >
                      {label}
                    </th>
                  ))}
              </tr>
            </thead>

            <tbody className="divide-y
              divide-border">

              {battingTeam?.players.map(
                (player, index) => {
                  const stats =
                    innings.battingStats[
                      player.id
                    ];

                  const hasBatted =
                    index <
                    innings.nextBatterIndex;

                  const onStrike =
                    !innings.completed &&
                    player.id === innings.strikerId;

                  return (
                    <tr key={player.id}>
                      <th
                        scope="row"
                        className="p-3 font-medium"
                      >
                        {player.name}

                        {onStrike && (
                          <span
                            className="ml-1 text-accent"
                            aria-label="On strike"
                          >
                            *
                          </span>
                        )}

                        <p className="mt-1 text-xs
                          font-normal text-muted">
                          {!hasBatted
                            ? "Did not bat yet"
                            : stats?.isOut
                              ? stats.dismissal
                              : "Not out"}
                        </p>
                      </th>

                      {[
                        stats?.runs ?? 0,
                        stats?.balls ?? 0,
                        stats?.fours ?? 0,
                        stats?.sixes ?? 0,
                        getStrikeRate(
                          stats?.runs ?? 0,
                          stats?.balls ?? 0
                        ).toFixed(1)
                      ].map((value, i) => (
                        <td
                          key={i}
                          className="p-3 text-right
                            tabular-nums"
                        >
                          {hasBatted ? value : "—"}
                        </td>
                      ))}
                    </tr>
                  );
                }
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="rounded-lg
        bg-elevated p-4">

        <div className="flex justify-between
          font-semibold">
          <span>Extras</span>
          <span>{innings.extras.total}</span>
        </div>

        <p className="mt-2 text-xs text-muted">
          Wides: {innings.extras.wides}
          {" · "}
          No-balls: {innings.extras.noBalls}
          {" · "}
          Byes: {innings.extras.byes}
          {" · "}
          Leg-byes: {innings.extras.legByes}
        </p>
      </div>

      <div>
        <h3 className="mb-3 font-semibold">
          Bowling — {bowlingTeam?.shortName}
        </h3>

        <div className="overflow-x-auto">
          <table className="w-full
            min-w-[450px] text-left text-sm">

            <thead className="bg-elevated
              text-xs text-muted">
              <tr>
                <th scope="col" className="p-3">
                  Bowler
                </th>

                {["O", "R", "W", "WD", "NB", "ECO"]
                  .map((label) => (
                    <th
                      scope="col"
                      key={label}
                      className="p-3 text-right"
                    >
                      {label}
                    </th>
                  ))}
              </tr>
            </thead>

            <tbody className="divide-y
              divide-border">

              {bowlingTeam?.players.map(
                (player) => {
                  const stats =
                    innings.bowlingStats[
                      player.id
                    ];

                  if (!stats) return null;

                  const hasBowled =
                    stats.legalBalls > 0 ||
                    stats.wides > 0 ||
                    stats.noBalls > 0;

                  const current =
                    !innings.completed &&
                    player.id === innings.bowlerId;

                  if (!hasBowled && !current) {
                    return null;
                  }

                  return (
                    <tr key={player.id}>
                      <th
                        scope="row"
                        className="p-3 font-medium"
                      >
                        {player.name}

                        {current && (
                          <span className="ml-1
                            text-accent">
                            *
                          </span>
                        )}
                      </th>

                      {[
                        formatOvers(
                          stats.legalBalls,
                          ballsPerOver
                        ),
                        stats.runsConceded,
                        stats.wickets,
                        stats.wides,
                        stats.noBalls,
                        stats.legalBalls > 0
                          ? getRunRate(
                              stats.runsConceded,
                              stats.legalBalls,
                              ballsPerOver
                            ).toFixed(2)
                          : "—"
                      ].map((value, i) => (
                        <td
                          key={i}
                          className="p-3 text-right
                            tabular-nums"
                        >
                          {value}
                        </td>
                      ))}
                    </tr>
                  );
                }
              )}
            </tbody>
          </table>
        </div>
      </div>
    </Card>
  );
}
