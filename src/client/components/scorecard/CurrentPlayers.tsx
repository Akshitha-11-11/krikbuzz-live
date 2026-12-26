
import { Card } from "@/components/ui/Card";

import type {
  MatchState
} from "@/types/cricket";

import {
  getCurrentInnings,
  getPlayerName,
  getStrikeRate,
  getRunRate,
  formatOvers
} from "@/utils/cricket";

export function CurrentPlayers({
  match
}: {
  match: MatchState;
}) {
  const innings = getCurrentInnings(match);

  if (!innings || innings.completed) {
    return null;
  }

  const batterIds = [
    innings.strikerId,
    innings.nonStrikerId
  ];

  const bowler =
    innings.bowlingStats[innings.bowlerId];

  return (
    <Card>
      <h2 className="mb-4 font-semibold">
        At the crease
      </h2>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="text-xs text-muted">
            <tr>
              <th scope="col" className="pb-3">
                Batter
              </th>

              {["R", "B", "4s", "6s", "SR"]
                .map((label) => (
                  <th
                    scope="col"
                    key={label}
                    className="pb-3 text-right"
                  >
                    {label}
                  </th>
                ))}
            </tr>
          </thead>

          <tbody className="divide-y divide-border">
            {batterIds.map((id) => {
              const stats =
                innings.battingStats[id];

              if (!stats) {
                return null;
              }

              return (
                <tr key={id}>
                  <th
                    scope="row"
                    className="py-3 pr-3
                      font-medium"
                  >
                    {getPlayerName(match, id)}

                    {id === innings.strikerId && (
                      <span
                        className="ml-1 text-accent"
                        aria-label="On strike"
                      >
                        *
                      </span>
                    )}
                  </th>

                  {[
                    stats.runs,
                    stats.balls,
                    stats.fours,
                    stats.sixes,
                    getStrikeRate(
                      stats.runs,
                      stats.balls
                    ).toFixed(1)
                  ].map((value, index) => (
                    <td
                      key={index}
                      className="py-3 pl-2
                        text-right tabular-nums"
                    >
                      {value}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {bowler && (
        <div className="mt-4 border-t
          border-border pt-4">

          <p className="mb-2 text-xs
            font-semibold uppercase text-muted">
            Current bowler
          </p>

          <p className="font-medium">
            {getPlayerName(
              match,
              innings.bowlerId
            )}
          </p>

          <div className="mt-3 grid
            grid-cols-4 gap-2">

            {[
              [
                "Overs",
                formatOvers(
                  bowler.legalBalls,
                  match.config.ballsPerOver
                )
              ],
              ["Runs", bowler.runsConceded],
              ["Wickets", bowler.wickets],
              [
                "Economy",
                bowler.legalBalls > 0
                  ? getRunRate(
                      bowler.runsConceded,
                      bowler.legalBalls,
                      match.config.ballsPerOver
                    ).toFixed(2)
                  : "—"
              ]
            ].map(([label, value]) => (
              <div key={label}>
                <p className="text-xs text-muted">
                  {label}
                </p>

                <p className="font-semibold
                  tabular-nums">
                  {value}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </Card>
  );
}
