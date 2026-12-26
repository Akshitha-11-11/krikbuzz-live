
import {
  Sun,
  Moon,
  Monitor,
  Zap
} from "lucide-react";

import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";

import {
  usePreferencesStore
} from "@/stores/preferences.store";

const themes = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "System", icon: Monitor }
] as const;

export function SettingsPage() {
  const {
    theme,
    liteMode,
    setTheme,
    setLiteMode
  } = usePreferencesStore();

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-2xl font-bold">
          Settings
        </h2>

        <p className="text-sm text-muted">
          Personalize your cricket experience.
        </p>
      </div>

      <Card>
        <h3 className="mb-2 font-semibold">
          Appearance
        </h3>

        <p className="mb-4 text-sm text-muted">
          Choose your preferred color theme.
        </p>

        <div
          role="group"
          aria-label="Color theme"
          className="flex flex-wrap gap-2"
        >
          {themes.map((option) => (
            <Button
              key={option.value}
              variant={
                theme === option.value
                  ? "primary"
                  : "secondary"
              }
              aria-pressed={
                theme === option.value
              }
              onClick={() =>
                setTheme(option.value)
              }
            >
              <option.icon className="size-4" />
              {option.label}
            </Button>
          ))}
        </div>
      </Card>

      <Card>
        <div className="flex items-start
          justify-between gap-4">

          <div>
            <div className="flex
              items-center gap-2">

              <Zap className="size-5 text-accent" />

              <h3 className="font-semibold">
                Lite Mode
              </h3>
            </div>

            <p className="mt-2 text-sm text-muted">
              Reduce visual effects and initial
              delivery history for a lighter
              browsing experience.
            </p>
          </div>

          <Button
            variant={
              liteMode
                ? "primary"
                : "secondary"
            }
            aria-pressed={liteMode}
            onClick={() =>
              setLiteMode(!liteMode)
            }
          >
            {liteMode ? "Enabled" : "Disabled"}
          </Button>
        </div>
      </Card>
    </div>
  );
}
