// An AI-made challenge: what the model may choose, and the limits that keep it playable.
// Safe to import from both the browser and the server.
import type { DifficultyConfig, Goal } from "./engine";

export const PLAY_STYLE_MAX = 300;

export interface Challenge {
  name: string;
  tagline: string;
  config: DifficultyConfig;
  goal: Goal;
}

/** What the model is asked to return. */
export const CHALLENGE_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: [
    "name",
    "tagline",
    "startSpeed",
    "maxSpeed",
    "acceleration",
    "secondsBetweenObstacles",
    "lives",
    "flyingCatShare",
    "cactusShare",
    "secondsBetweenCoinRows",
    "secondsBetweenGems",
    "goalKind",
    "goalTarget",
  ],
  properties: {
    name: { type: "string", description: "Catchy challenge name, at most 24 characters" },
    tagline: { type: "string", description: "One short sentence saying why it fits the player" },
    startSpeed: {
      type: "number",
      description: "Run speed at the start, 220 (calm) to 600 (frantic)",
    },
    maxSpeed: { type: "number", description: "Top run speed, 400 to 950" },
    acceleration: { type: "number", description: "Speed gained per second, 2 to 14" },
    secondsBetweenObstacles: {
      type: "number",
      description: "Average gap between obstacles, 0.9 (dense) to 2.6 (relaxed)",
    },
    lives: { type: "integer", description: "Starting lives, 1 to 5" },
    flyingCatShare: {
      type: "number",
      description: "Share of obstacles that are flying cats the hero can kick, 0 to 0.9",
    },
    cactusShare: {
      type: "number",
      description: "Share of ground obstacles that are cactuses (must be jumped over), 0 to 1",
    },
    secondsBetweenCoinRows: { type: "number", description: "1.5 (coin rain) to 8 (rare)" },
    secondsBetweenGems: { type: "number", description: "5 (frequent power-ups) to 25 (rare)" },
    goalKind: { type: "string", enum: ["score", "coins", "cats"] },
    goalTarget: {
      type: "integer",
      description: "Goal to win: score 500-5000, coins 10-80, or cats kicked 3-30",
    },
  },
} as const;

const clamp = (v: unknown, min: number, max: number, fallback: number) => {
  const n = typeof v === "number" && Number.isFinite(v) ? v : fallback;
  return Math.min(max, Math.max(min, n));
};

const GOAL_LIMITS = {
  score: [500, 5000, 1500],
  coins: [10, 80, 25],
  cats: [3, 30, 8],
} as const;

/** Turns whatever the model returned into a challenge the game can always run. */
export function normalizeChallenge(raw: unknown): Challenge {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const text = (v: unknown, max: number, fallback: string) =>
    (typeof v === "string" && v.trim() ? v.trim() : fallback).slice(0, max);

  const startSpeed = clamp(r["startSpeed"], 220, 600, 380);
  const maxSpeed = Math.max(startSpeed + 60, clamp(r["maxSpeed"], 400, 950, 680));
  const gap = clamp(r["secondsBetweenObstacles"], 0.9, 2.6, 1.5);
  const coins = clamp(r["secondsBetweenCoinRows"], 1.5, 8, 4);
  const gems = clamp(r["secondsBetweenGems"], 5, 25, 14);
  const kind = r["goalKind"] === "coins" || r["goalKind"] === "cats" ? r["goalKind"] : "score";
  const [gMin, gMax, gDefault] = GOAL_LIMITS[kind];
  const name = text(r["name"], 24, "Custom challenge");

  return {
    name,
    tagline: text(r["tagline"], 140, "A run made just for you."),
    config: {
      label: name,
      startSpeed,
      maxSpeed,
      accel: clamp(r["acceleration"], 2, 14, 7),
      spawnMin: gap * 0.75,
      spawnMax: gap * 1.25,
      lives: Math.round(clamp(r["lives"], 1, 5, 2)),
      catChance: clamp(r["flyingCatShare"], 0, 0.9, 0.45),
      cactusShare: clamp(r["cactusShare"], 0, 1, 0.55),
      garlicShare: 0.25,
      coinGap: [coins * 0.7, coins * 1.3],
      gemGap: [gems * 0.75, gems * 1.25],
    },
    goal: { kind, target: Math.round(clamp(r["goalTarget"], gMin, gMax, gDefault)) },
  };
}
