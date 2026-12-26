
import { create } from "zustand";

import type {
  ChatMessage
} from "@/types/engagement";

export const MAX_CHAT_MESSAGES = 100;

interface ChatStore {
  messages: ChatMessage[];

  mergeMessages: (
    messages: ChatMessage[]
  ) => void;

  addMessage: (
    message: ChatMessage
  ) => void;

  clear: () => void;
}

export function mergeChatMessages(
  existing: ChatMessage[],
  incoming: ChatMessage[]
): ChatMessage[] {
  const messages =
    new Map<string, ChatMessage>();

  for (const message of existing) {
    messages.set(message.id, message);
  }

  for (const message of incoming) {
    messages.set(message.id, message);
  }

  return [...messages.values()]
    .sort(
      (a, b) =>
        a.timestamp - b.timestamp ||
        a.id.localeCompare(b.id)
    )
    .slice(-MAX_CHAT_MESSAGES);
}

export const useChatStore =
  create<ChatStore>((set) => ({
    messages: [],

    mergeMessages: (incoming) =>
      set((state) => ({
        messages: mergeChatMessages(
          state.messages,
          incoming
        )
      })),

    addMessage: (message) =>
      set((state) => ({
        messages: mergeChatMessages(
          state.messages,
          [message]
        )
      })),

    clear: () =>
      set({ messages: [] })
  }));
