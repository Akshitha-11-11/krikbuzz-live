
import type { Team } from "../../types/cricket";

export const HYDERABAD_HAWKS: Team = {
  id: "hyh",
  name: "Hyderabad Hawks",
  shortName: "HYH",

  players: [
    {
      id: "hyh-01",
      name: "Arjun Varma",
      role: "batter",
    },
    {
      id: "hyh-02",
      name: "Rohan Reddy",
      role: "batter",
    },
    {
      id: "hyh-03",
      name: "Aditya Rao",
      role: "batter",
    },
    {
      id: "hyh-04",
      name: "Karan Mehta",
      role: "batter",
    },
    {
      id: "hyh-05",
      name: "Vikram Joshi",
      role: "wicket-keeper",
    },
    {
      id: "hyh-06",
      name: "Siddharth Nair",
      role: "all-rounder",
    },
    {
      id: "hyh-07",
      name: "Rahul Desai",
      role: "all-rounder",
    },
    {
      id: "hyh-08",
      name: "Dev Sharma",
      role: "bowler",
    },
    {
      id: "hyh-09",
      name: "Nikhil Kumar",
      role: "bowler",
    },
    {
      id: "hyh-10",
      name: "Aman Singh",
      role: "bowler",
    },
    {
      id: "hyh-11",
      name: "Pranav Iyer",
      role: "bowler",
    },
  ],
};

export const MUMBAI_TITANS: Team = {
  id: "mbt",
  name: "Mumbai Titans",
  shortName: "MBT",

  players: [
    {
      id: "mbt-01",
      name: "Aryan Shah",
      role: "batter",
    },
    {
      id: "mbt-02",
      name: "Kabir Patel",
      role: "batter",
    },
    {
      id: "mbt-03",
      name: "Ishaan Malhotra",
      role: "batter",
    },
    {
      id: "mbt-04",
      name: "Dhruv Kulkarni",
      role: "batter",
    },
    {
      id: "mbt-05",
      name: "Manav Kapoor",
      role: "wicket-keeper",
    },
    {
      id: "mbt-06",
      name: "Neil Fernandes",
      role: "all-rounder",
    },
    {
      id: "mbt-07",
      name: "Yash Verma",
      role: "all-rounder",
    },
    {
      id: "mbt-08",
      name: "Harsh Yadav",
      role: "bowler",
    },
    {
      id: "mbt-09",
      name: "Rishi Pandey",
      role: "bowler",
    },
    {
      id: "mbt-10",
      name: "Varun Das",
      role: "bowler",
    },
    {
      id: "mbt-11",
      name: "Atharv Bhat",
      role: "bowler",
    },
  ],
};

export function createDemoTeams(): [Team, Team] {
  return structuredClone([
    HYDERABAD_HAWKS,
    MUMBAI_TITANS,
  ]);
}
