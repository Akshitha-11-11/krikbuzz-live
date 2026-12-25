
import type {
  AIRequest,
  AIResponse,
} from "../ai.types";

export interface AIProvider {
  readonly name: string;

  generate(
    request: AIRequest
  ): Promise<AIResponse>;
}
