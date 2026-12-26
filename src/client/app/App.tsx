import { useTheme } from "@/hooks/useTheme";

import {
  useOfflinePersistence
} from "@/hooks/useOfflinePersistence";

import {
  useAudioCommentary
} from "@/hooks/useAudioCommentary";

import {
  MatchDashboard
} from "@/pages/MatchDashboard";

export default function App() {
  useTheme();
  useOfflinePersistence();
  useAudioCommentary();

  return <MatchDashboard />;
}