import { describe, expect, it } from "vitest";
import {
  DRAGON_SCORE,
  GROUND,
  HERO_H,
  HERO_X,
  createGame,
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
  return s;
}

function run(s: ReturnType<typeof quietGame>, frames: number) {
  const events: GameEvent[] = [];
  for (let i = 0; i < frames; i++) events.push(...update(s, 1 / 60));
  return events;
}

describe("KIAN RUNNER rules", () => {
  it("landing on a dragon kills it and gives a coin and score", () => {
    const s = quietGame();
    const dragon = spawn(s, "dragon", { x: HERO_X, altitude: 24 });
    dragon.vx = -s.speed; // hold it under the hero
    s.hero.onGround = false;
    s.hero.jumps = 1;
    s.hero.y = dragon.y - HERO_H - 4;
    s.hero.vy = 300;

    const events = run(s, 6);

    expect(events).toContain("stomp");
    expect(dragon.alive).toBe(false);
    expect(s.coins).toBe(1);
    expect(s.bonus).toBe(DRAGON_SCORE);
    expect(s.lives).toBe(2);
    expect(s.hero.vy).toBeLessThan(0);
  });

  it("running into a dragon costs a life and gives nothing", () => {
    const s = quietGame();
    const dragon = spawn(s, "dragon", { x: HERO_X + 20, altitude: 24 });

    const events = run(s, 3);

    expect(events).toContain("hit");
    expect(dragon.alive).toBe(true);
    expect(s.coins).toBe(0);
    expect(s.bonus).toBe(0);
    expect(s.lives).toBe(1);
  });

  it("hard ends on the first hit, easy survives it", () => {
    const hard = quietGame("hard");
    spawn(hard, "pipe", { x: HERO_X });
    expect(run(hard, 2)).toContain("gameOver");
    expect(hard.status).toBe("over");

    const easy = quietGame("easy");
    spawn(easy, "pipe", { x: HERO_X });
    run(easy, 2);
    expect(easy.status).toBe("running");
    expect(easy.lives).toBe(2);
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
});
