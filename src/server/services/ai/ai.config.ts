
export const AI_MODELS = Object.freeze({
  primary: "@cf/ibm-granite/granite-4.0-h-micro",
  fallback: "@cf/google/gemma-4-26b-a4b-it",
});

export const AI_CONFIG = Object.freeze({
  requestTimeoutMs: 10000,
  maxRetries: 1,

  dailyNeuronLimit: 10000,
  dailyNeuronBudget: 8000,

  temperature: 0.1,
});

export const AI_TASK_CONFIG = Object.freeze({
  commentary: {
    maxTokens: 256,
    temperature: 0.1,
  },

  moderation: {
    maxTokens: 64,
    temperature: 0,
  },

  ask: {
    maxTokens: 384,
    temperature: 0.1,
  },

  summary: {
    maxTokens: 256,
    temperature: 0.1,
  },
});

export type AITask = keyof typeof AI_TASK_CONFIG;
