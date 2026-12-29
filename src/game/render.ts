// Canvas artwork for KIAN RUNNER. Canvas cannot read Tailwind classes,
// so the game art keeps its own palette here.
import {
  GROUND,
  H,
  HERO_X,
  STAGES,
  W,
  heroSize,
  worldOf,
  type Entity,
  type GameState,
} from "./engine";

const INK = "#2a1b4a";

const HERO_TOP = [
  "...RRRRR....",
  "..RRRRRRRRR.",
  "..KKKSSKS...",
  ".KSKSSSKSSS.",
  ".KSKKSSSKSSS",
  ".KKSSSSSSS..",
  "...SSSSSSS..",
  "..RRBRRR....",
  ".RRRBRRBRRR.",
  "RRRRBBBBRRRR",
  "SSRBYBBYBRSS",
  "SSSBBBBBBSSS",
];
const HERO_LEGS: Record<"a" | "b" | "jump", [string, string]> = {
  a: ["..BBB..BBB..", ".KKK....KKK."],
  b: ["...BBBBB....", "..KKK.KKK..."],
  jump: ["BBB......BBB", "KK........KK"],
};

const withRows = (changes: Record<number, string>) => HERO_TOP.map((row, i) => changes[i] ?? row);

/** The hero's outfit in each world, in the order of STAGES. */
const COSTUMES: { palette: Record<string, string>; top: string[] }[] = [
  // Meadow: orange cap and purple overalls
  {
    palette: { R: "#ff7a1a", S: "#ffcf9e", B: "#6a3df0", K: "#2a1b4a", Y: "#ffd83d" },
    top: HERO_TOP,
  },
  // Desert: wide white sun hat, white shirt, teal shorts
  {
    palette: { R: "#ffffff", S: "#f2b98a", B: "#0fb5ae", K: "#2a1b4a", Y: "#ffd83d", H: "#e63946" },
    top: withRows({ 0: "...RRRRRR...", 1: "RRRRRRRRRRRR", 2: "..HHHHHHHH.." }),
  },
  // Frozen night: red winter hat with white fur and a bobble, green scarf, warm blue trousers
  {
    palette: {
      R: "#e63946",
      S: "#ffcf9e",
      B: "#1d4ed8",
      K: "#2a1b4a",
      Y: "#ffd83d",
      W: "#ffffff",
      G: "#22c55e",
    },
    top: withRows({
      0: "...RRRRRWW..",
      1: "..WWWWWWWWW.",
      7: "..GGGGGGG...",
      8: ".RRGGRRBRRR.",
      10: "WWRBYBBYBRWW",
      11: "WWWBBBBBBWWW",
    }),
  },
  // Deep sea: dark wetsuit, bright mask and oxygen gear.
  {
    palette: { R: "#0f766e", S: "#ffcf9e", B: "#164e63", K: INK, Y: "#ffd83d", W: "#a5f3fc" },
    top: withRows({ 0: "...RRRRR....", 1: "..RRRRRRRRR.", 2: "..KYYYYYYY..", 3: "..KYWWWYWY..", 4: "..KYYYYYYY..", 5: "...SSSKSS...", 6: "...RRKKRR...", 7: "..RRBRRR...." }),
  },
  // Castle: silver helmet and armor, royal red tunic.
  {
    palette: { R: "#cbd5e1", S: "#ffcf9e", B: "#e63946", K: INK, Y: "#ffd83d", W: "#ffffff" },
    top: withRows({ 0: "...RRRRR....", 1: "..RRWRRRRRR.", 7: "..RRBRRR....", 10: "RRRBYBBYBRRR" }),
  },
];

function sprite(
  ctx: CanvasRenderingContext2D,
  rows: string[],
  palette: Record<string, string>,
  x: number,
  y: number,
  px: number,
) {
  rows.forEach((row, r) => {
    for (let c = 0; c < row.length; c++) {
      const color = palette[row.charAt(c)];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(x + c * px, y + r * px, px, px);
    }
  });
}

