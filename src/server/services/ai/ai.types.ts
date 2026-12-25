
import type { AITask } from "./ai.config";

export type AIMessageRole =
  | "system"
  | "user"
  | "assistant";

export interface AIMessage {
  role: AIMessageRole;
  content: string;
}

export interface AIRequest {
  task: AITask;
  messages: AIMessage[];
  maxTokens?: number;
  temperature?: number;
}

export interface AIUsage {
  inputTokens: number | null;
  outputTokens: number | null;
  totalTokens: number | null;
  neurons: number | null;
}

export interface AIResponse {
  text: string;
  model: string;
  provider: string;
  usage: AIUsage;
  durationMs: number;
}
