// KIAN RUNNER game rules. Pure logic: no canvas, no audio, so it can be tested.

export const W = 960;
export const H = 540;
export const GROUND = 440;
export const HERO_X = 140;
export const HERO_W = 44;
export const HERO_H = 56;

const GRAVITY = 2600;
const JUMP_V = -900;
const DOUBLE_JUMP_V = -780;
const BOUNCE_V = -760;
const INVULN_TIME = 1.5;

export const DRAGON_SCORE = 100;
export const SLIME_SCORE = 50;
export const COIN_SCORE = 10;

export type Difficulty = "easy" | "normal" | "hard";

export interface DifficultyConfig {
  label: string;
  startSpeed: number;
  maxSpeed: number;
  accel: number;
  spawnMin: number;
  spawnMax: number;
  lives: number;
  dragonChance: number;
}

export const DIFFICULTY: Record<Difficulty, DifficultyConfig> = {
  easy: {
    label: "Easy",
    startSpeed: 300,
    maxSpeed: 520,
    accel: 4,
    spawnMin: 1.5,
    spawnMax: 2.4,
    lives: 3,
    dragonChance: 0.35,
  },
  normal: {
    label: "Normal",
    startSpeed: 380,
    maxSpeed: 680,
    accel: 7,
    spawnMin: 1.1,
    spawnMax: 1.9,
    lives: 2,
    dragonChance: 0.45,
  },
  hard: {
    label: "Hard",
    startSpeed: 470,
    maxSpeed: 860,
    accel: 11,
    spawnMin: 0.9,
    spawnMax: 1.5,
    lives: 1,
    dragonChance: 0.5,
  },
};

export type EntityKind = "dragon" | "pipe" | "slime" | "coin";
export type GameEvent = "jump" | "doubleJump" | "stomp" | "coin" | "hit" | "gameOver";

export interface Entity {
  id: number;
  kind: EntityKind;
  x: number;
  y: number;
  w: number;
  h: number;
  baseY: number;
  phase: number;
  vx: number;
  vy: number;
  alive: boolean;
  variant: number;
}

export interface Popup {
  x: number;
  y: number;
  text: string;
  t: number;
}

export interface GameState {
  difficulty: Difficulty;
  status: "running" | "over";
  time: number;
  distance: number;
  speed: number;
  bonus: number;
  score: number;
  coins: number;
  lives: number;
  invuln: number;
  hero: { y: number; vy: number; onGround: boolean; jumps: number };
  entities: Entity[];
  popups: Popup[];
  nextSpawn: number;
  nextCoins: number;
  nextId: number;
  rng: () => number;
}

export function createGame(difficulty: Difficulty, rng: () => number = Math.random): GameState {
  const cfg = DIFFICULTY[difficulty];
  return {
    difficulty,
    status: "running",
    time: 0,
    distance: 0,
    speed: cfg.startSpeed,
    bonus: 0,
    score: 0,
    coins: 0,
    lives: cfg.lives,
    invuln: 0,
    hero: { y: GROUND - HERO_H, vy: 0, onGround: true, jumps: 0 },
    entities: [],
    popups: [],
    nextSpawn: cfg.startSpeed * 1.5,
    nextCoins: cfg.startSpeed * 2.5,
    nextId: 1,
    rng,
  };
}

/** Jump from the ground, or once more in the air. */
export function jump(s: GameState): GameEvent | null {
  if (s.status !== "running") return null;
  const h = s.hero;
  if (h.onGround) {
    h.vy = JUMP_V;
    h.onGround = false;
    h.jumps = 1;
    return "jump";
  }
  if (h.jumps < 2) {
    h.vy = DOUBLE_JUMP_V;
    h.jumps = 2;
    return "doubleJump";
  }
  return null;
}

export function spawn(
  s: GameState,
  kind: EntityKind,
  opts: { x?: number; altitude?: number; tall?: boolean } = {},
): Entity {
  const x = opts.x ?? W + 40;
  const altitude = opts.altitude ?? 0;
  let w = 28;
  let h = 28;
  let vx = 0;
  if (kind === "dragon") {
    w = 76;
    h = 48;
    vx = 60 + s.rng() * 100;
  } else if (kind === "pipe") {
    w = 56;
    h = opts.tall ? 92 : 64;
  } else if (kind === "slime") {
    w = 44;
    h = 40;
    vx = 40;
  }
  const y = GROUND - altitude - h;
  const e: Entity = {
    id: s.nextId++,
    kind,
    x,
    y,
    w,
    h,
    baseY: y,
    phase: 0,
    vx,
    vy: 0,
    alive: true,
    variant: Math.floor(s.rng() * 3),
  };
  s.entities.push(e);
  return e;
}

const DRAGON_ALTITUDES = [24, 84, 150] as const;

