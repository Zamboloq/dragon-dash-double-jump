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

export const CAT_SCORE = 100;
export const SLIME_SCORE = 50;
export const CACTUS_SCORE = 50;
export const BIG_TIME = 8;
export const BIG_SCALE = 1.5;
export const SPEED_TIME = 12;
export const SPEED_MULTIPLIER = 1.5;
export const MAX_LIVES = 5;
export const COIN_SCORE = 10;
export const GARLIC_SCORE = 50;
/** How close (in pixels ahead of the hero) a garlic starts to sprint at him. */
export const GARLIC_SIGHT = 420;
const GARLIC_WALK = 90;
const GARLIC_DASH = 210;
const GARLIC_JUMP_V = -560;

export type Difficulty = "easy" | "normal" | "hard";

export interface DifficultyConfig {
  label: string;
  startSpeed: number;
  maxSpeed: number;
  accel: number;
  spawnMin: number;
  spawnMax: number;
  lives: number;
  /** Share of obstacles that are flying cats (0 to 1). */
  catChance: number;
  /** Share of ground obstacles that are cactuses rather than slimes (0 to 1). */
  cactusShare: number;
  /** Share of ground obstacles that are a group of angry garlic (0 to 1). */
  garlicShare: number;
  /** Seconds between rows of coins: shortest and longest. */
  coinGap: [number, number];
  /** Seconds between gems: shortest and longest. */
  gemGap: [number, number];
}

export interface Goal {
  kind: "score" | "coins" | "cats";
  target: number;
}

const SHARED = {
  cactusShare: 0.55,
  garlicShare: 0.25,
  coinGap: [3, 6] as [number, number],
  gemGap: [10, 18] as [number, number],
};

export const DIFFICULTY: Record<Difficulty, DifficultyConfig> = {
  easy: {
    label: "Easy",
    startSpeed: 300,
    maxSpeed: 520,
    accel: 4,
    spawnMin: 1.5,
    spawnMax: 2.4,
    lives: 3,
    catChance: 0.35,
    ...SHARED,
  },
  normal: {
    label: "Normal",
    startSpeed: 380,
    maxSpeed: 680,
    accel: 7,
    spawnMin: 1.1,
    spawnMax: 1.9,
    lives: 3,
    catChance: 0.45,
    ...SHARED,
  },
  hard: {
    label: "Hard",
    startSpeed: 470,
    maxSpeed: 860,
    accel: 11,
    spawnMin: 0.9,
    spawnMax: 1.5,
    lives: 3,
    catChance: 0.5,
    ...SHARED,
  },
};

/** Every level is finished after this many more points. */
export const LEVEL_SCORE = 10000;

/** The worlds the hero runs through, one per level; after the last they repeat. */
export const STAGES = [
  { name: "Sunny Meadow" },
  { name: "Desert Sunset" },
  { name: "Frozen Night" },
  { name: "Deep Sea" },
  { name: "Dragon Castle" },
] as const;

/** Which world a level takes place in. */
export function worldOf(level: number) {
  return level % STAGES.length;
}

export type EntityKind =
  | "fish"
  | "jellyfish"
  | "coral"
  | "fireball"
  | "cat"
  | "cactus"
  | "slime"
  | "garlic"
  | "platform"
  | "coin"
  | "heartGem"
  | "growGem"
  | "speedBolt";
