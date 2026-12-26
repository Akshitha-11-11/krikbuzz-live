
import { useEffect } from "react";
import { usePreferencesStore } from
  "@/stores/preferences.store";

export function useTheme(): void {
  const theme = usePreferencesStore(
    (state) => state.theme
  );

  const liteMode = usePreferencesStore(
    (state) => state.liteMode
  );

  useEffect(() => {
    const media = window.matchMedia(
      "(prefers-color-scheme: dark)"
    );

    const applyTheme = () => {
      const resolvedTheme =
        theme === "system"
          ? media.matches
            ? "dark"
            : "light"
          : theme;

      document.documentElement.dataset.theme =
        resolvedTheme;

      document
        .querySelector('meta[name="theme-color"]')
        ?.setAttribute(
          "content",
          resolvedTheme === "dark"
            ? "#0b1018"
            : "#f4f6f8"
        );
    };

    applyTheme();

    media.addEventListener("change", applyTheme);

    return () => {
      media.removeEventListener(
        "change",
        applyTheme
      );
    };
  }, [theme]);

  useEffect(() => {
    document.documentElement.dataset.lite =
      String(liteMode);
  }, [liteMode]);
}