function circle(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function ellipse(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  stroke = true,
) {
  ctx.beginPath();
  ctx.ellipse(x, y, Math.max(0.5, rx), ry, 0, 0, Math.PI * 2);
  ctx.fill();
  if (stroke) ctx.stroke();
}

function poly(ctx: CanvasRenderingContext2D, pts: number[], stroke = true) {
  ctx.beginPath();
  for (let i = 0; i < pts.length; i += 2) {
    const px = pts[i] ?? 0;
    const py = pts[i + 1] ?? 0;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  if (stroke) ctx.stroke();
}

interface Theme {
  sky: [string, string, string];
  /** Sun or moon. */
  orb: { x: number; y: number; r: number; glow: string; body: string };
  stars: boolean;
  cloud: string;
  hills: "round" | "peak";
  hillA: string;
  hillB: string;
  hillDot: string;
  bush: string;
  bushDot: string;
  ground: string;
  groundLine: string;
  top: string;
  topLight: string;
  topDark: string;
  cactus: [string, string];
}

// One look per entry in STAGES.
const THEMES: Theme[] = [
  {
    sky: ["#3fa9ff", "#8fd6ff", "#ffe9b0"],
    orb: { x: 820, y: 90, r: 42, glow: "#fff3a0", body: "#ffd83d" },
    stars: false,
    cloud: "#ffffff",
    hills: "round",
    hillA: "#5fd08a",
    hillB: "#3fb872",
    hillDot: "#2f9a5c",
    bush: "#1f9d4d",
    bushDot: "#ff5fa2",
    ground: "#c8662a",
    groundLine: "#7a3510",
    top: "#3ccf4e",
    topLight: "#8cf06a",
    topDark: "#1f9d4d",
    cactus: ["#2fbf4a", "#8cf06a"],
  },
  {
    sky: ["#7a2f8f", "#ff6f61", "#ffd27a"],
    orb: { x: 700, y: 300, r: 80, glow: "#ffb347", body: "#ff5e3a" },
    stars: false,
    cloud: "#ffc2a8",
    hills: "round",
    hillA: "#f0a23c",
    hillB: "#d97a1e",
    hillDot: "#b85c10",
    bush: "#a8551a",
    bushDot: "#ffe27a",
    ground: "#c98a4b",
    groundLine: "#8a5a26",
    top: "#f6d98c",
    topLight: "#fff2bf",
    topDark: "#dcae5a",
    cactus: ["#2fbf4a", "#8cf06a"],
  },
  {
    sky: ["#0d1247", "#27348f", "#7a5fd6"],
    orb: { x: 800, y: 100, r: 40, glow: "#aab4ff", body: "#f6f3ff" },
    stars: true,
    cloud: "#8f9be0",
    hills: "peak",
    hillA: "#cfe0ff",
    hillB: "#9fb6f0",
    hillDot: "#ffffff",
    bush: "#56c7d8",
    bushDot: "#ffffff",
    ground: "#4a6fa5",
    groundLine: "#263c6e",
    top: "#eaf6ff",
    topLight: "#ffffff",
    topDark: "#b3d4ee",
    cactus: ["#4fd0c0", "#d8fff8"],
  },
];

function themeFor(s: GameState): Theme {
  if (worldOf(s.level) === 3) return { ...THEMES[0]!, ground: "#0f6376", groundLine: "#073653", top: "#f78fb3", topLight: "#ffe1ed" };
  return THEMES[worldOf(s.level) % THEMES.length] ?? THEMES[0]!;
}

function drawBackground(ctx: CanvasRenderingContext2D, s: GameState, th: Theme) {
  if (worldOf(s.level) === 3) {
    drawSea(ctx, s);
    return;
  }
  if (worldOf(s.level) === 4) {
    drawCastle(ctx, s);
    return;
  }
  const sky = ctx.createLinearGradient(0, 0, 0, GROUND);
  sky.addColorStop(0, th.sky[0]);
  sky.addColorStop(0.6, th.sky[1]);
  sky.addColorStop(1, th.sky[2]);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  if (th.stars) {
    ctx.fillStyle = "#ffffff";
    for (let i = 0; i < 40; i++) {
      const sx = (i * 197 + 31) % W;
      const sy = (i * 89 + 17) % (GROUND - 160);
      ctx.globalAlpha = 0.4 + 0.6 * Math.abs(Math.sin(s.time * 2 + i));
      ctx.fillRect(sx, sy, i % 3 === 0 ? 4 : 3, i % 3 === 0 ? 4 : 3);
    }
    ctx.globalAlpha = 1;
  }

  // Sun or moon
  ctx.fillStyle = th.orb.glow;
  circle(ctx, th.orb.x, th.orb.y, th.orb.r * 1.28);
  ctx.fillStyle = th.orb.body;
  circle(ctx, th.orb.x, th.orb.y, th.orb.r);

  // Clouds
  const cloudOff = (s.distance * 0.15) % 420;
  ctx.fillStyle = th.cloud;
  for (let i = -1; i < 4; i++) {
    const cx = i * 420 - cloudOff + 120;
    const cy = 70 + ((i + 4) % 3) * 38;
    circle(ctx, cx, cy, 26);
    circle(ctx, cx + 30, cy - 14, 32);
    circle(ctx, cx + 64, cy, 26);
    ctx.fillRect(cx, cy, 64, 26);
  }

  // Far hills
  const hillOff = (s.distance * 0.3) % 640;
  for (let i = -1; i < 3; i++) {
    const hx = i * 640 - hillOff;
    if (th.hills === "peak") {
      ctx.fillStyle = th.hillB;
      poly(ctx, [hx + 300, GROUND, hx + 470, GROUND - 190, hx + 640, GROUND], false);
      ctx.fillStyle = th.hillA;
      poly(ctx, [hx, GROUND, hx + 180, GROUND - 240, hx + 380, GROUND], false);
      ctx.fillStyle = th.hillDot;
      poly(
        ctx,
        [
          hx + 135,
          GROUND - 180,
          hx + 180,
          GROUND - 240,
          hx + 230,
          GROUND - 180,
          hx + 205,
          GROUND - 195,
          hx + 180,
          GROUND - 175,
          hx + 158,
          GROUND - 195,
        ],
        false,
      );
      poly(
        ctx,
        [
          hx + 434,
          GROUND - 150,
          hx + 470,
          GROUND - 190,
          hx + 506,
          GROUND - 150,
          hx + 470,
          GROUND - 162,
        ],
        false,
      );
    } else {
      ctx.fillStyle = th.hillA;
      circle(ctx, hx + 180, GROUND + 40, 170);
      ctx.fillStyle = th.hillB;
      circle(ctx, hx + 470, GROUND + 60, 150);
      ctx.fillStyle = th.hillDot;
      circle(ctx, hx + 150, GROUND - 60, 8);
      circle(ctx, hx + 210, GROUND - 40, 8);
      circle(ctx, hx + 470, GROUND - 30, 8);
    }
  }

  // Bushes
  const bushOff = (s.distance * 0.6) % 520;
  for (let i = -1; i < 3; i++) {
    const bx = i * 520 - bushOff + 300;
    ctx.fillStyle = th.bush;
    circle(ctx, bx, GROUND, 24);
    circle(ctx, bx + 30, GROUND - 12, 30);
    circle(ctx, bx + 62, GROUND, 24);
    ctx.fillStyle = th.bushDot;
    circle(ctx, bx + 14, GROUND - 14, 4);
    circle(ctx, bx + 46, GROUND - 22, 4);
  }

  // Ground: grass on top, bricks below
  ctx.fillStyle = th.ground;
  ctx.fillRect(0, GROUND, W, H - GROUND);
  const tile = 40;
  const off = s.distance % tile;
  ctx.strokeStyle = th.groundLine;
  ctx.lineWidth = 3;
  for (let row = 0; row < 3; row++) {
    const y = GROUND + 16 + row * 28;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
    for (let x = -off - (row % 2) * 20; x < W + tile; x += tile) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + 28);
      ctx.stroke();
    }
  }
  ctx.fillStyle = th.top;
  ctx.fillRect(0, GROUND, W, 16);
  ctx.fillStyle = th.topLight;
  ctx.fillRect(0, GROUND, W, 5);
  ctx.fillStyle = th.topDark;
  for (let x = -off; x < W + tile; x += tile) ctx.fillRect(x, GROUND + 12, 20, 6);
}