export type GameEvent =
  | "swim"
  | "dragonHit"
  | "dragonFire"
  | "jump"
  | "doubleJump"
  | "stomp"
  | "smash"
  | "garlic"
  | "coin"
  | "heart"
  | "grow"
  | "shrink"
  | "speed"
  | "speedEnd"
  | "hit"
  | "gameOver"
  | "win"
  | "levelClear";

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
  cfg: DifficultyConfig;
  /** Set in an AI challenge: reaching it wins the run. */
  goal: Goal | null;
  cats: number;
  boss: { x: number; y: number; hp: number; cooldown: number; nextFire: number } | null;
  rescued: boolean;
  /** Levels finished so far; level 0 is the first. */
  level: number;
  /** Seconds left to show the level name on screen. */
  levelBanner: number;
  status: "running" | "cleared" | "over" | "won";
  time: number;
  distance: number;
  speed: number;
  bonus: number;
  score: number;
  coins: number;
  lives: number;
  invuln: number;
  /** Seconds left of being big; 0 when normal size. */
  big: number;
  /** Seconds left of the lightning-bolt speed boost. */
  speedBoost: number;
  hero: { y: number; vy: number; onGround: boolean; jumps: number };
  entities: Entity[];
  popups: Popup[];
  nextSpawn: number;
  nextCoins: number;
  nextGem: number;
  nextSpeed: number;
  nextPlatform: number;
  nextId: number;
  rng: () => number;
}

export function createGame(
  difficulty: Difficulty,
  rng: () => number = Math.random,
  custom?: { config: DifficultyConfig; goal?: Goal | null },
): GameState {
  const cfg = custom?.config ?? DIFFICULTY[difficulty];
  return {
    difficulty,
    cfg,
    goal: custom?.goal ?? null,
    cats: 0,
    boss: null,
    rescued: false,
    level: 0,
    levelBanner: 0,
    status: "running",
    time: 0,
    distance: 0,
    speed: cfg.startSpeed,
    bonus: 0,
    score: 0,
    coins: 0,
    lives: cfg.lives,
    invuln: 0,
    big: 0,
    speedBoost: 0,
    hero: { y: GROUND - HERO_H, vy: 0, onGround: true, jumps: 0 },
    entities: [],
    popups: [],
    nextSpawn: cfg.startSpeed * 1.5,
    nextCoins: cfg.startSpeed * 2.5,
    nextGem: cfg.startSpeed * 8,
    nextSpeed: cfg.startSpeed * 6,
    nextPlatform: cfg.startSpeed * 4,
    nextId: 1,
    rng,
  };
}

/** Sea practice uses the same swimming world as normal progression. */
export function createSeaGame(difficulty: Difficulty): GameState {
  const s = createGame(difficulty);
  s.level = 3;
  enterSea(s);
  return s;
}

function enterSea(s: GameState) {
  s.entities = [];
  s.hero = { y: 230, vy: 0, onGround: false, jumps: 0 };
  s.nextSpawn = s.speed * 2;
  s.nextCoins = s.speed * 1;
  s.nextGem = s.speed * 5;
  s.nextSpeed = s.speed * 6;
  s.nextPlatform = s.speed * 4;
  s.invuln = 2;
  s.levelBanner = 2.5;
}

/** Swim down to pass beneath hazards; upward strokes use the jump control. */
export function dive(s: GameState): "swim" | null {
  if (s.status !== "running" || worldOf(s.level) !== 3) return null;
  s.hero.vy = 260;
  return "swim";
}

/** Castle practice uses the same battle as normal progression, with no carried score. */
export function createCastleGame(difficulty: Difficulty): GameState {
  const s = createGame(difficulty);
  s.level = 4;
  enterCastle(s);
  return s;
}

function enterCastle(s: GameState) {
  s.entities = [];
  s.boss = { x: 620, y: GROUND - 96, hp: 3, cooldown: 0, nextFire: 3 };
  s.rescued = false;
  s.invuln = 2;
  s.levelBanner = 2.5;
}

/** Leaves the celebration and starts the next level, a little faster than the last. */
export function nextLevel(s: GameState) {
  if (s.status !== "cleared") return;
  s.level += 1;
  s.status = "running";
  s.speed = Math.min(s.cfg.maxSpeed, s.cfg.startSpeed * (1 + 0.1 * s.level));
  s.nextSpawn = s.speed * 1.5;
  s.invuln = 1;
  s.levelBanner = 2.5;
  if (worldOf(s.level) === 3) enterSea(s);
  if (worldOf(s.level) === 4) enterCastle(s);
}

