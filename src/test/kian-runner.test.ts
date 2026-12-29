import { describe, expect, it } from "vitest";
import { normalizeChallenge } from "@/game/challenge";
import {
  BIG_SCALE,
  BIG_TIME,
  CAT_SCORE,
  MAX_LIVES,
  SPEED_TIME,
  GROUND,
  HERO_H,
  HERO_X,
  createGame,
  createCastleGame,
  dive,
  spawnGarlicGroup,
  spawnFloor,
  nextLevel,
  worldOf,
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
  s.nextSpeed = Number.MAX_SAFE_INTEGER;
  s.nextPlatform = Number.MAX_SAFE_INTEGER;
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

  it("a level is finished at 10000 score, and each next level needs 10000 more", () => {
    const s = quietGame();
    s.distance = 99900;
    expect(run(s, 5)).not.toContain("levelClear");
    s.distance = 99990;
    expect(run(s, 5)).toContain("levelClear");
    expect(s.status).toBe("cleared");
    expect(s.level).toBe(0);
    expect(run(s, 5)).toEqual([]); // the run waits during the celebration

    nextLevel(s);
    expect(s.status).toBe("running");
    expect(s.level).toBe(1);
    expect(run(s, 5)).not.toContain("levelClear");
    s.distance = 199990;
    expect(run(s, 5)).toContain("levelClear");
    nextLevel(s);
    expect(s.level).toBe(2);
    expect(worldOf(4)).toBe(4); // the fifth world is the castle
    expect(worldOf(5)).toBe(0); // after the last world they start over
  });

  it("Level 3 leads to swimming Level 4, then Level 5 with the dragon", () => {
    const s = quietGame();
    s.level = 2;
    s.bonus = 30000;
    expect(update(s, 1 / 60)).toContain("levelClear");
    nextLevel(s);
    expect(s.level).toBe(3);
    expect(s.hero.onGround).toBe(false);
    expect(s.hero.y).toBe(230);
    expect(s.boss).toBeNull();
    s.bonus = 40000;
    expect(update(s, 1 / 60)).toContain("levelClear");
    nextLevel(s);
    expect(s.level).toBe(4);
    expect(s.boss?.hp).toBe(3);
  });

  it("the sea allows repeated swim strokes and diving, never ground jumping", () => {
    const s = quietGame();
    s.level = 2;
    s.status = "cleared";
    nextLevel(s);
    s.nextSpawn = s.nextCoins = s.nextGem = s.nextSpeed = s.nextPlatform = Number.MAX_SAFE_INTEGER;
    const initialY = s.hero.y;
    expect(jump(s)).toBe("swim");
    run(s, 10);
    expect(s.hero.y).toBeLessThan(initialY);
    expect(jump(s)).toBe("swim");
    expect(jump(s)).toBe("swim");
    const upperY = s.hero.y;
    expect(dive(s)).toBe("swim");
    run(s, 10);
    expect(s.hero.y).toBeGreaterThan(upperY);
    s.hero.y = GROUND;
    run(s, 1);
    expect(s.hero.onGround).toBe(false);
    expect(jump(s)).toBe("swim");
  });

  it("the diver swims through reef ledges instead of standing on them", () => {
    const s = quietGame();
    s.level = 3;
    const floor = spawn(s, "platform", { x: HERO_X, altitude: 100 });
    s.hero.y = floor.y - HERO_H - 4;
    s.hero.vy = 260;
    s.hero.onGround = false;

    run(s, 8);

    expect(s.hero.y + HERO_H).toBeGreaterThan(floor.y);
    expect(s.hero.onGround).toBe(false);
    expect(s.hero.vy).toBeGreaterThan(0);
    expect(jump(s)).toBe("swim");
  });

  it("the swimming diver can collect underwater K coins and heart gems", () => {
    const s = quietGame();
    s.level = 3;
    s.hero.y = 230;
    s.hero.onGround = false;
    for (const kind of ["coin", "heartGem"] as const) {
      const item = spawn(s, kind, { x: HERO_X + 10 });
      item.y = item.baseY = 240;
    }

    const events = update(s, 1 / 60);

    expect(events).toContain("coin");
    expect(events).toContain("heart");
    expect(s.coins).toBe(1);
    expect(s.bonus).toBe(10);
    expect(s.lives).toBe(4);
    expect(s.hero.onGround).toBe(false);
  });

  it.each(["fish", "jellyfish", "coral"] as const)("sea %s hurts on contact", (kind) => {
    const s = quietGame();
    s.level = 3;
    s.hero.y = 230;
    s.hero.onGround = false;
    const hazard = spawn(s, kind, { x: HERO_X + 10 });
    hazard.y = hazard.baseY = s.hero.y;
    expect(update(s, 1 / 60)).toContain("hit");
    expect(s.lives).toBe(2);
    expect(hazard.alive).toBe(true);
  });

  it("sea spawning uses fish, jellyfish and coral instead of land enemies", () => {
    const kinds = [0.1, 0.6, 0.9].map((r) => {
      const s = createGame("normal", () => r);
      s.level = 3;
      s.nextSpawn = 0;
      update(s, 1 / 60);
      return s.entities[0]?.kind;
    });
    expect(kinds).toEqual(["fish", "jellyfish", "coral"]);
  });

  it("progression enters Dragon Castle as Level 5 with a live dragon", () => {
    const s = quietGame();
    s.level = 3;
    s.status = "cleared";
    nextLevel(s);
    expect(s.level).toBe(4);
    expect(s.boss?.hp).toBe(3);
    expect(s.rescued).toBe(false);
  });

  it("three head stomps defeat the dragon, award the level score and free the princess", () => {
    const s = createCastleGame("normal");
    const boss = s.boss!;
    boss.nextFire = 100;
    for (let hit = 0; hit < 3; hit++) {
      boss.x = HERO_X + 18;
      boss.cooldown = 0;
      s.hero.y = boss.y - HERO_H - 3;
      s.hero.vy = 300;
      s.hero.onGround = false;
      expect(update(s, 1 / 60)).toContain("dragonHit");
      expect(boss.hp).toBe(2 - hit);
    }
    expect(s.rescued).toBe(true);
    expect(s.status).toBe("won");
    expect(s.score).toBeGreaterThanOrEqual(50000);
    expect(s.lives).toBe(3);
    expect(update(s, 1)).toEqual([]);
  });

  it("score alone cannot rescue the princess while the dragon is alive", () => {
    const s = createCastleGame("easy");
    s.bonus = 50000;
    expect(update(s, 1 / 60)).not.toContain("win");
    expect(s.status).toBe("running");
    expect(s.rescued).toBe(false);
  });

  it("dragon contact and fireballs hurt the hero, with invulnerability between hits", () => {
    const s = createCastleGame("normal");
    s.invuln = 0;
    s.boss!.x = HERO_X + 18;
    expect(update(s, 1 / 60)).toContain("hit");
    expect(s.lives).toBe(2);
    expect(update(s, 1 / 60)).not.toContain("hit");
    s.boss!.x = 600;
    s.invuln = 0;
    spawn(s, "fireball", { x: HERO_X + 10, altitude: 12 });
    expect(update(s, 1 / 60)).toContain("hit");
    expect(s.lives).toBe(1);
  });

  it("the dragon breathes fire and cannot take repeated damage during its cooldown", () => {
    const s = createCastleGame("normal");
    s.boss!.nextFire = 0;
    expect(update(s, 1 / 60)).toContain("dragonFire");
    expect(s.entities.some((e) => e.kind === "fireball")).toBe(true);
    s.boss!.x = HERO_X + 18;
    s.boss!.cooldown = 1;
    s.hero.y = s.boss!.y - HERO_H - 3;
    s.hero.vy = 300;
    expect(update(s, 1 / 60)).not.toContain("dragonHit");
    expect(s.boss!.hp).toBe(3);
  });

  it("garlic comes in groups of one to three", () => {
    const sizes = [0, 0.5, 0.99].map((r) => {
      const s = createGame("normal", () => r);
      return spawnGarlicGroup(s).length;
    });
    expect(sizes).toEqual([1, 2, 3]);
  });

  it("garlic chases the hero: it sprints when close and leaps after him when he jumps", () => {
    const s = quietGame();
    const far = spawn(s, "garlic", { x: HERO_X + 700 });
    const near = spawn(s, "garlic", { x: HERO_X + 250 });
    const farStart = far.x;
    const nearStart = near.x;
    run(s, 4);
    expect(nearStart - near.x).toBeGreaterThan(farStart - far.x);
    expect(near.y).toBe(near.baseY); // stays on the ground while the hero runs

    jump(s);
    run(s, 4);
    expect(near.y).toBeLessThan(near.baseY);
    expect(far.y).toBe(far.baseY);
  });

  it("garlic hurts on contact, even when the hero lands on it", () => {
    const s = quietGame();
    const garlic = spawn(s, "garlic", { x: HERO_X + 30 });
    s.hero.onGround = false;
    s.hero.jumps = 2;
    s.hero.y = garlic.y - HERO_H - 4;
    s.hero.vy = 300;

    const events = run(s, 6);

    expect(events).toContain("hit");
    expect(events).not.toContain("stomp");
    expect(garlic.alive).toBe(true);
    expect(s.lives).toBe(2);
    expect(s.bonus).toBe(0);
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

  it("a lightning bolt makes the hero faster when he collects it", () => {
    const normal = quietGame();
    const boosted = quietGame();
    spawn(boosted, "speedBolt", { x: HERO_X + 10, altitude: 10 });

    expect(run(boosted, 2)).toContain("speed");
    expect(boosted.speedBoost).toBeGreaterThan(SPEED_TIME - 0.1);
    run(normal, 60);
    run(boosted, 60);
    const normalStart = normal.distance;
    const boostedStart = boosted.distance;
    run(normal, 60);
    run(boosted, 60);

    expect(boosted.distance - boostedStart).toBeGreaterThan((normal.distance - normalStart) * 1.4);
  });

  it("the lightning-bolt speed boost ends after exactly 12 seconds", () => {
    const s = quietGame();
    s.speedBoost = SPEED_TIME;

    expect(run(s, SPEED_TIME * 60 - 1)).not.toContain("speedEnd");
    expect(s.speedBoost).toBeGreaterThan(0);
    expect(run(s, 1)).toContain("speedEnd");
    expect(s.speedBoost).toBe(0);
  });

  it("a floating floor carries a row of coins and a gem on its top", () => {
    const s = quietGame();
    const floor = spawnFloor(s);
    const riders = s.entities.filter((e) => e.kind !== "platform");

    expect(floor.kind).toBe("platform");
    expect(riders.filter((e) => e.kind === "coin").length).toBeGreaterThanOrEqual(3);
    expect(riders.filter((e) => e.kind === "heartGem" || e.kind === "growGem")).toHaveLength(1);
    for (const item of riders) {
      expect(item.y + item.h).toBe(floor.y);
      expect(item.x).toBeGreaterThanOrEqual(floor.x);
      expect(item.x + item.w).toBeLessThanOrEqual(floor.x + floor.w);
    }
  });

  it("the hero lands on a floating floor and can jump from it", () => {
    const s = quietGame();
    const floor = spawn(s, "platform", { x: HERO_X, altitude: 100 });
    s.hero.onGround = false;
    s.hero.jumps = 2;
    s.hero.y = floor.y - HERO_H - 24;
    s.hero.vy = 300;

    run(s, 8);

    expect(s.hero.onGround).toBe(true);
    expect(s.hero.y).toBe(floor.y - HERO_H);
    expect(s.hero.vy).toBe(0);
    expect(jump(s)).toBe("jump");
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
