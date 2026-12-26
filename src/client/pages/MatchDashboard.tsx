import { useState, useEffect } from "react";
import { Header } from "@/components/layout/Header";
import { Navigation } from "@/components/layout/Navigation";

import { Scoreboard } from "@/components/scoreboard/Scoreboard";
import { CurrentPlayers } from "@/components/scorecard/CurrentPlayers";
import { FullScorecard } from "@/components/scorecard/FullScorecard";
import { CommentaryFeed } from "@/components/commentary/CommentaryFeed";

import { SettingsPage } from "@/pages/SettingsPage";

import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import { ErrorState } from "@/components/ui/ErrorState";

import { useMatchBootstrap } from "@/hooks/useMatchBootstrap";
import { useRealtime } from "@/hooks/useRealtime";
import { useAwaySummary } from "@/hooks/useAwaySummary";

import { useMatchStore } from "@/stores/match.store";
import { useAuthStore } from "@/stores/auth.store";

import type { DashboardTab } from "@/types/navigation";

import { PredictionPanel } from "@/components/predictions/PredictionPanel";
import { Leaderboard } from "@/components/leaderboard/Leaderboard";
import { AdminPanel } from "@/components/admin/AdminPanel";
import { ChatPanel } from "@/components/chat/ChatPanel";
import { AssistantPanel } from "@/components/assistant/AssistantPanel";

import { InningsHighlights } from "@/components/summary/InningsHighlights";

import { OfflineBanner } from "@/components/pwa/OfflineBanner";
import { InstallApp } from "@/components/pwa/InstallApp";

import { AwaySummaryCard } from "@/components/insights/AwaySummaryCard";
import { FanPulseCard } from "@/components/insights/FanPulseCard";

import { AudioCommentaryControl } from "@/components/speech/AudioCommentaryControl";
import { WicketNotifications } from "@/components/notifications/WicketNotifications";

