
import {
  ApiError,
  getErrorMessage
} from "@/services/api";

import { useAuthStore } from "@/stores/auth.store";

export function getEngagementError(
  error: unknown,
  requestToken: string
): string {
  if (error instanceof ApiError) {
    if (error.status === 401) {
      if (
        useAuthStore.getState().token ===
        requestToken
      ) {
        useAuthStore.getState().logout();
      }

      return "Your session expired. Please sign in again.";
    }

    if (error.status === 422) {
      return "Your message was blocked by moderation. Please keep the conversation respectful.";
    }

    if (error.status === 429) {
      const seconds = error.retryAfter;

      return seconds &&
        Number.isFinite(seconds) &&
        seconds > 0
        ? `Too many requests. Try again in ${Math.ceil(seconds)} seconds.`
        : "Too many requests. Please wait before trying again.";
    }

    if (error.status === 503) {
      return "The AI service is temporarily unavailable. Please try again later.";
    }
  }

  return getErrorMessage(error);
}