/** A fully submerged reef: light shafts, kelp, bubbles and a sandy seabed. */
function drawSea(ctx: CanvasRenderingContext2D, s: GameState) {
  const water = ctx.createLinearGradient(0, 0, 0, H);
  water.addColorStop(0, "#22b8d3");
  water.addColorStop(0.45, "#087f9c");
  water.addColorStop(1, "#073653");
  ctx.fillStyle = water;
  ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 6; i++) {
    const x = i * 195 - (s.distance * 0.08) % 195;
    ctx.fillStyle = "rgba(165, 243, 252, 0.10)";
    poly(ctx, [x, 0, x + 40, 0, x + 170, GROUND, x + 60, GROUND], false);
  }
  for (let i = 0; i < 24; i++) {
    const x = ((i * 137 - s.distance * 0.22) % W + W) % W;
    const y = GROUND - ((s.time * (18 + i % 5) + i * 47) % GROUND);
    ctx.strokeStyle = "rgba(165, 243, 252, 0.55)";
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, 4 + i % 3 * 2, 4 + i % 3 * 2);
  }
  const off = s.distance * 0.35 % 220;
  for (let i = -1; i < 6; i++) {
    const x = i * 220 - off;
    ctx.fillStyle = "#0b6373";
    ctx.fillRect(x, GROUND - 70, 94, 70);
    ctx.fillRect(x + 12, GROUND - 95, 68, 25);
    for (let j = 0; j < 4; j++) {
      const sway = Math.round(Math.sin(s.time * 2 + i + j) * 5);
      ctx.fillStyle = j % 2 ? "#37d6a3" : "#18a789";
      ctx.fillRect(x + 116 + j * 12, GROUND - 65 - j * 14, 6, 65 + j * 14);
      ctx.fillRect(x + 110 + j * 12 + sway, GROUND - 78 - j * 14, 12, 22);
    }
    ctx.fillStyle = "#f78fb3";
    ctx.fillRect(x + 45, GROUND - 26, 8, 26);
    ctx.fillRect(x + 28, GROUND - 32, 8, 20);
    ctx.fillRect(x + 30, GROUND - 17, 23, 6);
    ctx.fillRect(x + 60, GROUND - 42, 8, 30);
    ctx.fillRect(x + 49, GROUND - 17, 18, 6);
  }
  ctx.fillStyle = "#d6b779";
  ctx.fillRect(0, GROUND, W, H - GROUND);
  ctx.fillStyle = "#f9dc9d";
  ctx.fillRect(0, GROUND, W, 8);
  for (let i = 0; i < 55; i++) {
    ctx.fillStyle = i % 2 ? "#b99760" : "#f5d398";
    ctx.fillRect(((i * 83 - s.distance) % W + W) % W, GROUND + 16 + i * 29 % 76, 5, 3);
  }
}

function drawSeaCreature(ctx: CanvasRenderingContext2D, e: Entity) {
  if (e.kind === "fish") {
    sprite(ctx, [".........Y....", "..OO...YYYY...", ".OOOOOOOOYYY..", "OOWKOOOOOOYY..", "OOOOOOOOOOYY..", ".OOOOOOOOYYY..", "..OO...YYYY...", ".........Y...."],
      { O: e.variant === 1 ? "#ff5fa2" : "#ff9a2e", Y: "#ffd83d", W: "#ffffff", K: INK }, e.x, e.y, 4);
  } else if (e.kind === "jellyfish") {
    const rows = ["....PPPP....", "..PPPPPPPP..", ".PPWWPPWWPP.", "PPPPPPPPPPPP", "PPPKPPPPKPPP", "PPPPPPPPPPPP", ".WWWWWWWWWW.", "..P..P..P...", "..P..P..P...", ".P...P...P..", ".P....P..P..", "..P...P.P...", "..P..P..P...", ".P...P...P..", ".P....P..P..", "..P...P.P..."];
    sprite(ctx, rows, { P: "#e879f9", W: "#fae8ff", K: INK }, e.x, e.y, 4);
  } else {
    ctx.fillStyle = "#b93378";
    ctx.fillRect(e.x + 23, e.y + 8, 14, e.h - 8);
    ctx.fillRect(e.x + 3, e.y + 18, 12, e.h * 0.5);
    ctx.fillRect(e.x + 45, e.y, 12, e.h * 0.7);
    ctx.fillRect(e.x + 3, e.y + e.h * 0.5, 54, 12);
    ctx.fillStyle = "#ff8cb5";
    ctx.fillRect(e.x + 25, e.y + 8, 5, e.h - 8);
    ctx.fillRect(e.x + 5, e.y + 18, 5, e.h * 0.5);
    ctx.fillRect(e.x + 47, e.y, 5, e.h * 0.7);
    ctx.fillStyle = "#ffe1ed";
    for (let i = 0; i < 4; i++) ctx.fillRect(e.x + 25, e.y + 16 + i * 12, 4, 4);
  }
}

