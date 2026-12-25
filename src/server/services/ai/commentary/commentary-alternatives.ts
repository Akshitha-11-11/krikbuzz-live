
import type {
  CommentaryFacts,
} from "./commentary.types";

function runLabel(runs: number): string {
  return runs === 1
    ? "1 run"
    : `${runs} runs`;
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() +
    text.slice(1);
}

export function getCommentaryAlternatives(
  facts: CommentaryFacts
): string[] {
  const batter = facts.batterName;
  const bowler = facts.bowlerName;

  // Wickets take priority over normal scoring.
  if (facts.wicket) {
    const dismissed = facts.wicket.playerName;
    const dismissal = facts.wicket.dismissalType;

    const alternatives = [
      `Wicket! ${dismissed} is ${dismissal}.`,
      `${dismissed} is ${dismissal}.`,
      `${dismissed} departs, ${dismissal}.`,
    ];

    if (facts.wicket.creditedToBowler) {
      alternatives.push(
        `${bowler} dismisses ${dismissed}, ${dismissal}.`
      );

      if (dismissal === "bowled") {
        alternatives.push(
          `${bowler} bowls ${dismissed}.`
        );
      }
    }

    if (dismissal === "run-out") {
      alternatives.push(
        `Run-out! ${dismissed} departs.`,
        `${dismissed} is run out.`
      );
    }

    return alternatives;
  }

  switch (facts.deliveryType) {
    case "wide":
      return [
        `Wide from ${bowler}, ${runLabel(facts.extraRuns)} added.`,
        `${bowler} delivers a wide.`,
        `Wide ball from ${bowler}.`,
        `Wide! ${runLabel(facts.extraRuns)} added.`,
      ];

    case "no-ball":
      if (facts.batterRuns > 0) {
        return [
          `No-ball! ${batter} scores ${runLabel(facts.batterRuns)}.`,
          `${runLabel(facts.batterRuns)} for ${batter}, plus a no-ball.`,
          `${batter} scores ${runLabel(facts.batterRuns)} off a no-ball.`,
        ];
      }

      return [
        `No-ball from ${bowler}.`,
        `${bowler} delivers a no-ball.`,
        `No-ball! ${runLabel(facts.extraRuns)} added.`,
      ];

    case "bye": {
      const label = facts.extraRuns === 1
        ? "bye"
        : "byes";

      return [
        `${facts.extraRuns} ${label} added.`,
        `${facts.extraRuns} ${label} to the total.`,
        `Extras! ${facts.extraRuns} ${label}.`,
      ];
    }

    case "leg-bye": {
      const label = facts.extraRuns === 1
        ? "leg-bye"
        : "leg-byes";

      return [
        `${facts.extraRuns} ${label} added.`,
        `${facts.extraRuns} ${label} to the total.`,
        `Extras! ${facts.extraRuns} ${label}.`,
      ];
    }

    case "normal":
      break;

    default:
      throw new Error(
        "Unsupported commentary delivery type"
      );
  }

  const runs = facts.batterRuns;

  switch (runs) {
    case 0:
      return [
        `Dot ball from ${bowler}.`,
        `${batter} scores no runs.`,
        `No run for ${batter}.`,
        "Dot ball.",
        `${bowler} delivers a dot ball.`,
      ];

    case 1:
      return [
        `A single for ${batter}.`,
        `${batter} takes a single.`,
        `${batter} scores one run.`,
        `One run for ${batter}.`,
        `1 run for ${batter}.`,
      ];

    case 2:
      return [
        `Two runs for ${batter}.`,
        `${batter} scores two runs.`,
        `${batter} takes two.`,
        `2 runs for ${batter}.`,
      ];

    case 3:
      return [
        `Three runs for ${batter}.`,
        `${batter} scores three runs.`,
        `${batter} takes three.`,
        `3 runs for ${batter}.`,
      ];

    case 4:
      return [
        `Four runs for ${batter}.`,
        `${batter} scores four.`,
        `${batter} scores four runs.`,
        `Four! ${batter} finds the boundary.`,
        `Boundary! Four runs for ${batter}.`,
        `4 runs for ${batter}.`,
      ];

    case 6:
      return [
        `Six runs for ${batter}.`,
        `${batter} scores six.`,
        `${batter} scores six runs.`,
        `Six! ${batter} clears the boundary.`,
        `6 runs for ${batter}.`,
      ];

    default:
      return [
        `${capitalize(runLabel(runs))} for ${batter}.`,
        `${batter} scores ${runLabel(runs)}.`,
      ];
  }
}
