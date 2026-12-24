
import {
  describe,
  expect,
  it,
} from "vitest";

import {
  createDemoTeams,
  HYDERABAD_HAWKS,
  MUMBAI_TITANS,
} from "../src/server/services/cricket/teams";

import {
  getTeamById,
  getPlayerById,
  getEligibleBowlers,
} from "../src/server/services/cricket/team-utils";

import {
  PLAYERS_PER_TEAM,
} from "../src/server/services/cricket/constants";

describe("Demo cricket teams", () => {
  it("creates exactly two teams", () => {
    const teams = createDemoTeams();

    expect(teams).toHaveLength(2);
  });

  it("contains eleven Hyderabad players", () => {
    expect(
      HYDERABAD_HAWKS.players
    ).toHaveLength(PLAYERS_PER_TEAM);
  });

  it("contains eleven Mumbai players", () => {
    expect(
      MUMBAI_TITANS.players
    ).toHaveLength(PLAYERS_PER_TEAM);
  });

  it("uses unique team IDs", () => {
    const teams = createDemoTeams();

    const ids = teams.map((team) => team.id);

    expect(new Set(ids).size).toBe(2);
  });

  it("uses unique player IDs across teams", () => {
    const teams = createDemoTeams();

    const ids = teams.flatMap(
      (team) =>
        team.players.map((player) => player.id)
    );

    expect(ids).toHaveLength(22);
    expect(new Set(ids).size).toBe(22);
  });

  it("contains one wicket-keeper per team", () => {
    const teams = createDemoTeams();

    for (const team of teams) {
      const keepers = team.players.filter(
        (player) =>
          player.role === "wicket-keeper"
      );

      expect(keepers).toHaveLength(1);
    }
  });

  it("contains six eligible bowlers per team", () => {
    const teams = createDemoTeams();

    for (const team of teams) {
      expect(
        getEligibleBowlers(team)
      ).toHaveLength(6);
    }
  });

  it("returns independent team copies", () => {
    const first = createDemoTeams();
    const second = createDemoTeams();

    first[0].players[0].name = "Modified Player";

    expect(
      second[0].players[0].name
    ).toBe("Arjun Varma");

    expect(
      HYDERABAD_HAWKS.players[0].name
    ).toBe("Arjun Varma");
  });
});

describe("Cricket team utilities", () => {
  it("retrieves a team by ID", () => {
    const teams = createDemoTeams();

    const team = getTeamById(teams, "hyh");

    expect(team.name).toBe("Hyderabad Hawks");
  });

  it("rejects an unknown team ID", () => {
    const teams = createDemoTeams();

    expect(() =>
      getTeamById(teams, "unknown")
    ).toThrow("Unknown team");
  });

  it("retrieves a player by ID", () => {
    const player = getPlayerById(
      HYDERABAD_HAWKS,
      "hyh-01"
    );

    expect(player.name).toBe("Arjun Varma");
  });

  it("rejects an unknown player ID", () => {
    expect(() =>
      getPlayerById(
        HYDERABAD_HAWKS,
        "unknown"
      )
    ).toThrow("Unknown player");
  });

  it("excludes non-bowling roles", () => {
    const bowlers = getEligibleBowlers(
      HYDERABAD_HAWKS
    );

    expect(
      bowlers.every(
        (player) =>
          player.role === "bowler" ||
          player.role === "all-rounder"
      )
    ).toBe(true);
  });

  it("preserves the opening batting order", () => {
    const teams = createDemoTeams();

    for (const team of teams) {
      expect(team.players[0].role).toBe("batter");
      expect(team.players[1].role).toBe("batter");
    }
  });
});