/** Horizontal swimming with fin kicks, goggles, tank and a connected air hose. */
function drawDiver(ctx: CanvasRenderingContext2D, s: GameState) {
  const size = heroSize(s);
  const costume = COSTUMES[3]!;
  ctx.save();
  ctx.translate(HERO_X + size.w / 2, s.hero.y + size.h / 2);
  ctx.scale(size.k * 0.82, size.k * 0.82);
  ctx.rotate(Math.PI / 2 + Math.sin(s.time * 3) * 0.07);
  // Tank sits on the back; yellow hose loops from it to the mouth regulator.
  ctx.fillStyle = INK;
  ctx.fillRect(-28, -3, 12, 27);
  ctx.fillStyle = "#ffd83d";
  ctx.fillRect(-26, -1, 8, 22);
  sprite(ctx, costume.top, costume.palette, -24, -28, 4);
  const kick = Math.round(Math.sin(s.time * 9) * 4);
  ctx.fillStyle = "#164e63";
  ctx.fillRect(-15 + kick, 18, 10, 12);
  ctx.fillRect(4 - kick, 18, 10, 12);
  ctx.fillStyle = "#ffd83d";
  ctx.fillRect(-19 + kick, 28, 15, 6);
  ctx.fillRect(3 - kick, 28, 15, 6);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(-22, 1); ctx.lineTo(-31, 1); ctx.lineTo(-31, -16); ctx.lineTo(3, -16); ctx.lineTo(3, -4);
  ctx.stroke();
  ctx.strokeStyle = "#ffd83d";
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.fillRect(0, -7, 8, 6);
  ctx.restore();
  ctx.strokeStyle = "#a5f3fc";
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    const age = (s.time * 1.2 + i / 3) % 1;
    ctx.globalAlpha = 1 - age;
    ctx.strokeRect(HERO_X + size.w + 4 + age * 18, s.hero.y + 20 - age * 30, 4, 4);
  }
  ctx.globalAlpha = 1;
}

/** Torch-lit pixel castle: tall windows, stonework, banners and a locked tower. */
function drawCastle(ctx: CanvasRenderingContext2D, s: GameState) {
  ctx.fillStyle = "#211638";
  ctx.fillRect(0, 0, W, H);
  const off = (s.distance * 0.15) % 96;
  for (let row = 0; row < 9; row++) {
    for (let col = -1; col < 12; col++) {
      ctx.fillStyle = row % 2 ? "#40315b" : "#493661";
      ctx.fillRect(col * 96 - off + (row % 2) * 48, row * 52, 92, 48);
    }
  }
  for (const x of [100, 390, 680]) {
    ctx.fillStyle = "#17142f";
    ctx.fillRect(x, 75, 82, 170);
    ctx.fillStyle = "#6a3df0";
    ctx.fillRect(x + 9, 84, 64, 152);
    ctx.fillStyle = "#22d3ee";
    ctx.fillRect(x + 15, 96, 20, 60);
    ctx.fillStyle = "#ff5fa2";
    ctx.fillRect(x + 43, 164, 22, 60);
    ctx.fillStyle = "#17142f";
    ctx.fillRect(x + 37, 84, 8, 152);
    ctx.fillRect(x + 9, 157, 64, 8);
  }
  for (const x of [240, 540]) {
    ctx.fillStyle = "#ff7a1a";
    ctx.fillRect(x, 210, 18, 26);
    ctx.fillStyle = "#ffd83d";
    ctx.fillRect(x + 4, 202 + Math.floor(Math.sin(s.time * 12) * 4), 10, 27);
    ctx.fillStyle = INK;
    ctx.fillRect(x + 4, 236, 10, 30);
  }
  ctx.fillStyle = "#665079";
  ctx.fillRect(0, GROUND, W, H - GROUND);
  ctx.fillStyle = "#b8a5ca";
  ctx.fillRect(0, GROUND, W, 8);
  ctx.fillStyle = "#342344";
  for (let y = GROUND + 28; y < H; y += 28) {
    ctx.fillRect(0, y, W, 3);
    for (let x = 0; x < W; x += 64) ctx.fillRect(x + (y % 2) * 32, y, 3, 28);
  }
  // Princess behind bars until the dragon is beaten.
  ctx.fillStyle = "#140f27";
  ctx.fillRect(805, 282, 118, 158);
  sprite(ctx, ["..YYY...", ".YYYYY..", "..SSS...", "..SKS...", ".PPPPP..", "PPPPPPP.", "PPWPPWP.", "PPPPPPP."],
    { Y: "#ffd83d", S: "#ffcf9e", K: INK, P: "#ff5fa2", W: "#ffffff" },
    s.rescued ? 275 : 837, s.rescued ? GROUND - 64 : 360, 8);
  if (!s.rescued) {
    ctx.fillStyle = "#b8a5ca";
    for (let x = 812; x < 920; x += 22) ctx.fillRect(x, 290, 5, 150);
    ctx.fillRect(805, 330, 118, 6);
  }
  ctx.textAlign = "center";
  ctx.font = '12px "Press Start 2P", monospace';
  ctx.fillStyle = "#ffd83d";
  ctx.fillText(s.rescued ? "FREE!" : "HELP!", s.rescued ? 305 : 863, s.rescued ? 350 : 272);
}

const DRAGON_SPRITE = [
  "................RR......",
  "...............RRRR.....",
  "...YY.........RRRRRR....",
  "..GGGG.......RRRRRRRR...",
  ".GGWKG....GGGRRRRRR.....",
  "GGGGGGGGGGGGGRRRR.......",
  "GGYYGGGGGGGGGGG.........",
  "...GGGGGGGGGGGGGG.......",
  "....GGYYGGGGGGGGGG...G..",
  "....GGYYYYGGGGGGGGGGGG..",
  ".....GYYYYGGGGGGGGGG....",
  "......YYYYGGGGGGGG......",
  "......GGGGGGGGGGG.......",
  ".....GGGG..GGGG.........",
  "....KKKK...KKKK.........",
];

function drawDragon(ctx: CanvasRenderingContext2D, s: GameState) {
  const boss = s.boss;
  if (!boss || boss.hp <= 0) return;
  ctx.save();
  if (boss.cooldown > 0 && Math.floor(s.time * 12) % 2 === 0) ctx.globalAlpha = 0.5;
  sprite(ctx, DRAGON_SPRITE, { G: "#47c55b", Y: "#ffd83d", R: "#e63946", W: "#ffffff", K: INK }, boss.x, boss.y, 6);
  ctx.restore();
}

