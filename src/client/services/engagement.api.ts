
import { apiRequest } from "@/services/api";

import type {
  ChatMessage,
  AskResponse,
  InningsSummary
} from "@/types/engagement";

function matchPath(matchId: string) {
  return `/api/matches/${encodeURIComponent(matchId)}`;
}

export function getChatHistory(
  matchId: string,
  signal?: AbortSignal
): Promise<ChatMessage[]> {
  return apiRequest<ChatMessage[]>(
    `${matchPath(matchId)}/chat`,
    { signal }
  );
}

export function sendChatMessage(
  matchId: string,
  text: string,
  token: string
): Promise<ChatMessage> {
  return apiRequest<ChatMessage>(
    `${matchPath(matchId)}/chat`,
    {
      method: "POST",
      token,
      timeoutMs: 30000,
      body: JSON.stringify({ text })
    }
  );
}

export function askQuestion(
  matchId: string,
  question: string,
  token: string
): Promise<AskResponse> {
  return apiRequest<AskResponse>(
    `${matchPath(matchId)}/ask`,
    {
      method: "POST",
      token,
      timeoutMs: 30000,
      body: JSON.stringify({ question })
    }
  );
}

export function getInningsSummaries(
  matchId: string,
  cycle: number,
  signal?: AbortSignal
): Promise<InningsSummary[]> {
  return apiRequest<InningsSummary[]>(
    `${matchPath(matchId)}/summaries?cycle=${cycle}`,
    { signal }
  );
}
