import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { GameAudio } from "@/game/audio";
import {
  DIFFICULTY,
  H,
  W,
  createGame,
  jump,
  update,
  type Difficulty,
  type GameState,
} from "@/game/engine";
import { draw } from "@/game/render";
import { cn } from "@/lib/utils";

type Screen = "menu" | "options" | "howto" | "playing" | "paused" | "over";

interface Settings {
  difficulty: Difficulty;
  music: boolean;
  sfx: boolean;
}

const DEFAULT_SETTINGS: Settings = { difficulty: "normal", music: true, sfx: true };
const SETTINGS_KEY = "kian-runner-settings";
const BEST_KEY = "kian-runner-best";
const LEVELS: Difficulty[] = ["easy", "normal", "hard"];

const LEVEL_HINT: Record<Difficulty, string> = {
  easy: "Slow start, 3 lives",
  normal: "Faster, 2 lives",
  hard: "Very fast, 1 life",
};

function GameButton({
  children,
  onClick,
  tone = "primary",
  className,
  pressed,
}: {
  children: ReactNode;
  onClick: () => void;
  tone?: "primary" | "secondary" | "accent" | "plain";
  className?: string;
  pressed?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={pressed}
      className={cn(
        "font-display rounded-lg border-4 border-foreground px-4 py-3 text-[10px] uppercase leading-none shadow-block transition-transform hover:-translate-y-0.5 active:translate-y-1 active:shadow-none focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-ring sm:text-xs",
        tone === "primary" && "bg-primary text-primary-foreground",
        tone === "secondary" && "bg-secondary text-secondary-foreground",
        tone === "accent" && "bg-accent text-accent-foreground",
        tone === "plain" && "bg-card text-card-foreground",
        className,
      )}
    >
      {children}
    </button>
  );
}

function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="absolute inset-0 flex items-center justify-center overflow-y-auto bg-foreground/45 p-3">
      <div className="w-full max-w-md rounded-xl border-4 border-foreground bg-card p-4 text-center text-card-foreground shadow-block sm:p-6">
        <h2 className="font-display text-sm text-accent sm:text-lg">{title}</h2>
        <div className="mt-4 space-y-3">{children}</div>
      </div>
    </div>
  );
}