function drawFireball(ctx: CanvasRenderingContext2D, e: Entity) {
  sprite(ctx, ["...R....", "..RRYR..", ".RYYYRR.", "RYYWWYRR", ".RYYYRR.", "..RRR..."],
    { R: "#ff5e3a", Y: "#ffd83d", W: "#ffffff" }, e.x, e.y, 4);
}

const CAT_COLORS: [string, string, string, string][] = [
  // fur, belly, wing, stripes
  ["#ff9a2e", "#fff0d0", "#bdf3ff", "#c95a00"],
  ["#9aa7c7", "#ffffff", "#ffd1f3", "#5f6c8f"],
  ["#4a3a78", "#d9c8ff", "#ffe27a", "#2a1b4a"],
];

/** A cat with wings, flying to the left. */
function drawCat(ctx: CanvasRenderingContext2D, e: Entity) {
  const [fur, belly, wing, stripe] = CAT_COLORS[e.variant % 3] ?? CAT_COLORS[0]!;
  ctx.save();
  ctx.translate(e.x, e.y);
  if (!e.alive) {
    ctx.translate(0, e.h);
    ctx.scale(1, -1);
  }
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  const flap = e.alive ? Math.sin(e.phase * 4) : 0.6;

  // Tail
  const wag = e.alive ? Math.sin(e.phase * 2) * 4 : 0;
  const tail = () => {
    ctx.beginPath();
    ctx.moveTo(60, 30);
    ctx.quadraticCurveTo(76, 30, 72 + wag, 10);
    ctx.stroke();
  };
  ctx.lineWidth = 10;
  tail();
  ctx.strokeStyle = fur;
  ctx.lineWidth = 5;
  tail();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;

  // Paws
  ctx.fillStyle = belly;
  ellipse(ctx, 34, 42, 6, 5);
  ellipse(ctx, 54, 42, 6, 5);
  // Body
  ctx.fillStyle = fur;
  ellipse(ctx, 44, 30, 22, 13);
  ctx.fillStyle = belly;
  ellipse(ctx, 42, 36, 14, 6, false);
  ctx.strokeStyle = stripe;
  ctx.beginPath();
  ctx.moveTo(48, 19);
  ctx.lineTo(49, 26);
  ctx.moveTo(55, 20);
  ctx.lineTo(56, 27);
  ctx.moveTo(61, 23);
  ctx.lineTo(61, 29);
  ctx.stroke();
  ctx.strokeStyle = INK;

  // Wing
  ctx.fillStyle = wing;
  poly(ctx, [34, 20, 60, 20, 66, 20 - 26 * flap, 54, 20 - 15 * flap, 46, 20 - 22 * flap]);

  // Ears
  ctx.fillStyle = fur;
  poly(ctx, [5, 16, 6, 1, 16, 10]);
  poly(ctx, [19, 10, 28, 0, 30, 16]);
  ctx.fillStyle = "#ff8fb8";
  poly(ctx, [8, 12, 8, 6, 13, 10], false);
  poly(ctx, [22, 10, 26, 5, 27, 12], false);
  // Head
  ctx.fillStyle = fur;
  ellipse(ctx, 17, 23, 14, 12);
  ctx.fillStyle = belly;
  ellipse(ctx, 15, 29, 7, 4, false);

  // Eyes
  if (e.alive) {
    ctx.fillStyle = "#c9ff4d";
    ellipse(ctx, 10, 21, 3.5, 4.5, false);
    ellipse(ctx, 22, 21, 3.5, 4.5, false);
    ctx.fillStyle = INK;
    ellipse(ctx, 10, 21, 1.2, 3.5, false);
    ellipse(ctx, 22, 21, 1.2, 3.5, false);
  } else {
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (const ex of [10, 22]) {
      ctx.moveTo(ex - 3, 18);
      ctx.lineTo(ex + 3, 24);
      ctx.moveTo(ex + 3, 18);
      ctx.lineTo(ex - 3, 24);
    }
    ctx.stroke();
  }
  // Nose and whiskers
  ctx.fillStyle = "#ff5fa2";
  poly(ctx, [13, 26, 18, 26, 15.5, 29], false);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(9, 28);
  ctx.lineTo(-3, 26);
  ctx.moveTo(9, 30);
  ctx.lineTo(-3, 32);
  ctx.moveTo(23, 28);
  ctx.lineTo(34, 26);
  ctx.moveTo(23, 30);
  ctx.lineTo(34, 32);
  ctx.stroke();
  ctx.restore();
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

function drawCactus(ctx: CanvasRenderingContext2D, e: Entity, th: Theme) {
  ctx.save();
  ctx.translate(e.x, e.y);
  if (!e.alive) {
    ctx.translate(0, e.h);
    ctx.scale(1, -1);
  }
  const w = e.w;
  const h = e.h;
  const mid = w / 2;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.fillStyle = th.cactus[0];
  // Arms
  const ly = h * 0.52;
  roundRect(ctx, 2, ly, mid, 12, 6);
  roundRect(ctx, 2, ly - 20, 12, 32, 6);
  const ry = h * 0.36;
  roundRect(ctx, mid, ry, mid - 2, 12, 6);
  roundRect(ctx, w - 14, ry - 18, 12, 30, 6);
  // Trunk
  roundRect(ctx, mid - 12, 0, 24, h + 6, 12);
  ctx.fillStyle = th.cactus[1];
  ctx.fillRect(mid - 7, 10, 5, h - 14);
  ctx.fillRect(5, ly - 14, 3, 18);
  ctx.fillRect(w - 11, ry - 12, 3, 16);
  // Spikes
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let y = 14; y < h - 6; y += 14) {
    ctx.moveTo(mid + 4, y);
    ctx.lineTo(mid + 8, y - 3);
    ctx.moveTo(mid - 1, y + 6);
    ctx.lineTo(mid + 3, y + 3);
  }
  ctx.stroke();
  // Flower
  ctx.fillStyle = "#ff5fa2";
  circle(ctx, mid - 5, -2, 5);
  circle(ctx, mid + 5, -2, 5);
  circle(ctx, mid, -7, 5);
  ctx.fillStyle = "#ffd83d";
  circle(ctx, mid, -2, 3);
  ctx.restore();
}

