
import { create } from "zustand";
import { persist } from "zustand/middleware";

export type ThemePreference =
  | "light"
  | "dark"
  | "system";

interface PreferencesState {
  theme: ThemePreference;
  liteMode: boolean;
  audioCommentary: boolean;

  setTheme: (theme: ThemePreference) => void;
  setLiteMode: (enabled: boolean) => void;
  setAudioCommentary: (enabled: boolean) => void;
}

export const usePreferencesStore =
  create<PreferencesState>()(
    persist(
      (set) => ({
        theme: "system",
        liteMode: false,
        audioCommentary: false,

        setTheme: (theme) => set({ theme }),

        setLiteMode: (liteMode) =>
          set({ liteMode }),

        setAudioCommentary: (audioCommentary) =>
          set({ audioCommentary })
      }),
      {
        name: "krikbuzz-preferences",
        version: 1
      }
    )
  );