export function goalProgress(s: GameState) {
  if (!s.goal) return 0;
  return s.goal.kind === "score" ? s.score : s.goal.kind === "coins" ? s.coins : s.cats;
}

export function heroSize(s: GameState) {
  const k = s.big > 0 ? BIG_SCALE : 1;
  return { w: HERO_W * k, h: HERO_H * k, k };
}

/** Jump from the ground, or once more in the air. */
export function jump(s: GameState): "jump" | "doubleJump" | "swim" | null {
  if (s.status !== "running") return null;
  const h = s.hero;
  if (worldOf(s.level) === 3) {
    h.vy = -300;
    h.onGround = false;
    return "swim";
  }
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
  if (kind === "fish") {
    w = 56;
    h = 32;
    vx = 45 + s.rng() * 65;
  } else if (kind === "jellyfish") {
    w = 48;
    h = 64;
    vx = 20;
  } else if (kind === "coral") {
    w = 60;
    h = opts.tall ? 110 : 74;
  } else if (kind === "fireball") {
    w = 28;
    h = 24;
    vx = 20;
  } else if (kind === "cat") {
    w = 76;
    h = 48;
    vx = 60 + s.rng() * 100;
  } else if (kind === "cactus") {
    w = 52;
    h = opts.tall ? 92 : 64;
  } else if (kind === "heartGem" || kind === "growGem") {
    w = 32;
    h = 32;
  } else if (kind === "speedBolt") {
    w = 32;
    h = 44;
  } else if (kind === "platform") {
    w = 200 + Math.floor(s.rng() * 3) * 30;
    h = 18;
  } else if (kind === "slime") {
    w = 44;
    h = 40;
    vx = 40;
  } else if (kind === "garlic") {
    w = 40;
    h = 44;
    vx = GARLIC_WALK;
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

const CAT_ALTITUDES = [24, 84, 150] as const;

/** Angry garlic comes alone, in a pair or as three. */
export function spawnGarlicGroup(s: GameState): Entity[] {
  const n = 1 + Math.min(2, Math.floor(s.rng() * 3));
  const group: Entity[] = [];
  for (let i = 0; i < n; i++) group.push(spawn(s, "garlic", { x: W + 40 + i * 58 }));
  return group;
}

/** Returns true when a garlic group came in, so it can be announced with a sound. */
function spawnHazard(s: GameState): boolean {
  const cfg = s.cfg;
  const r = s.rng();
  if (worldOf(s.level) === 3) {
    if (r < 0.4) spawn(s, "fish", { altitude: 80 + s.rng() * 220 });
    else if (r < 0.8) spawn(s, "jellyfish", { altitude: 55 + s.rng() * 230 });
    else spawn(s, "coral", { tall: s.rng() < 0.5 });
    return false;
  }
  if (r < cfg.catChance) {
    const altitude = CAT_ALTITUDES[Math.floor(s.rng() * CAT_ALTITUDES.length)] ?? 84;
    spawn(s, "cat", { altitude });
  } else if (s.rng() < cfg.garlicShare) {
    spawnGarlicGroup(s);
    return true;
  } else if (r < cfg.catChance + (1 - cfg.catChance) * cfg.cactusShare) {
    spawn(s, "cactus", { tall: s.rng() < 0.35 });
  } else {
    spawn(s, "slime");
  }
  return false;
}

function spawnCoins(s: GameState) {
  const n = 3 + Math.floor(s.rng() * 3);
  const altitude = worldOf(s.level) === 3 ? 80 + s.rng() * 190 : 60;
  for (let i = 0; i < n; i++) {
    const arc = Math.sin((i / (n - 1)) * Math.PI) * 60;
    const coin = spawn(s, "coin", { x: W + 40 + i * 44, altitude: altitude + arc });
    coin.phase = i * 0.5;
  }
}

/** A floating floor with a row of K coins and a gem on its top. */
export function spawnFloor(s: GameState): Entity {
  const altitude = 90 + s.rng() * 50;
  const floor = spawn(s, "platform", { altitude });
  const count = Math.floor((floor.w - 24) / 42);
  for (let i = 0; i < count; i++) {
    const coin = spawn(s, "coin", {
      x: floor.x + 18 + i * 42,
      altitude: altitude + floor.h,
    });
    coin.phase = i * 0.5;
  }
  const wantsHeart = s.rng() < 0.5 && s.lives < MAX_LIVES;
  spawn(s, wantsHeart ? "heartGem" : "growGem", {
    x: floor.x + floor.w - 48,
    altitude: altitude + floor.h,
  });
  return floor;
}

function spawnGem(s: GameState) {
  const wantsHeart = s.rng() < 0.5 && s.lives < MAX_LIVES;
  spawn(s, wantsHeart ? "heartGem" : "growGem", { altitude: 70 + s.rng() * 90 });
}

function spawnSpeedBolt(s: GameState) {
  spawn(s, "speedBolt", { altitude: 60 + s.rng() * 70 });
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
  s.popups.push({ x: Math.max(60, e.x + e.w / 2), y: Math.max(40, e.y), text, t: 0 });
}

export function update(s: GameState, rawDt: number): GameEvent[] {
  if (s.status !== "running") return [];
  const dt = Math.min(rawDt, 0.05);
  const events: GameEvent[] = [];
  const cfg = s.cfg;

  s.time += dt;
  s.speed = Math.min(cfg.maxSpeed, s.speed + cfg.accel * dt);
  if (s.speedBoost > 0) {
    s.speedBoost = Math.max(0, s.speedBoost - dt);
    if (s.speedBoost === 0) events.push("speedEnd");
  }
  // The hero stays at HERO_X, so a faster hero means a faster-scrolling world.
  const sea = worldOf(s.level) === 3;
  const pace = s.speed * (sea ? 0.72 : 1) * (s.speedBoost > 0 ? SPEED_MULTIPLIER : 1);
  const dx = pace * dt;
  s.distance += dx;
  s.invuln = Math.max(0, s.invuln - dt);

  // Hero physics
  const hero = s.hero;
  if (s.big > 0) {
    s.big = Math.max(0, s.big - dt);
    if (s.big === 0) {
      hero.y += HERO_H * (BIG_SCALE - 1); // keep the feet where they were
      s.invuln = Math.max(s.invuln, 1); // a moment to get clear after shrinking
      events.push("shrink");
    }
  }
  // Water drag softens each fin stroke; the diver gently sinks between strokes.
  hero.vy = sea ? 55 + (hero.vy - 55) * Math.exp(-3 * dt) : hero.vy + GRAVITY * dt;
  hero.y += hero.vy * dt;
  if (sea && hero.y < 65) {
    hero.y = 65;
    hero.vy = Math.max(0, hero.vy);
  }
  const floorY = GROUND - heroSize(s).h;
  if (hero.y >= floorY) {
    hero.y = floorY;
    hero.vy = 0;
    hero.onGround = !sea;
    hero.jumps = 0;
  } else {
    // A floor may catch him below; otherwise he is falling through the air.
    hero.onGround = false;
  }

  // Spawning
  s.nextSpawn -= dx;
  if (s.nextSpawn <= 0 && !s.boss) {
    if (spawnHazard(s)) events.push("garlic");
    s.nextSpawn = (cfg.spawnMin + s.rng() * (cfg.spawnMax - cfg.spawnMin)) * s.speed;
  }
  s.nextCoins -= dx;
  if (s.nextCoins <= 0) {
    spawnCoins(s);
    s.nextCoins = (cfg.coinGap[0] + s.rng() * (cfg.coinGap[1] - cfg.coinGap[0])) * s.speed;
  }
  s.nextGem -= dx;
  if (s.nextGem <= 0) {
    spawnGem(s);
    s.nextGem = (cfg.gemGap[0] + s.rng() * (cfg.gemGap[1] - cfg.gemGap[0])) * s.speed;
  }
  s.nextSpeed -= dx;
  if (s.nextSpeed <= 0) {
    spawnSpeedBolt(s);
    s.nextSpeed = (14 + s.rng() * 8) * s.speed;
  }
  s.nextPlatform -= dx;
  if (s.nextPlatform <= 0) {
    spawnFloor(s);
    s.nextPlatform = (9 + s.rng() * 6) * s.speed;
  }

  // The dragon approaches, breathes low fire, and takes three head stomps.
  const boss = s.boss;
  if (boss && boss.hp > 0) {
    boss.cooldown = Math.max(0, boss.cooldown - dt);
    boss.x = Math.max(HERO_X + 18, boss.x - 100 * dt);
    boss.y = GROUND - 96 + Math.sin(s.time * 2) * 12;
    boss.nextFire -= dt;
    if (boss.nextFire <= 0 && boss.x > HERO_X + 80) {
      spawn(s, "fireball", { x: boss.x - 20, altitude: 12 });
      boss.nextFire = 2.4;
      events.push("dragonFire");
    }
    const size = heroSize(s);
    if (overlaps(HERO_X + 8, hero.y + 4, size.w - 16, size.h - 6, boss.x, boss.y, 104, 96)) {
      const previousBottom = hero.y + size.h - hero.vy * dt;
      const stomp = hero.vy > 0 && previousBottom <= boss.y + 42;
      if ((stomp || s.big > 0) && boss.cooldown <= 0) {
        boss.hp -= 1;
        boss.cooldown = 1.2;
        boss.x += 180;
        hero.vy = BOUNCE_V;
        hero.onGround = false;
        hero.jumps = 1;
        s.invuln = Math.max(s.invuln, 0.6);
        events.push("dragonHit");
        if (boss.hp === 0) {
          // The rescue reward completes this level's 10,000 points.
          s.bonus += Math.max(LEVEL_SCORE, (s.level + 1) * LEVEL_SCORE - Math.floor(s.distance / 10) - s.bonus);
          s.rescued = true;
          s.status = "won";
          s.entities = [];
          s.big = 0;
          s.speedBoost = 0;
          s.hero = { y: GROUND - HERO_H, vy: 0, onGround: true, jumps: 0 };
          events.push("win");
        }
      } else if (!stomp && s.big <= 0 && s.invuln <= 0) {
        s.lives = Math.max(0, s.lives - 1);
        s.invuln = INVULN_TIME;
        if (s.lives === 0) s.status = "over";
        events.push(s.lives === 0 ? "gameOver" : "hit");
      }
    }
  }

  for (const e of s.entities) {
    e.x -= (pace + e.vx) * dt;
    e.phase += dt * 3;
    if (!e.alive) {
      e.vy += GRAVITY * dt;
      e.y += e.vy * dt;
      continue;
    }
    if (e.kind === "cat" || e.kind === "fish" || e.kind === "jellyfish") e.y = e.baseY + Math.sin(e.phase) * 14;
    if (e.kind === "garlic") {
      // Garlic chases the hero: it sprints at him once it is close,
      // and leaps after him when he tries to jump away.
      const ahead = e.x - HERO_X;
      e.vx = ahead > 0 && ahead < GARLIC_SIGHT ? GARLIC_DASH : GARLIC_WALK;
      const grounded = e.y >= e.baseY;
      if (grounded && !hero.onGround && ahead > 60 && ahead < 320) e.vy = GARLIC_JUMP_V;
      else if (!grounded) e.vy += GRAVITY * dt;
      e.y = Math.min(e.baseY, e.y + e.vy * dt);
      if (e.y >= e.baseY && e.vy > 0) e.vy = 0;
    }

    const size = heroSize(s);
    if (e.kind === "platform") {
      if (sea) continue; // Swim freely above and below reef ledges.
      // Floors are one-way: jump up through them, then land on their top.
      const previousBottom = hero.y + size.h - hero.vy * dt;
      const currentBottom = hero.y + size.h;
      const aboveTop = previousBottom <= e.y + 4 && currentBottom >= e.y;
      const overFloor = HERO_X + size.w > e.x + 4 && HERO_X < e.x + e.w - 4;
      if (hero.vy >= 0 && aboveTop && overFloor) {
        hero.y = e.y - size.h;
        hero.vy = 0;
        hero.onGround = true;
        hero.jumps = 0;
      }
      continue;
    }
    const hx = HERO_X + 8 * size.k;
    const hw = size.w - 16 * size.k;
    const hy = hero.y + 4;
    const hh = size.h - 6;

    if (
      e.kind === "coin" ||
      e.kind === "heartGem" ||
      e.kind === "growGem" ||
      e.kind === "speedBolt"
    ) {
      if (overlaps(hx, hy, hw, hh, e.x, e.y, e.w, e.h)) {
        if (e.kind === "coin") {
          s.coins += 1;
          s.bonus += COIN_SCORE;
          events.push("coin");
        } else if (e.kind === "heartGem") {
          // Heart gem: one more life.
          s.lives = Math.min(MAX_LIVES, s.lives + 1);
          popup(s, e, "+1 LIFE");
          events.push("heart");
        } else if (e.kind === "growGem") {
          // Grow gem: the hero gets bigger for a while and smashes what he touches.
          if (s.big <= 0) hero.y -= HERO_H * (BIG_SCALE - 1);
          s.big = BIG_TIME;
          popup(s, e, "BIG!");
          events.push("grow");
        } else {
          // Collecting another bolt restarts the full 12-second boost.
          s.speedBoost = SPEED_TIME;
          popup(s, e, "SPEED!");
          events.push("speed");
        }
        e.alive = false;
        e.y = H + 100; // collected: remove right away
      }
      continue;
    }

    const inset = 6;
    if (!overlaps(hx, hy, hw, hh, e.x + inset, e.y + inset, e.w - inset * 2, e.h - inset * 2)) {
      continue;
    }

    // Landing on a flying cat or a slime from above kicks it out of the sky.
    // Garlic hurts however the hero touches it.
    // While big, the hero smashes anything he touches, cactuses included.
    const prevBottom = hero.y + size.h - hero.vy * dt;
    const fromAbove = hero.vy > 0 && prevBottom <= e.y + e.h * 0.55;
    const stompable = e.kind === "cat" || e.kind === "slime";
    if ((s.big > 0 && e.kind !== "fireball") || (fromAbove && stompable)) {
      e.alive = false;
      e.vy = -260;
      if (fromAbove) {
        hero.vy = BOUNCE_V;
        hero.onGround = false;
        hero.jumps = 1; // one more air jump after a kick
      }
      if (e.kind === "cat") {
        s.cats += 1;
        s.coins += 1;
        s.bonus += CAT_SCORE;
        popup(s, e, `+${CAT_SCORE}`);
      } else if (e.kind === "slime") {
        s.bonus += SLIME_SCORE;
        popup(s, e, `+${SLIME_SCORE}`);
      } else if (e.kind === "garlic") {
        s.bonus += GARLIC_SCORE;
        popup(s, e, `+${GARLIC_SCORE}`);
      } else {
        s.bonus += CACTUS_SCORE;
        popup(s, e, `+${CACTUS_SCORE}`);
      }
      events.push(s.big > 0 ? "smash" : "stomp");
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
  s.levelBanner = Math.max(0, s.levelBanner - dt);
  if (s.goal && s.status === "running" && goalProgress(s) >= s.goal.target) {
    s.status = "won";
    events.push("win");
  }
  // A level is finished every LEVEL_SCORE points: the run stops for the flag celebration.
  if (s.status === "running" && !s.boss && s.score >= (s.level + 1) * LEVEL_SCORE) {
    s.status = "cleared";
    s.entities = [];
    s.popups = [];
    s.big = 0;
    s.speedBoost = 0;
    s.hero = { y: GROUND - HERO_H, vy: 0, onGround: true, jumps: 0 };
    events.push("levelClear");
  }
  return events;
}
