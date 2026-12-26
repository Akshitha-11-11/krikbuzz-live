
import {
  LayoutDashboard,
  ClipboardList,
  MessageSquare,
  Target,
  Trophy,
  MessagesSquare,
  Sparkles,
  Settings
} from "lucide-react";

import type {
  DashboardTab
} from "@/types/navigation";

const items = [
  {
    id: "overview",
    label: "Overview",
    icon: LayoutDashboard
  },
  {
    id: "scorecard",
    label: "Scorecard",
    icon: ClipboardList
  },
  {
    id: "commentary",
    label: "Commentary",
    icon: MessageSquare
  },
  {
    id: "predictions",
    label: "Predictions",
    icon: Target
  },
  {
    id: "leaderboard",
    label: "Leaderboard",
    icon: Trophy
  },
  {
    id: "chat",
    label: "Fan chat",
    icon: MessagesSquare
  },
  {
    id: "assistant",
    label: "AI assistant",
    icon: Sparkles
  },
  {
    id: "settings",
    label: "Settings",
    icon: Settings
  }
] as const;

export function Navigation({
  active,
  onChange
}: {
  active: DashboardTab;
  onChange: (tab: DashboardTab) => void;
}) {
  return (
    <nav
      aria-label="Dashboard navigation"
      className="border-b border-border
        bg-surface"
    >
      <div className="mx-auto flex max-w-7xl
        gap-1 overflow-x-auto px-4 sm:px-6">

        {items.map((item) => {
          const selected =
            active === item.id;

          return (
            <button
              key={item.id}
              type="button"
              aria-current={
                selected ? "page" : undefined
              }
              onClick={() => onChange(item.id)}
              className={[
                "flex min-h-13 shrink-0",
                "items-center gap-2",
                "border-b-2 px-3 py-3",
                "text-sm font-medium",
                "transition-colors",

                selected
                  ? "border-accent text-accent"
                  : "border-transparent text-muted hover:text-foreground"
              ].join(" ")}
            >
              <item.icon
                className="size-4"
                aria-hidden="true"
              />

              {item.label}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