function spawnHazard(s: GameState) {
  const cfg = DIFFICULTY[s.difficulty];
  const r = s.rng();
  if (r < cfg.dragonChance) {
    const altitude = DRAGON_ALTITUDES[Math.floor(s.rng() * DRAGON_ALTITUDES.length)] ?? 84;
    spawn(s, "dragon", { altitude });
  } else if (r < cfg.dragonChance + (1 - cfg.dragonChance) * 0.55) {
    spawn(s, "pipe", { tall: s.rng() < 0.35 });
  } else {
    spawn(s, "slime");
  }
}

function spawnCoins(s: GameState) {
  const n = 3 + Math.floor(s.rng() * 3);
  for (let i = 0; i < n; i++) {
    const arc = Math.sin((i / (n - 1)) * Math.PI) * 60;
    const coin = spawn(s, "coin", { x: W + 40 + i * 44, altitude: 60 + arc });
    coin.phase = i * 0.5;
  }
}

function overlaps(
  ax: number,
  ay: number,
  aw: number,
  ah: number,
  bx: number,
  by: number,
  bw: number,
  bh: number,
) {
  return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}

function popup(s: GameState, e: Entity, text: string) {
  s.popups.push({ x: e.x + e.w / 2, y: e.y, text, t: 0 });
}

export function update(s: GameState, rawDt: number): GameEvent[] {
  if (s.status !== "running") return [];
  const dt = Math.min(rawDt, 0.05);
  const events: GameEvent[] = [];
  const cfg = DIFFICULTY[s.difficulty];

  s.time += dt;
  s.speed = Math.min(cfg.maxSpeed, s.speed + cfg.accel * dt);
  const dx = s.speed * dt;
  s.distance += dx;
  s.invuln = Math.max(0, s.invuln - dt);

  // Hero physics
  const hero = s.hero;
  hero.vy += GRAVITY * dt;
  hero.y += hero.vy * dt;
  if (hero.y >= GROUND - HERO_H) {
    hero.y = GROUND - HERO_H;
    hero.vy = 0;
    hero.onGround = true;
    hero.jumps = 0;
  }

  // Spawning
  s.nextSpawn -= dx;
  if (s.nextSpawn <= 0) {
    spawnHazard(s);
    s.nextSpawn = (cfg.spawnMin + s.rng() * (cfg.spawnMax - cfg.spawnMin)) * s.speed;
  }
  s.nextCoins -= dx;
  if (s.nextCoins <= 0) {
    spawnCoins(s);
    s.nextCoins = (3 + s.rng() * 3) * s.speed;
  }

  const hx = HERO_X + 8;
  const hw = HERO_W - 16;

  for (const e of s.entities) {
    e.x -= (s.speed + e.vx) * dt;
    e.phase += dt * 3;
    if (!e.alive) {
      e.vy += GRAVITY * dt;
      e.y += e.vy * dt;
      continue;
    }
    if (e.kind === "dragon") e.y = e.baseY + Math.sin(e.phase) * 14;

    const hy = hero.y + 4;
    const hh = HERO_H - 6;

    if (e.kind === "coin") {
      if (overlaps(hx, hy, hw, hh, e.x, e.y, e.w, e.h)) {
        e.alive = false;
        e.y = H + 100; // collected: remove right away
        s.coins += 1;
        s.bonus += COIN_SCORE;
        events.push("coin");
      }
      continue;
    }

    const inset = 6;
    if (!overlaps(hx, hy, hw, hh, e.x + inset, e.y + inset, e.w - inset * 2, e.h - inset * 2)) {
      continue;
    }

    // Landing on a dragon or a slime from above kicks it out of the sky.
    const prevBottom = hero.y + HERO_H - hero.vy * dt;
    const fromAbove = hero.vy > 0 && prevBottom <= e.y + e.h * 0.55;
    if (fromAbove && (e.kind === "dragon" || e.kind === "slime")) {
      e.alive = false;
      e.vy = -260;
      hero.vy = BOUNCE_V;
      hero.onGround = false;
      hero.jumps = 1; // one more air jump after a kick
      if (e.kind === "dragon") {
        s.coins += 1;
        s.bonus += DRAGON_SCORE;
        popup(s, e, `+${DRAGON_SCORE}`);
      } else {
        s.bonus += SLIME_SCORE;
        popup(s, e, `+${SLIME_SCORE}`);
      }
      events.push("stomp");
      continue;
    }

    if (s.invuln <= 0) {
      s.lives -= 1;
      s.invuln = INVULN_TIME;
      if (s.lives <= 0) {
        s.lives = 0;
        s.status = "over";
        events.push("gameOver");
      } else {
        events.push("hit");
      }
    }
  }

  s.entities = s.entities.filter((e) => e.x + e.w > -60 && e.y < H + 60);

  for (const p of s.popups) {
    p.t += dt;
    p.y -= 60 * dt;
  }
  s.popups = s.popups.filter((p) => p.t < 0.9);

  s.score = Math.floor(s.distance / 10) + s.bonus;
  return events;
}