function drawGem(ctx: CanvasRenderingContext2D, e: Entity, time: number) {
  const heart = e.kind === "heartGem";
  const x = e.x;
  const y = e.y + Math.sin(time * 4 + e.id) * 4;
  const w = e.w;
  const h = e.h;
  const cx = x + w / 2;
  // Glow
  ctx.fillStyle = heart ? "rgba(255, 95, 162, 0.35)" : "rgba(34, 211, 238, 0.35)";
  circle(ctx, cx, y + h / 2, 24 + Math.sin(time * 6) * 3);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.lineJoin = "round";
  ctx.fillStyle = heart ? "#ff3d7f" : "#22d3ee";
  poly(ctx, [x + 7, y, x + w - 7, y, x + w, y + 11, cx, y + h, x, y + 11]);
  ctx.fillStyle = heart ? "#ff9cc0" : "#a5f3fc";
  poly(ctx, [x + 7, y, x + w - 7, y, x + w, y + 11, x, y + 11], false);
  ctx.fillStyle = "#ffffff";
  if (heart) {
    circle(ctx, cx - 4, y + 12, 4.5);
    circle(ctx, cx + 4, y + 12, 4.5);
    poly(ctx, [cx - 8, y + 14, cx + 8, y + 14, cx, y + 24], false);
  } else {
    poly(
      ctx,
      [
        cx,
        y + 5,
        cx + 8,
        y + 14,
        cx + 3,
        y + 14,
        cx + 3,
        y + 23,
        cx - 3,
        y + 23,
        cx - 3,
        y + 14,
        cx - 8,
        y + 14,
      ],
      false,
    );
  }
  // Sparkle
  const tw = (Math.sin(time * 8 + e.id) + 1) / 2;
  ctx.fillStyle = "#ffffff";
  ctx.globalAlpha = tw;
  poly(
    ctx,
    [
      x + w + 2,
      y - 8,
      x + w + 4,
      y - 3,
      x + w + 9,
      y - 1,
      x + w + 4,
      y + 1,
      x + w + 2,
      y + 6,
      x + w,
      y + 1,
      x + w - 5,
      y - 1,
      x + w,
      y - 3,
    ],
    false,
  );
  ctx.globalAlpha = 1;
}

const SPEED_BOLT = [
  "...KK...",
  "..KYYK..",
  "..KYYK..",
  ".KYYYYK.",
  "KYYYYYYK",
  "...KYYK.",
  "..KYYK..",
  "..KYK...",
  ".KYK....",
  "KYYK....",
  "KK......",
];
const SPEED_PALETTE = { K: INK, Y: "#f4ff00" };

/** A bright pixel lightning bolt with a pulsing glow and tiny sparks. */
function drawSpeedBolt(ctx: CanvasRenderingContext2D, e: Entity, time: number) {
  const y = e.y + Math.sin(time * 5 + e.id) * 5;
  ctx.fillStyle = "rgba(244, 255, 0, 0.28)";
  circle(ctx, e.x + e.w / 2, y + e.h / 2, 27 + Math.sin(time * 7) * 3);
  sprite(ctx, SPEED_BOLT, SPEED_PALETTE, e.x, y, 4);
  ctx.fillStyle = "#ffffff";
  const sparkle = Math.floor(time * 8 + e.id) % 2;
  ctx.fillRect(e.x - 7 + sparkle * 4, y + 7, 5, 5);
  ctx.fillRect(e.x + e.w + 3 - sparkle * 4, y + 30, 4, 4);
}

function drawSlime(ctx: CanvasRenderingContext2D, e: Entity) {
  ctx.save();
  ctx.translate(e.x, e.y);
  if (!e.alive) {
    ctx.translate(0, e.h);
    ctx.scale(1, -1);
  }
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  const step = e.alive && Math.floor(e.phase * 2) % 2 === 0 ? 3 : 0;
  ctx.fillStyle = "#5a2d0c";
  ellipse(ctx, 12 - step, 36, 9, 5);
  ellipse(ctx, 32 + step, 36, 9, 5);
  ctx.fillStyle = "#b14cff";
  ctx.beginPath();
  ctx.moveTo(2, 30);
  ctx.quadraticCurveTo(0, 2, 22, 2);
  ctx.quadraticCurveTo(44, 2, 42, 30);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#ffd1f3";
  circle(ctx, 12, 10, 3);
  circle(ctx, 30, 8, 2.5);
  ctx.fillStyle = "#ffffff";
  ellipse(ctx, 14, 20, 5, 6, false);
  ellipse(ctx, 30, 20, 5, 6, false);
  ctx.fillStyle = INK;
  circle(ctx, 13, 21, 2.5);
  circle(ctx, 29, 21, 2.5);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(8, 12);
  ctx.lineTo(19, 16);
  ctx.moveTo(36, 12);
  ctx.lineTo(25, 16);
  ctx.stroke();
  ctx.restore();
}

const GARLIC_PALETTE = {
  W: "#fff6e0",
  P: "#d9b8f0",
  G: "#3ccf4e",
  K: INK,
  R: "#e63946",
};
const GARLIC_BODY = [
  "....GG....",
  "...GG.....",
  "...WWWW...",
  "..WWWWWW..",
  ".KKWWWWKK.",
  "WWKKWWKKWW",
  "WWRKWWKRWP",
  "WWWWWWWWPP",
  "WPWKKKKWPP",
  ".PKWPWWKP.",
];
const GARLIC_FEET = ["..KK..KK..", ".KK....KK."];