export function MatchDashboard() {
  const [active, setActive] =
    useState<DashboardTab>("overview");

  const { retry } = useMatchBootstrap();

  const match = useMatchStore(
    (state) => state.match
  );

  const balls = useMatchStore(
    (state) => state.balls
  );

  const loading = useMatchStore(
    (state) => state.loading
  );

  const accountId = useAuthStore(
    (state) => state.user?.id
  );

  const error = useMatchStore(
    (state) => state.error
  );

  const connection = useMatchStore(
    (state) => state.connection
  );

  // Maintain one realtime connection.
  useRealtime(
    match?.id,
    Boolean(match) && !loading
  );

  const { summary, dismiss } =
    useAwaySummary(match?.id);
    useEffect(() => {
  const frame = window.requestAnimationFrame(() => {
    const section = document.getElementById(
      `panel-${active}`
    );

    if (section) {
      section.scrollIntoView({
        behavior: "instant",
        block: "start"
      });
    }
  });

  return () => {
    window.cancelAnimationFrame(frame);
  };
}, [active]);

  return (
    <div className="min-h-screen bg-canvas">

      <a
        href="#main-content"
        className="sr-only focus:not-sr-only
          focus:absolute focus:z-50
          focus:bg-surface focus:p-3"
      >
        Skip to main content
      </a>

      <Header
        connection={connection}
        onSettings={() => setActive("settings")}
      />

      <Navigation
        active={active}
        onChange={setActive}
      />

      <main
        id="main-content"
        className="mx-auto max-w-7xl
          space-y-5 px-4 py-5 sm:px-6"
      >

        {active === "settings" ? (
          <SettingsPage />

        ) : loading && !match ? (
          <DashboardSkeleton />

        ) : !match ? (
          <ErrorState
            title="Unable to load match"
            message={
              error ??
              "Match information is unavailable."
            }
            onRetry={retry}
          />

        ) : (
          <>

            {/* Match heading */}

            <div className="flex flex-wrap
              items-center justify-between gap-3">

              <div>
                <p className="text-xs font-semibold
                  uppercase tracking-wider text-accent">
                  Krikbuzz cricket arena
                </p>

                <h2 className="mt-1 text-xl
                  font-bold sm:text-2xl">

                  {match.teams[0].shortName}
                  {" vs "}
                  {match.teams[1].shortName}

                </h2>

                <p className="text-sm text-muted">
                  {match.config.format}
                  {" · "}
                  Demo match #{match.cycle}
                </p>
              </div>

              <Button
                variant="secondary"
                onClick={retry}
                loading={loading}
              >
                Refresh snapshot
              </Button>

            </div>

            {/* Error feedback */}

            {error && (
              <div
                role="alert"
                className="rounded-lg border
                  border-danger p-3
                  text-sm text-danger"
              >
                {error}
              </div>
            )}

            {/* Audio controls */}

            <div className="flex justify-end">
              <AudioCommentaryControl />
            </div>

            {/* Connectivity and catch-up */}

            <OfflineBanner onRetry={retry} />

            {/* Catch-up summary on Overview */}

{active === "overview" && summary && (
  <AwaySummaryCard
    summary={summary}
    onDismiss={dismiss}
  />
)}

{/* Scoreboard on cricket-focused tabs */}

{(
  active === "overview" ||
  active === "scorecard" ||
  active === "commentary"
) && (
  <Scoreboard
    match={match}
    balls={balls}
  />
)}

            {/* Overview tab */}

            {active === "overview" && (
              <div className="grid items-start
                gap-5 lg:grid-cols-5">

                {/* Main column */}

                <div className="min-w-0
                  space-y-5 lg:col-span-3">

                  <CurrentPlayers match={match} />

                  <CommentaryFeed
                    match={match}
                    balls={balls}
                  />

                </div>

                {/* Single sidebar */}

                <aside className="min-w-0
                  space-y-5 lg:col-span-2">

                  <AdminPanel matchId={match.id} />

                  <FanPulseCard
                    match={match}
                    balls={balls}
                  />

                  <InningsHighlights match={match} />

                  <WicketNotifications />

                  <InstallApp />

                  {/* Match information */}

                  <Card>

                    <h3 className="font-semibold">
                      Match information
                    </h3>

                    <dl className="mt-4
                      space-y-3 text-sm">

                      {[
                        [
                          "Format",
                          match.config.format
                        ],
                        [
                          "Match cycle",
                          match.cycle
                        ],
                        [
                          "Overs per innings",
                          match.config.oversPerInnings
                        ],
                        [
                          "Delivery interval",
                          `${match.config.deliveryIntervalMs / 1000}s`
                        ],
                        [
                          "Latest sequence",
                          match.sequence
                        ]
                      ].map(([label, value]) => (
                        <div
                          key={label}
                          className="flex
                            justify-between gap-3"
                        >

                          <dt className="text-muted">
                            {label}
                          </dt>

                          <dd className="font-medium
                            tabular-nums">
                            {value}
                          </dd>

                        </div>
                      ))}

                    </dl>

                  </Card>

                  {/* Quick navigation */}

                  <Card>

                    <h3 className="mb-3 font-semibold">
                      Explore the match
                    </h3>

                    <div className="grid gap-2">

                      <Button
                        variant="secondary"
                        onClick={() =>
                          setActive("scorecard")
                        }
                      >
                        Full scorecard
                      </Button>

                      <Button
                        variant="secondary"
                        onClick={() =>
                          setActive("commentary")
                        }
                      >
                        Ball-by-ball commentary
                      </Button>

                    </div>

                  </Card>

                </aside>

              </div>
            )}

            {/* Scorecard tab */}

            {active === "scorecard" && (
              <FullScorecard
                key={match.cycle}
                match={match}
              />
            )}

            {/* Commentary tab */}

            {active === "commentary" && (
              <CommentaryFeed
                match={match}
                balls={balls}
              />
            )}

            {/* Predictions tab */}

{active === "predictions" && (
  <section
    id="panel-predictions"
    className="scroll-mt-24"
  >
    <PredictionPanel
      key={`${match.cycle}:${match.currentInnings}`}
      match={match}
      balls={balls}
    />
  </section>
)}

{/* Leaderboard tab */}

{active === "leaderboard" && (
  <section
    id="panel-leaderboard"
    className="scroll-mt-24"
  >
    <Leaderboard matchId={match.id} />
  </section>
)}

{/* Fan chat tab */}

{active === "chat" && (
  <section
    id="panel-chat"
    className="scroll-mt-24"
  >
    <ChatPanel
      key={match.id}
      matchId={match.id}
    />
  </section>
)}

{/* AI assistant tab */}

{active === "assistant" && (
  <section
    id="panel-assistant"
    className="scroll-mt-24"
  >
    <AssistantPanel
      key={`${match.id}:${accountId ?? "guest"}`}
      matchId={match.id}
    />
  </section>
)}

            {/* Fan chat tab */}

            {active === "chat" && (
              <ChatPanel
                key={match.id}
                matchId={match.id}
              />
            )}

            {/* AI assistant tab */}

            {active === "assistant" && (
              <AssistantPanel
                key={`${match.id}:${accountId ?? "guest"}`}
                matchId={match.id}
              />
            )}

          </>
        )}

      </main>

      <footer className="mx-auto max-w-7xl
        px-4 py-6 text-center text-xs text-muted">

        Krikbuzz Live · Simulated cricket ·
        AI-assisted insights

      </footer>

    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading match"
      className="space-y-5"
    >

      <Skeleton className="h-8 w-48" />

      <Skeleton className="h-80 w-full" />

      <div className="grid gap-5 lg:grid-cols-2">

        <Skeleton className="h-64 w-full" />

        <Skeleton className="h-64 w-full" />

      </div>

    </div>
  );
}