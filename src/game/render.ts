// Canvas artwork for KIAN RUNNER. Canvas cannot read Tailwind classes,
// so the game art keeps its own palette here.
import { GROUND, H, HERO_H, HERO_X, W, type Entity, type GameState } from "./engine";

const INK = "#2a1b4a";

const HERO_PALETTE: Record<string, string> = {
  R: "#ff7a1a",
  S: "#ffcf9e",
  B: "#6a3df0",
  K: "#2a1b4a",
  Y: "#ffd83d",
};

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

function sprite(ctx: CanvasRenderingContext2D, rows: string[], x: number, y: number, px: number) {
  rows.forEach((row, r) => {
    for (let c = 0; c < row.length; c++) {
      const color = HERO_PALETTE[row.charAt(c)];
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

function drawBackground(ctx: CanvasRenderingContext2D, s: GameState) {
  const sky = ctx.createLinearGradient(0, 0, 0, GROUND);
  sky.addColorStop(0, "#3fa9ff");
  sky.addColorStop(0.6, "#8fd6ff");
  sky.addColorStop(1, "#ffe9b0");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  // Sun
  ctx.fillStyle = "#fff3a0";
  circle(ctx, 820, 90, 54);
  ctx.fillStyle = "#ffd83d";
  circle(ctx, 820, 90, 42);

  // Clouds
  const cloudOff = (s.distance * 0.15) % 420;
  ctx.fillStyle = "#ffffff";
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
    ctx.fillStyle = "#5fd08a";
    circle(ctx, hx + 180, GROUND + 40, 170);
    ctx.fillStyle = "#3fb872";
    circle(ctx, hx + 470, GROUND + 60, 150);
    ctx.fillStyle = "#2f9a5c";
    circle(ctx, hx + 150, GROUND - 60, 8);
    circle(ctx, hx + 210, GROUND - 40, 8);
    circle(ctx, hx + 470, GROUND - 30, 8);
  }

  // Bushes
  const bushOff = (s.distance * 0.6) % 520;
  for (let i = -1; i < 3; i++) {
    const bx = i * 520 - bushOff + 300;
    ctx.fillStyle = "#1f9d4d";
    circle(ctx, bx, GROUND, 24);
    circle(ctx, bx + 30, GROUND - 12, 30);
    circle(ctx, bx + 62, GROUND, 24);
    ctx.fillStyle = "#ff5fa2";
    circle(ctx, bx + 14, GROUND - 14, 4);
    circle(ctx, bx + 46, GROUND - 22, 4);
  }

  // Ground: grass on top, bricks below
  ctx.fillStyle = "#c8662a";
  ctx.fillRect(0, GROUND, W, H - GROUND);
  const tile = 40;
  const off = s.distance % tile;
  ctx.strokeStyle = "#7a3510";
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
  ctx.fillStyle = "#3ccf4e";
  ctx.fillRect(0, GROUND, W, 16);
  ctx.fillStyle = "#8cf06a";
  ctx.fillRect(0, GROUND, W, 5);
  ctx.fillStyle = "#1f9d4d";
  for (let x = -off; x < W + tile; x += tile) ctx.fillRect(x, GROUND + 12, 20, 6);
}

const DRAGON_COLORS: [string, string, string][] = [
  ["#3ccf4e", "#fff3a0", "#ff8a1f"],
  ["#a05cff", "#ffd1f3", "#ff4f8b"],
  ["#ff5a3c", "#ffe27a", "#8a2be2"],
];

function drawDragon(ctx: CanvasRenderingContext2D, e: Entity) {
  const [body, belly, wing] = DRAGON_COLORS[e.variant % 3] ?? DRAGON_COLORS[0]!;
  ctx.save();
  ctx.translate(e.x, e.y);
  if (!e.alive) {
    ctx.translate(0, e.h);
    ctx.scale(1, -1);
  }
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.lineJoin = "round";
  const flap = e.alive ? Math.sin(e.phase * 4) : 0.6;

  // Tail
  ctx.fillStyle = body;
  poly(ctx, [58, 22, 78, 14, 76, 30, 60, 36]);
  ctx.fillStyle = wing;
  poly(ctx, [74, 10, 84, 18, 74, 24]);
  // Body
  ctx.fillStyle = body;
  ellipse(ctx, 44, 28, 24, 15);
  ctx.fillStyle = belly;
  ellipse(ctx, 42, 34, 16, 7, false);
  // Feet
  ctx.fillStyle = body;
  poly(ctx, [36, 40, 44, 40, 40, 48]);
  poly(ctx, [50, 40, 58, 40, 54, 47]);
  // Wing
  ctx.fillStyle = wing;
  poly(ctx, [36, 20, 62, 20, 58, 20 - 28 * flap, 46, 20 - 10 * flap]);
  // Horns and head
  ctx.fillStyle = "#fff6d6";
  poly(ctx, [18, 12, 22, 0, 26, 12]);
  poly(ctx, [8, 13, 10, 3, 16, 12]);
  ctx.fillStyle = body;
  ellipse(ctx, 16, 22, 15, 12);
  // Snout fire
  if (e.alive) {
    ctx.fillStyle = "#ff8a1f";
    poly(ctx, [2, 24, -10 - 4 * flap, 27, 2, 30], false);
    ctx.fillStyle = "#ffe27a";
    poly(ctx, [2, 25, -5, 27, 2, 29], false);
  }
  // Eye
  ctx.fillStyle = "#ffffff";
  ellipse(ctx, 12, 19, 5, 5);
  ctx.fillStyle = INK;
  if (e.alive) {
    circle(ctx, 10.5, 19.5, 2.4);
  } else {
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(9, 16);
    ctx.lineTo(15, 22);
    ctx.moveTo(15, 16);
    ctx.lineTo(9, 22);
    ctx.stroke();
  }
  ctx.restore();
}

function drawPipe(ctx: CanvasRenderingContext2D, e: Entity) {
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.fillStyle = "#17b03a";
  ctx.fillRect(e.x + 5, e.y + 22, e.w - 10, e.h - 22);
  ctx.strokeRect(e.x + 5, e.y + 22, e.w - 10, e.h - 22);
  ctx.fillStyle = "#7df07a";
  ctx.fillRect(e.x + 11, e.y + 24, 8, e.h - 26);
  ctx.fillStyle = "#17b03a";
  ctx.fillRect(e.x, e.y, e.w, 22);
  ctx.strokeRect(e.x, e.y, e.w, 22);
  ctx.fillStyle = "#7df07a";
  ctx.fillRect(e.x + 6, e.y + 3, 8, 16);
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

function drawCoin(ctx: CanvasRenderingContext2D, e: Entity, time: number) {
  const spin = Math.abs(Math.cos(time * 5 + e.phase));
  const cx = e.x + e.w / 2;
  const cy = e.y + e.h / 2;
  ctx.strokeStyle = "#a85a00";
  ctx.lineWidth = 3;
  ctx.fillStyle = "#ffc21a";
  ellipse(ctx, cx, cy, 13 * spin + 1, 13);
  ctx.fillStyle = "#fff3a0";
  ellipse(ctx, cx, cy, 6 * spin, 8, false);
}

function drawHero(ctx: CanvasRenderingContext2D, s: GameState) {
  if (s.invuln > 0 && s.status === "running" && Math.floor(s.time * 14) % 2 === 0) return;
  const h = s.hero;
  const legs = !h.onGround
    ? HERO_LEGS.jump
    : Math.floor(s.distance / 28) % 2 === 0
      ? HERO_LEGS.a
      : HERO_LEGS.b;
  // Shadow
  const lift = GROUND - HERO_H - h.y;
  ctx.fillStyle = "rgba(42, 27, 74, 0.25)";
  ellipse(ctx, HERO_X + 22, GROUND + 4, Math.max(8, 22 - lift / 12), 5, false);
  sprite(ctx, [...HERO_TOP, ...legs], HERO_X - 2, h.y, 4);
}

export function draw(ctx: CanvasRenderingContext2D, s: GameState) {
  ctx.imageSmoothingEnabled = false;
  drawBackground(ctx, s);

  for (const e of s.entities) {
    if (e.kind === "pipe") drawPipe(ctx, e);
    else if (e.kind === "slime") drawSlime(ctx, e);
    else if (e.kind === "coin") drawCoin(ctx, e, s.time);
    else drawDragon(ctx, e);
  }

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
}