/** Angry smelly garlic, drawn on the same pixel grid as the hero. */
function drawGarlic(ctx: CanvasRenderingContext2D, e: Entity) {
  ctx.save();
  ctx.translate(e.x, e.y);
  if (!e.alive) {
    ctx.translate(0, e.h);
    ctx.scale(1, -1);
  } else {
    // Smelly green puffs drifting up
    for (let i = 0; i < 3; i++) {
      const rise = (e.phase * 6 + i * 9) % 26;
      ctx.globalAlpha = 0.7 * (1 - rise / 26);
      ctx.fillStyle = "#9be15d";
      const sway = Math.sin(e.phase * 2 + i * 2) * 4;
      ctx.fillRect(6 + i * 12 + sway, -8 - rise, 4, 8);
      ctx.fillRect(10 + i * 12 + sway, -14 - rise, 4, 6);
    }
    ctx.globalAlpha = 1;
  }
  const grounded = e.y >= e.baseY;
  const feet = !e.alive || !grounded ? 1 : Math.floor(e.phase * 2.5) % 2;
  sprite(ctx, [...GARLIC_BODY, GARLIC_FEET[feet] ?? ""], GARLIC_PALETTE, 0, 0, 4);
  ctx.restore();
}

function drawPlatform(ctx: CanvasRenderingContext2D, e: Entity, th: Theme) {
  ctx.save();
  ctx.translate(e.x, e.y);
  ctx.fillStyle = th.ground;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.fillRect(0, 0, e.w, e.h);
  ctx.strokeRect(0, 0, e.w, e.h);
  ctx.fillStyle = th.top;
  ctx.fillRect(0, 0, e.w, 7);
  ctx.fillStyle = th.topLight;
  ctx.fillRect(0, 0, e.w, 3);
  ctx.strokeStyle = th.groundLine;
  ctx.lineWidth = 2;
  for (let x = 24; x < e.w; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 8);
    ctx.lineTo(x, e.h);
    ctx.stroke();
  }
  ctx.restore();
}

/** KIAN RUNNER pennants scroll along with the scenery in every world. */
function drawWorldFlags(ctx: CanvasRenderingContext2D, s: GameState) {
  const colors = [
    ["#ff5fa2", "#ffd83d"],
    ["#6a3df0", "#fff2bf"],
    ["#22d3ee", "#ffffff"],
  ][worldOf(s.level)] ?? ["#ff5fa2", "#ffd83d"];
  const spacing = 560;
  const off = (s.distance * 0.85) % spacing;
  for (let i = -1; i < 3; i++) {
    const x = i * spacing - off + 390;
    const y = GROUND - 122;
    const wave = Math.sin(s.time * 5 + i) * 4;
    ctx.save();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.fillStyle = "#fff6d6";
    ctx.fillRect(x - 2, y, 5, 122);
    ctx.strokeRect(x - 2, y, 5, 122);
    ctx.fillStyle = "#ffd83d";
    circle(ctx, x, y - 4, 5);
    ctx.fillStyle = colors[0] ?? "#ff5fa2";
    poly(ctx, [x + 3, y + 5, x + 65, y + 12 + wave, x + 52, y + 38, x + 3, y + 34]);
    ctx.fillStyle = colors[1] ?? "#ffd83d";
    ctx.font = '20px "Press Start 2P", monospace';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("K", x + 30, y + 22 + wave * 0.35);
    ctx.restore();
  }
}

function drawCoin(ctx: CanvasRenderingContext2D, e: Entity, time: number) {
  const spin = Math.abs(Math.cos(time * 5 + e.phase));
  const cx = e.x + e.w / 2;
  const cy = e.y + e.h / 2;
  ctx.strokeStyle = "#a85a00";
  ctx.lineWidth = 3;
  ctx.fillStyle = "#ffc21a";
  ellipse(ctx, cx, cy, 13 * spin + 1, 13);
  ctx.fillStyle = "#fff3a0";
  ellipse(ctx, cx, cy, 9 * spin, 10, false);
  ctx.save();
  ctx.translate(cx, cy + 1);
  ctx.scale(Math.max(0.18, spin), 1);
  ctx.fillStyle = "#7a3510";
  ctx.font = '15px "Press Start 2P", monospace';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("K", 0, 0);
  ctx.restore();
}

const CONFETTI = ["#ff5fa2", "#ffd83d", "#3ccf4e", "#22d3ee", "#a05cff", "#ff7a1a"];

