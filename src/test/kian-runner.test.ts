import { describe, expect, it } from "vitest";
import { normalizeChallenge } from "@/game/challenge";
import {
  BIG_SCALE,
  BIG_TIME,
  CAT_SCORE,
  MAX_LIVES,
  GROUND,
  HERO_H,
  HERO_X,
  createGame,
  heroSize,
  jump,
  spawn,
  update,
  type Difficulty,
  type GameEvent,
} from "@/game/engine";

function quietGame(difficulty: Difficulty = "normal") {
  const s = createGame(difficulty, () => 0.5);
  s.nextSpawn = Number.MAX_SAFE_INTEGER;
  s.nextCoins = Number.MAX_SAFE_INTEGER;
  s.nextGem = Number.MAX_SAFE_INTEGER;
  return s;
}

function run(s: ReturnType<typeof quietGame>, frames: number) {
  const events: GameEvent[] = [];
  for (let i = 0; i < frames; i++) events.push(...update(s, 1 / 60));
  return events;
}

describe("KIAN RUNNER rules", () => {
  it("landing on a cat kills it and gives a coin and score", () => {
    const s = quietGame();
    const cat = spawn(s, "cat", { x: HERO_X, altitude: 24 });
    cat.vx = -s.speed; // hold it under the hero
    s.hero.onGround = false;
    s.hero.jumps = 1;
    s.hero.y = cat.y - HERO_H - 4;
    s.hero.vy = 300;

    const events = run(s, 6);

    expect(events).toContain("stomp");
    expect(cat.alive).toBe(false);
    expect(s.coins).toBe(1);
    expect(s.bonus).toBe(CAT_SCORE);
    expect(s.lives).toBe(3);
    expect(s.hero.vy).toBeLessThan(0);
  });

  it("running into a cat costs a life and gives nothing", () => {
    const s = quietGame();
    const cat = spawn(s, "cat", { x: HERO_X + 20, altitude: 24 });

    const events = run(s, 3);

    expect(events).toContain("hit");
    expect(cat.alive).toBe(true);
    expect(s.coins).toBe(0);
    expect(s.bonus).toBe(0);
    expect(s.lives).toBe(2);
  });

  it("every level of difficulty starts with 3 hearts, and losing the last one ends the run", () => {
    for (const d of ["easy", "normal", "hard"] as const) {
      expect(createGame(d).lives).toBe(3);
    }
    const s = quietGame("hard");
    spawn(s, "cactus", { x: HERO_X });
    run(s, 2);
    expect(s.status).toBe("running");
    expect(s.lives).toBe(2);

    s.lives = 1;
    s.invuln = 0;
    spawn(s, "cactus", { x: HERO_X });
    expect(run(s, 2)).toContain("gameOver");
    expect(s.status).toBe("over");
  });

  it("the next level starts at 600 score, and the third at 1500", () => {
    const s = quietGame();
    expect(s.level).toBe(0);
    s.distance = 5990;
    expect(run(s, 5)).toContain("levelUp");
    expect(s.level).toBe(1);
    s.distance = 14990;
    expect(run(s, 5)).toContain("levelUp");
    expect(s.level).toBe(2);
  });

  it("allows one extra jump in the air", () => {
    const s = quietGame();
    expect(jump(s)).toBe("jump");
    run(s, 5);
    expect(jump(s)).toBe("doubleJump");
    expect(jump(s)).toBeNull();
    run(s, 120);
    expect(s.hero.y).toBe(GROUND - HERO_H);
    expect(jump(s)).toBe("jump");
  });

  it("a heart gem gives one more life, up to the limit", () => {
    const s = quietGame("easy");
    spawn(s, "heartGem", { x: HERO_X + 10, altitude: 10 });
    expect(run(s, 2)).toContain("heart");
    expect(s.lives).toBe(4);

    s.lives = MAX_LIVES;
    spawn(s, "heartGem", { x: HERO_X + 10, altitude: 10 });
    run(s, 2);
    expect(s.lives).toBe(MAX_LIVES);
  });

  it("a grow gem makes the hero bigger, and big he smashes a cactus without losing a life", () => {
    const s = quietGame("hard");
    spawn(s, "growGem", { x: HERO_X + 10, altitude: 10 });
    expect(run(s, 2)).toContain("grow");
    expect(heroSize(s).h).toBe(HERO_H * BIG_SCALE);
    expect(s.hero.y).toBe(GROUND - HERO_H * BIG_SCALE);

    const cactus = spawn(s, "cactus", { x: HERO_X + 20 });
    expect(run(s, 3)).toContain("smash");
    expect(cactus.alive).toBe(false);
    expect(s.lives).toBe(3);
    expect(s.status).toBe("running");

    const events = run(s, Math.ceil(BIG_TIME * 60) + 5);
    expect(events).toContain("shrink");
    expect(heroSize(s).h).toBe(HERO_H);
    expect(s.hero.y).toBe(GROUND - HERO_H);
  });

  it("an AI challenge is kept within playable limits", () => {
    const c = normalizeChallenge({
      name: "Chaos",
      tagline: "x",
      startSpeed: 5000,
      maxSpeed: 10,
      lives: 99,
      flyingCatShare: 7,
      goalKind: "cats",
      goalTarget: 100000,
    });
    expect(c.config.startSpeed).toBe(600);
    expect(c.config.maxSpeed).toBeGreaterThan(c.config.startSpeed);
    expect(c.config.lives).toBe(5);
    expect(c.config.catChance).toBe(0.9);
    expect(c.goal).toEqual({ kind: "cats", target: 30 });
    expect(normalizeChallenge(null).config.lives).toBe(2);
  });

  it("reaching the challenge goal wins the run", () => {
    const c = normalizeChallenge({ goalKind: "cats", goalTarget: 3 });
    const s = createGame("normal", () => 0.5, c);
    s.nextSpawn = s.nextCoins = s.nextGem = Number.MAX_SAFE_INTEGER;
    s.cats = 2;
    expect(run(s, 2)).not.toContain("win");
    s.cats = 3;
    expect(run(s, 1)).toContain("win");
    expect(s.status).toBe("won");
  });
});