export function KianRunner() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const gameRef = useRef<GameState | null>(null);
  const audioRef = useRef<GameAudio | null>(null);
  const screenRef = useRef<Screen>("menu");
  const inRunRef = useRef(false);
  const bestRef = useRef(0);
  const scoreEl = useRef<HTMLSpanElement>(null);
  const coinsEl = useRef<HTMLSpanElement>(null);
  const livesEl = useRef<HTMLSpanElement>(null);

  const [screen, setScreenState] = useState<Screen>("menu");
  const [backTo, setBackTo] = useState<Screen>("menu");
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [best, setBest] = useState(0);
  const [result, setResult] = useState({ score: 0, coins: 0, newBest: false });

  const setScreen = useCallback((next: Screen) => {
    screenRef.current = next;
    setScreenState(next);
  }, []);

  const audio = useCallback(() => {
    if (!audioRef.current) audioRef.current = new GameAudio();
    return audioRef.current;
  }, []);

  // Saved options and best score live on this device.
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(SETTINGS_KEY);
      if (raw) {
        const saved = JSON.parse(raw) as Partial<Settings>;
        setSettings({
          difficulty: LEVELS.includes(saved.difficulty as Difficulty)
            ? (saved.difficulty as Difficulty)
            : DEFAULT_SETTINGS.difficulty,
          music: saved.music !== false,
          sfx: saved.sfx !== false,
        });
      }
      const savedBest = Number(window.localStorage.getItem(BEST_KEY) ?? 0) || 0;
      bestRef.current = savedBest;
      setBest(savedBest);
    } catch {
      // Storage can be blocked; the game still works without it.
    }
  }, []);

  useEffect(() => {
    const a = audio();
    a.musicOn = settings.music;
    a.sfxOn = settings.sfx;
    if (!settings.music) a.stopMusic();
    else if (screenRef.current === "playing") a.startMusic("game");
    else if (screenRef.current === "options") a.startMusic("menu");
  }, [settings, audio]);

  const changeSettings = (patch: Partial<Settings>) => {
    const next = { ...settings, ...patch };
    setSettings(next);
    const a = audio();
    a.sfxOn = next.sfx;
    a.play("click");
    try {
      window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const startGame = () => {
    gameRef.current = createGame(settings.difficulty);
    inRunRef.current = true;
    const a = audio();
    a.play("start");
    a.startMusic();
    setScreen("playing");
  };

  const pause = useCallback(() => {
    if (screenRef.current !== "playing") return;
    const a = audio();
    a.stopMusic();
    a.play("pause");
    setScreen("paused");
  }, [audio, setScreen]);

  const resume = useCallback(() => {
    const a = audio();
    a.play("click");
    a.startMusic();
    setScreen("playing");
  }, [audio, setScreen]);

  const toMenu = () => {
    const a = audio();
    a.stopMusic();
    a.play("click");
    inRunRef.current = false;
    gameRef.current = createGame(settings.difficulty);
    setScreen("menu");
  };

  const open = (target: "options" | "howto") => {
    const a = audio();
    if (target === "options") {
      a.play("menu");
      a.startMusic("menu");
    } else {
      a.play("click");
    }
    setBackTo(screenRef.current);
    setScreen(target);
  };

  const closePanel = () => {
    const a = audio();
    a.stopMusic(); // the options tune ends with the options
    a.play("click");
    setScreen(backTo);
  };

  const doJump = useCallback(() => {
    const g = gameRef.current;
    if (!g || screenRef.current !== "playing") return;
    const ev = jump(g);
    if (ev) audio().play(ev);
  }, [audio]);

  // Game loop
  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    if (!gameRef.current) gameRef.current = createGame("normal");

    let raf = 0;
    let last = performance.now();
    const frame = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      const g = gameRef.current;
      if (g) {
        if (screenRef.current === "playing") {
          for (const ev of update(g, dt)) {
            const a = audioRef.current;
            if (ev === "gameOver") {
              a?.stopMusic();
              a?.play("gameOver");
              const newBest = g.score > bestRef.current;
              if (newBest) {
                bestRef.current = g.score;
                setBest(g.score);
                try {
                  window.localStorage.setItem(BEST_KEY, String(g.score));
                } catch {
                  // ignore
                }
              }
              setResult({ score: g.score, coins: g.coins, newBest });
              screenRef.current = "over";
              setScreenState("over");
            } else {
              a?.play(ev);
            }
          }
        } else if (!inRunRef.current) {
          // Menu backdrop: let the world scroll gently.
          g.distance += 110 * dt;
          g.time += dt;
        }
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        draw(ctx, g);
        if (scoreEl.current) scoreEl.current.textContent = String(g.score);
        if (coinsEl.current) coinsEl.current.textContent = String(g.coins);
        if (livesEl.current) livesEl.current.textContent = "♥".repeat(g.lives) || "–";
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, []);

  // Keyboard
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const s = screenRef.current;
      if (s === "playing") {
        if (e.code === "Space" || e.code === "ArrowUp" || e.code === "KeyW") {
          e.preventDefault();
          if (!e.repeat) doJump();
        } else if (e.code === "KeyP" || e.code === "Escape") {
          e.preventDefault();
          pause();
        }
      } else if (s === "paused" && (e.code === "KeyP" || e.code === "Escape")) {
        e.preventDefault();
        resume();
      }
    };
    const onHide = () => {
      if (document.hidden) pause();
    };
    window.addEventListener("keydown", onKey);
    document.addEventListener("visibilitychange", onHide);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("visibilitychange", onHide);
    };
  }, [doJump, pause, resume]);

  useEffect(() => () => audioRef.current?.dispose(), []);

  const showHud = screen === "playing" || screen === "paused" || screen === "over";

  return (
    <div className="relative aspect-video w-full touch-none overflow-hidden rounded-xl border-4 border-foreground bg-secondary shadow-block select-none">
      <canvas
        ref={canvasRef}
        aria-label="KIAN RUNNER game"
        className="absolute inset-0 h-full w-full"
        onPointerDown={(e) => {
          e.preventDefault();
          doJump();
        }}
      />

      {/* Score bar */}
      <div
        className={cn(
          "pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-2 p-2 font-display text-[9px] text-card sm:p-3 sm:text-xs",
          !showHud && "hidden",
        )}
      >
        <div className="flex flex-wrap gap-2">
          <div className="rounded-md border-2 border-foreground bg-foreground/70 px-2 py-1.5">
            Score{" "}
            <span ref={scoreEl} data-testid="score" className="text-primary">
              0
            </span>
          </div>
          <div className="rounded-md border-2 border-foreground bg-foreground/70 px-2 py-1.5">
            Coins{" "}
            <span ref={coinsEl} data-testid="coins" className="text-primary">
              0
            </span>
          </div>
          <div className="rounded-md border-2 border-foreground bg-foreground/70 px-2 py-1.5">
            <span className="sr-only">Lives </span>
            <span ref={livesEl} data-testid="lives" className="text-accent">
              ♥
            </span>
          </div>
        </div>
        {screen === "playing" && (
          <GameButton
            tone="plain"
            onClick={pause}
            className="pointer-events-auto px-2 py-2 shadow-none"
          >
            Pause
          </GameButton>
        )}
      </div>

      {screen === "menu" && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-foreground/25 p-3 text-center sm:gap-5">
          <h1 className="game-title font-display text-2xl leading-tight sm:text-5xl">
            KIAN <span className="text-accent">RUNNER</span>
          </h1>
          <p className="font-display text-[9px] text-card sm:text-xs">
            Best <span className="text-primary">{best}</span> ·{" "}
            {DIFFICULTY[settings.difficulty].label}
          </p>
          <div className="flex w-full max-w-xs flex-col gap-2 sm:gap-3">
            <GameButton tone="primary" onClick={startGame} className="sm:py-4 sm:text-sm">
              Play
            </GameButton>
            <GameButton tone="secondary" onClick={() => open("options")}>
              Options
            </GameButton>
            <GameButton tone="plain" onClick={() => open("howto")}>
              How to play
            </GameButton>
          </div>
        </div>
      )}

      {screen === "options" && (
        <Panel title="Options">
          <div>
            <p className="mb-2 text-sm font-bold">Level</p>
            <div className="grid grid-cols-3 gap-2">
              {LEVELS.map((level) => (
                <GameButton
                  key={level}
                  tone={settings.difficulty === level ? "accent" : "plain"}
                  pressed={settings.difficulty === level}
                  onClick={() => changeSettings({ difficulty: level })}
                  className="px-1"
                >
                  {DIFFICULTY[level].label}
                </GameButton>
              ))}
            </div>
            <p className="mt-2 text-sm text-muted-foreground">
              {LEVEL_HINT[settings.difficulty]}
              {backTo === "paused" && " · used from your next run"}
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <GameButton
              tone={settings.music ? "secondary" : "plain"}
              pressed={settings.music}
              onClick={() => changeSettings({ music: !settings.music })}
              className="px-1"
            >
              Music {settings.music ? "on" : "off"}
            </GameButton>
            <GameButton
              tone={settings.sfx ? "secondary" : "plain"}
              pressed={settings.sfx}
              onClick={() => changeSettings({ sfx: !settings.sfx })}
              className="px-1"
            >
              Sounds {settings.sfx ? "on" : "off"}
            </GameButton>
          </div>
          <GameButton tone="primary" className="w-full" onClick={closePanel}>
            Back
          </GameButton>
        </Panel>
      )}

      {screen === "howto" && (
        <Panel title="How to play">
          <ul className="space-y-2 text-left text-sm font-semibold">
            <li>🦘 Space, ↑ or tap to jump. Press again in the air for a second jump.</li>
            <li>🐱 Land on a flying cat to kick it: +1 coin and +100 score.</li>
            <li>🌵 Jump over the cactuses. Land on purple blobs for +50.</li>
            <li>🪙 Grab floating coins for +10 each.</li>
            <li>💗 The pink heart gem gives you one more life.</li>
            <li>💎 The blue gem makes you big for 8 seconds: smash everything!</li>
            <li>⏸ P or Esc pauses the game.</li>
          </ul>
          <GameButton tone="primary" className="w-full" onClick={closePanel}>
            Back
          </GameButton>
        </Panel>
      )}

      {screen === "paused" && (
        <Panel title="Paused">
          <GameButton tone="primary" className="w-full" onClick={resume}>
            Resume
          </GameButton>
          <GameButton tone="secondary" className="w-full" onClick={() => open("options")}>
            Options
          </GameButton>
          <GameButton tone="plain" className="w-full" onClick={toMenu}>
            Quit to menu
          </GameButton>
        </Panel>
      )}

      {screen === "over" && (
        <Panel title="Game over">
          {result.newBest && (
            <p className="font-display text-[10px] text-secondary sm:text-xs">New best score!</p>
          )}
          <div className="grid grid-cols-3 gap-2 font-display text-[9px] sm:text-[10px]">
            <div className="rounded-lg border-2 border-foreground bg-muted p-2">
              Score
              <div className="mt-2 text-sm text-accent" data-testid="final-score">
                {result.score}
              </div>
            </div>
            <div className="rounded-lg border-2 border-foreground bg-muted p-2">
              Coins
              <div className="mt-2 text-sm text-accent">{result.coins}</div>
            </div>
            <div className="rounded-lg border-2 border-foreground bg-muted p-2">
              Best
              <div className="mt-2 text-sm text-accent">{best}</div>
            </div>
          </div>
          <GameButton tone="primary" className="w-full" onClick={startGame}>
            Play again
          </GameButton>
          <GameButton tone="plain" className="w-full" onClick={toMenu}>
            Menu
          </GameButton>
        </Panel>
      )}
    </div>
  );
}