/** Level finished: the hero hops for joy holding a flag while confetti falls. */
function drawCelebration(ctx: CanvasRenderingContext2D, s: GameState) {
  const costume = COSTUMES[worldOf(s.level)] ?? COSTUMES[0]!;
  const hop = Math.abs(Math.sin(s.time * 6)) * 30;
  const y = GROUND - 56 - hop;
  const x = HERO_X + 60; // step forward so he stands clear of the edge

  for (let i = 0; i < 60; i++) {
    const cx = (i * 97 + 13) % W;
    const cy = (i * 53 + s.time * (90 + (i % 4) * 35)) % GROUND;
    ctx.fillStyle = CONFETTI[i % CONFETTI.length] ?? "#ffffff";
    ctx.save();
    ctx.translate(cx + Math.sin(s.time * 3 + i) * 10, cy);
    ctx.rotate(s.time * 4 + i);
    ctx.fillRect(-4, -2, 8, 5);
    ctx.restore();
  }

  ctx.fillStyle = "rgba(42, 27, 74, 0.25)";
  ellipse(ctx, x + 22, GROUND + 4, Math.max(8, 22 - hop / 3), 5, false);

  // Flag in his raised hand
  const poleX = x + 46;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.fillStyle = "#fff6d6";
  ctx.fillRect(poleX - 2, y - 74, 5, 112);
  ctx.strokeRect(poleX - 2, y - 74, 5, 112);
  ctx.fillStyle = "#ffd83d";
  circle(ctx, poleX, y - 78, 6);
  const wave = Math.sin(s.time * 8) * 5;
  ctx.fillStyle = "#3ccf4e";
  ctx.lineJoin = "round";
  poly(ctx, [
    poleX + 3,
    y - 70,
    poleX + 50,
    y - 62 + wave,
    poleX + 46,
    y - 44 + wave,
    poleX + 3,
    y - 36,
  ]);
  ctx.fillStyle = "#ffd83d";
  ctx.font = '20px "Press Start 2P", monospace';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("K", poleX + 25, y - 53 + wave / 2);

  sprite(
    ctx,
    [...costume.top, ...(hop > 6 ? HERO_LEGS.jump : HERO_LEGS.a)],
    costume.palette,
    x - 2,
    y,
    4,
  );
  // A big smile
  ctx.fillStyle = INK;
  ctx.fillRect(x + 22, y + 22, 4, 4);
  ctx.fillRect(x + 26, y + 26, 8, 3);
  ctx.fillRect(x + 34, y + 22, 4, 4);

  ctx.font = '18px "Press Start 2P", monospace';
  ctx.textAlign = "center";
  ctx.fillStyle = INK;
  ctx.fillText("YAY!", x + 24, y - 92 + 2);
  ctx.fillStyle = "#ffd83d";
  ctx.fillText("YAY!", x + 22, y - 92);
}

function drawHero(ctx: CanvasRenderingContext2D, s: GameState) {
  if (s.status === "cleared" || s.rescued) {
    drawCelebration(ctx, s);
    return;
  }
  if (s.invuln > 0 && s.status === "running" && Math.floor(s.time * 14) % 2 === 0) return;
  if (worldOf(s.level) === 3) {
    drawDiver(ctx, s);
    return;
  }
  const h = s.hero;
  const size = heroSize(s);
  const costume = COSTUMES[worldOf(s.level)] ?? COSTUMES[0]!;
  const legs = !h.onGround
    ? HERO_LEGS.jump
    : Math.floor(s.distance / 28) % 2 === 0
      ? HERO_LEGS.a
      : HERO_LEGS.b;
  // Shadow
  const lift = GROUND - size.h - h.y;
  ctx.fillStyle = "rgba(42, 27, 74, 0.25)";
  ellipse(ctx, HERO_X + size.w / 2, GROUND + 4, Math.max(8, size.w / 2 - lift / 12), 5, false);
  if (s.big > 0) {
    // Golden glow while big; it flickers when the power is about to end.
    const ending = s.big < 2 && Math.floor(s.time * 10) % 2 === 0;
    ctx.fillStyle = ending ? "rgba(255, 216, 61, 0.2)" : "rgba(255, 216, 61, 0.5)";
    ellipse(ctx, HERO_X + size.w / 2, h.y + size.h / 2, size.w * 0.75, size.h * 0.62, false);
  }
  if (s.speedBoost > 0) {
    // Electric speed streaks trail behind the hero until the boost runs out.
    ctx.fillStyle = "#f4ff00";
    for (let i = 0; i < 3; i++) {
      const trailX = HERO_X - 24 - i * 25 - ((s.time * 150) % 18);
      ctx.globalAlpha = 0.8 - i * 0.18;
      ctx.fillRect(trailX, h.y + 12 + i * 14, 25 - i * 4, 5);
    }
    ctx.globalAlpha = 1;
  }
  sprite(ctx, [...costume.top, ...legs], costume.palette, HERO_X - 2 * size.k, h.y, 4 * size.k);
}

export function draw(ctx: CanvasRenderingContext2D, s: GameState) {
  ctx.imageSmoothingEnabled = false;
  const th = themeFor(s);
  drawBackground(ctx, s, th);
  drawWorldFlags(ctx, s);

  for (const e of s.entities) {
    if (e.kind === "fish" || e.kind === "jellyfish" || e.kind === "coral") drawSeaCreature(ctx, e);
    else if (e.kind === "fireball") drawFireball(ctx, e);
    else if (e.kind === "platform") drawPlatform(ctx, e, th);
    else if (e.kind === "cactus") drawCactus(ctx, e, th);
    else if (e.kind === "slime") drawSlime(ctx, e);
    else if (e.kind === "garlic") drawGarlic(ctx, e);
    else if (e.kind === "coin") drawCoin(ctx, e, s.time);
    else if (e.kind === "cat") drawCat(ctx, e);
    else if (e.kind === "speedBolt") drawSpeedBolt(ctx, e, s.time);
    else drawGem(ctx, e, s.time);
  }

  drawDragon(ctx, s);
  drawHero(ctx, s);

  ctx.font = '16px "Press Start 2P", monospace';
  ctx.textAlign = "center";
  for (const p of s.popups) {
    ctx.globalAlpha = Math.max(0, 1 - p.t / 0.9);
    ctx.fillStyle = INK;
    ctx.fillText(p.text, p.x + 2, p.y + 2);
    ctx.fillStyle = "#ffd83d";
    ctx.fillText(p.text, p.x, p.y);
  }
  ctx.globalAlpha = 1;

  // Level name when a new world starts
  if (s.levelBanner > 0) {
    const stage = STAGES[worldOf(s.level)];
    ctx.globalAlpha = Math.min(1, s.levelBanner / 0.5);
    ctx.fillStyle = "rgba(42, 27, 74, 0.75)";
    ctx.fillRect(0, 170, W, 110);
    ctx.font = '30px "Press Start 2P", monospace';
    ctx.fillStyle = "#ffd83d";
    ctx.fillText(`LEVEL ${s.level + 1}`, W / 2, 222);
    ctx.font = '16px "Press Start 2P", monospace';
    ctx.fillStyle = "#ffffff";
    ctx.fillText((stage?.name ?? "").toUpperCase(), W / 2, 258);
    ctx.globalAlpha = 1;
  }
}
