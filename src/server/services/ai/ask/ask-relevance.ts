
import type {
  AnswerCandidate,
} from "./ask-prompt";

const UNSUPPORTED_QUESTION =
  /\b(capital|weather|temperature|phone|mobile|email|address|salary|password|religion|politics|birthday|age|height|weight|betting|odds|predict|prediction)\b/i;

const LAST_OVER_QUESTION =
  /\b(last|previous|latest)\s+(completed\s+)?over\b/i;

const PLAYER_STATISTICS_QUESTION =
  /\b(runs?|balls?|wickets?|fours?|sixes?|statistics|stats|scored|conceded|strike\s+rate|economy|boundaries|performance|figures|dismissal)\b/i;

const TOPIC_RULES = [
  {
    question: /\b(score|scoreboard|overs?|batting team)\b/i,
    topic: /score|overs and batting team/i,
  },
  {
    question: /\b(extras?|wides?|no.balls?)\b/i,
    topic: /current innings extras/i,
  },
  {
    question:
      /\b(target|chase|runs needed|runs required|runs to win|need to win)\b/i,
    topic: /target, runs needed/i,
  },
  {
    question:
      /\b(balls?|deliveries)\s+(are\s+)?(left|remaining)\b/i,
    topic: /remaining deliveries/i,
  },
  {
    question:
      /\b(highest|leading|top|most|best)\b.*\b(runs?|scorer|batter|batsman)\b/i,
    topic: /highest run scorer/i,
  },
  {
    question:
      /\b(highest|leading|top|most|best)\b.*\b(wickets?|bowler)\b/i,
    topic: /leading wicket taker/i,
  },
  {
    question:
      /\b(last|latest|previous)\s+(ball|delivery)\b/i,
    topic: /latest ball/i,
  },
  {
    question: /\b(teams?|playing|versus)\b/i,
    topic: /^match teams$/i,
  },
  {
    question:
      /\b(won|winner|result|status|winning)\b/i,
    topic: /match result/i,
  },
];

export function filterRelevantCandidates(
  question: string,
  candidates: AnswerCandidate[]
): AnswerCandidate[] {
  const normalized = question
    .trim()
    .toLowerCase();

  // Reject unsupported or unrelated questions.
  if (UNSUPPORTED_QUESTION.test(normalized)) {
    return [];
  }

  // Prioritize last completed over analysis.
  if (LAST_OVER_QUESTION.test(normalized)) {
    return candidates.filter(
      candidate =>
        candidate.topic ===
        "Last completed over analysis"
    );
  }

  // Support questions about named players.
  const playerCandidates = candidates.filter(
    candidate => {
      const match = candidate.topic.match(
        /^(.+) (batting|bowling) statistics$/
      );

      return (
        match !== null &&
        normalized.includes(
          match[1].toLowerCase()
        ) &&
        PLAYER_STATISTICS_QUESTION.test(
          normalized
        )
      );
    }
  );

  // Prioritize player-specific statistics over
  // generic score and innings candidates.
  if (playerCandidates.length > 0) {
    return playerCandidates;
  }

  // Support specific innings score questions.
  const inningsScoreMatch = normalized.match(
    /\b(first|second|1st|2nd)\s+innings\b|\binnings\s+([12])\b/i
  );

  if (
    inningsScoreMatch &&
    /\b(score|runs?|total)\b/i.test(normalized)
  ) {
    const inningsNumber =
      inningsScoreMatch[2] === "2" ||
      /^(second|2nd)$/i.test(
        inningsScoreMatch[1] ?? ""
      )
        ? 2
        : 1;

    return candidates.filter(
      candidate =>
        candidate.topic ===
        `Innings ${inningsNumber} score`
    );
  }

  // Prioritize explicit current-score questions.
  if (
    /^(what is|what's) the current score[?!.]*$/i
      .test(normalized)
  ) {
    return candidates.filter(
      candidate =>
        /^current score\b/i.test(candidate.topic)
    );
  }

  // Collect candidates matching general
  // cricket-related question patterns.
  const relevant = new Set<string>();

  for (const rule of TOPIC_RULES) {
    if (rule.question.test(normalized)) {
      for (const candidate of candidates) {
        if (rule.topic.test(candidate.topic)) {
          relevant.add(candidate.id);
        }
      }
    }
  }

  // Return only candidates supported by
  // the available match data.
  return candidates.filter(
    candidate => relevant.has(candidate.id)
  );
}
