import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { PLAY_STYLE_MAX, type Challenge } from "@/game/challenge";
import { createChallenge } from "@/lib/challenge.functions";
import { GameAudio } from "@/game/audio";
import {
  DIFFICULTY,
  H,
  LEVEL_SCORE,
  STAGES,
  W,
  createGame,
  createCastleGame,
  createSeaGame,
  dive,
  goalProgress,
  jump,
  nextLevel,
  update,
  worldOf,
  type Difficulty,
  type GameState,
} from "@/game/engine";
import { draw } from "@/game/render";
import { cn } from "@/lib/utils";

type Screen =
  "menu" | "options" | "howto" | "ai" | "playing" | "paused" | "cleared" | "over" | "won";

const STYLE_IDEAS = [
  "Relaxed, I just want to collect coins",
  "Fast and brutal, one mistake and I'm out",
  "I love kicking flying cats",
];
const GOAL_WORD = { score: "score", coins: "coins", cats: "cats kicked" } as const;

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
  easy: "Slow and relaxed",
  normal: "A faster run",
  hard: "Very fast, obstacles close together",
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

function Panel({ title, children, side = false }: { title: string; children: ReactNode; side?: boolean }) {
  return (
    <div className={cn("absolute inset-0 flex items-center overflow-y-auto p-3", side ? "justify-end" : "justify-center bg-foreground/45")}>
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
  const goalEl = useRef<HTMLSpanElement>(null);
  const levelEl = useRef<HTMLSpanElement>(null);
  const speedEl = useRef<HTMLSpanElement>(null);
  const speedBoxEl = useRef<HTMLDivElement>(null);
  const unlockedRef = useRef(false);
  const practiceWorldRef = useRef<0 | 3 | 4>(0);
  const bossEl = useRef<HTMLSpanElement>(null);
  const bossBoxEl = useRef<HTMLDivElement>(null);
  const challengeRef = useRef<Challenge | null>(null);

  const [playStyle, setPlayStyle] = useState("");
  const [challenge, setChallenge] = useState<Challenge | null>(null);
  const [aiError, setAiError] = useState("");
  const [inChallenge, setInChallenge] = useState(false);
  const [clearedLevel, setClearedLevel] = useState<number | null>(null);
  const askAi = useServerFn(createChallenge);
  const generate = useMutation({
    mutationFn: (style: string) => askAi({ data: { playStyle: style } }),
    onSuccess: (res) => {
      if (res.ok) {
        setChallenge(res.challenge);
        setAiError("");
        audioRef.current?.play("heart");
      } else {
        setAiError(res.error);
        audioRef.current?.play("hit");
      }
    },
    onError: () => {
      setAiError("The challenge couldn't be created. Please try again.");
      audioRef.current?.play("hit");
    },
  });

  const [screen, setScreenState] = useState<Screen>("menu");
  const [backTo, setBackTo] = useState<Screen>("menu");
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [best, setBest] = useState(0);
  const [result, setResult] = useState({ score: 0, coins: 0, newBest: false });

  const audio = useCallback(() => {
    if (!audioRef.current) audioRef.current = new GameAudio();
    return audioRef.current;
  }, []);

  // Each screen has its music: a tune for the menu, one for options, one for the run.
  const syncMusic = useCallback(
    (s: Screen) => {
      if (!unlockedRef.current) return; // browsers allow sound only after a click or key
      const a = audio();
      if (s === "playing") a.startMusic("game");
      else if (s === "menu" || s === "howto" || s === "ai") a.startMusic("title");
      else if (s === "options") a.startMusic("menu");
      else if (s === "cleared") a.startMusic("party");
      else a.stopMusic();
    },
    [audio],
  );

  const setScreen = useCallback(
    (next: Screen) => {
      screenRef.current = next;
      setScreenState(next);
      syncMusic(next);
    },
    [syncMusic],
  );

  // Start the menu music on the player's first click, tap or key press.
  useEffect(() => {
    const unlock = () => {
      if (unlockedRef.current) return;
      unlockedRef.current = true;
      syncMusic(screenRef.current);
    };
    window.addEventListener("pointerdown", unlock, true);
    window.addEventListener("keydown", unlock, true);
    return () => {
      window.removeEventListener("pointerdown", unlock, true);
      window.removeEventListener("keydown", unlock, true);
    };
  }, [syncMusic]);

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
    else syncMusic(screenRef.current);
  }, [settings, audio, syncMusic]);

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

  const startGame = (custom: Challenge | null = null, practice: 0 | 3 | 4 = 0) => {
    practiceWorldRef.current = practice;
    challengeRef.current = custom;
    setInChallenge(custom !== null);
    gameRef.current = practice === 3 ? createSeaGame(settings.difficulty) : practice === 4 ? createCastleGame(settings.difficulty) : custom
      ? createGame(settings.difficulty, Math.random, custom)
      : createGame(settings.difficulty);
    gameRef.current.levelBanner = 2;
    inRunRef.current = true;
    const a = audio();
    a.transpose = 0;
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

  const open = (target: "options" | "howto" | "ai") => {
    const a = audio();
    if (target === "ai") {
      a.play("menu");
    } else if (target === "options") {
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
    a.play("click");
    setScreen(backTo);
  };

  const continueLevel = useCallback(() => {
    const g = gameRef.current;
    if (!g || screenRef.current !== "cleared") return;
    nextLevel(g);
    const a = audio();
    a.transpose = worldOf(g.level) * 2;
    a.play("levelUp");
    setClearedLevel(null);
    setScreen("playing");
  }, [audio, setScreen]);

  const doJump = useCallback(() => {
    const g = gameRef.current;
    if (!g || screenRef.current !== "playing") return;
    const ev = jump(g);
    if (ev) audio().play(ev);
  }, [audio]);

  const doDive = useCallback(() => {
    const g = gameRef.current;
    if (!g || screenRef.current !== "playing") return;
    const ev = dive(g);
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
            if (ev === "levelClear") {
              // Happy fanfare, then a party tune for as long as the celebration lasts.
              a?.stopMusic();
              a?.play("levelClear");
              a?.startMusic("party", 1.9);
              setClearedLevel(g.level);
              screenRef.current = "cleared";
              setScreenState("cleared");
            } else if (ev === "win") {
              a?.stopMusic();
              a?.play("win");
              setResult({ score: g.score, coins: g.coins, newBest: false });
              screenRef.current = "won";
              setScreenState("won");
            } else if (ev === "gameOver") {
              a?.stopMusic();
              a?.play("gameOver");
              // Best score counts only in the normal game, not in AI challenges.
              const newBest = !challengeRef.current && practiceWorldRef.current === 0 && g.score > bestRef.current;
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
        } else if (screenRef.current === "cleared" || (screenRef.current === "won" && g.rescued)) {
          g.time += dt; // keeps the celebration moving
        } else if (!inRunRef.current) {
          // Menu backdrop: let the world scroll gently.
          g.distance += 110 * dt;
          g.time += dt;
        }
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        draw(ctx, g);
        if (bossEl.current) bossEl.current.textContent = `${g.boss?.hp ?? 0}/3`;
        bossBoxEl.current?.classList.toggle("hidden", !g.boss || g.rescued);
        if (scoreEl.current) scoreEl.current.textContent = String(g.score);
        if (coinsEl.current) coinsEl.current.textContent = String(g.coins);
        if (livesEl.current) livesEl.current.textContent = "♥".repeat(g.lives) || "–";
        if (levelEl.current) levelEl.current.textContent = String(g.level + 1);
        if (speedEl.current) speedEl.current.textContent = String(Math.ceil(g.speedBoost));
        speedBoxEl.current?.classList.toggle("hidden", g.speedBoost <= 0);
        if (goalEl.current && g.goal) {
          goalEl.current.textContent = `${Math.min(goalProgress(g), g.goal.target)}/${g.goal.target} ${GOAL_WORD[g.goal.kind]}`;
        }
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
        } else if (e.code === "ArrowDown" || e.code === "KeyS") {
          e.preventDefault();
          if (!e.repeat) doDive();
        } else if (e.code === "KeyP" || e.code === "Escape") {
          e.preventDefault();
          pause();
        }
      } else if (s === "paused" && (e.code === "KeyP" || e.code === "Escape")) {
        e.preventDefault();
        resume();
      } else if (s === "cleared" && e.code === "Enter") {
        e.preventDefault();
        continueLevel();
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
  }, [doJump, doDive, pause, resume, continueLevel]);

  useEffect(() => () => audioRef.current?.dispose(), []);

  const showHud =
    screen === "playing" ||
    screen === "paused" ||
    screen === "cleared" ||
    screen === "over" ||
    screen === "won";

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

      {screen === "playing" && worldOf(gameRef.current?.level ?? 0) === 3 && (
        <div className="absolute inset-x-0 bottom-2 flex items-center justify-center gap-2">
          <span className="rounded-md bg-foreground/80 px-2 py-2 text-xs font-bold text-card">Space / tap: swim up · ↓ / S: dive</span>
          <GameButton tone="secondary" className="px-2 py-2 text-[9px]" onClick={doJump}>Swim up</GameButton>
          <GameButton tone="plain" className="px-2 py-2 text-[9px]" onClick={doDive}>Dive down</GameButton>
        </div>
      )}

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
          <div className="rounded-md border-2 border-foreground bg-foreground/70 px-2 py-1.5">
            Level{" "}
            <span ref={levelEl} data-testid="level" className="text-primary">
              1
            </span>
          </div>
          <div
            ref={speedBoxEl}
            data-testid="speed-boost"
            aria-label="Speed boost seconds remaining"
            className="hidden rounded-md border-2 border-foreground bg-foreground/70 px-2 py-1.5"
          >
            ⚡ <span ref={speedEl} className="text-primary">12</span>s
          </div>
          <div ref={bossBoxEl} data-testid="dragon-health" className="hidden rounded-md border-2 border-foreground bg-foreground/70 px-2 py-1.5">
            Dragon <span ref={bossEl} className="text-accent">3/3</span> · Stomp its head!
          </div>
          {inChallenge && (
            <div className="rounded-md border-2 border-foreground bg-foreground/70 px-2 py-1.5">
              Goal <span ref={goalEl} data-testid="goal" className="text-secondary" />
            </div>
          )}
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
            <GameButton tone="primary" onClick={() => startGame()} className="sm:py-4 sm:text-sm">
              Play
            </GameButton>
            <GameButton tone="secondary" onClick={() => startGame(null, 3)}>
              Level 4 · Sea practice
            </GameButton>
            <GameButton tone="secondary" onClick={() => startGame(null, 4)}>
              Level 5 · Castle practice
            </GameButton>
            <GameButton tone="accent" onClick={() => open("ai")}>
              AI Challenge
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
            <li>🧄 Angry garlic comes in groups of 1 to 3 and chases you: never touch it!</li>
            <li>🪙 Grab K coins for +10 each.</li>
            <li>🧱 Jump onto floating floors to collect their K coins and gems.</li>
            <li>💗 The pink heart gem gives you one more life.</li>
            <li>💎 The blue gem makes you big for 8 seconds: smash everything!</li>
            <li>⚡ Grab a lightning bolt to run faster for 12 seconds.</li>
            <li>
              🚩 Every 10,000 points you finish a level and enter a new world in a new outfit.
            </li>
            <li>🤿 Level 4: tap or press Space repeatedly to swim up; ↓ or S dives down. Avoid fish, jellyfish and sharp coral. Swim through reef ledges for coins and gems.</li>
            <li>🐉 Level 5: stomp the dragon’s head three times, dodge its fire, and rescue the princess!</li>
            <li>⏸ P or Esc pauses the game.</li>
          </ul>
          <GameButton tone="primary" className="w-full" onClick={closePanel}>
            Back
          </GameButton>
        </Panel>
      )}

      {screen === "ai" && (
        <Panel title="AI Challenge">
          {challenge && !generate.isPending ? (
            <>
              <div className="rounded-lg border-2 border-foreground bg-muted p-3">
                <p className="font-display text-[10px] text-accent sm:text-xs">{challenge.name}</p>
                <p className="mt-2 text-sm font-semibold">{challenge.tagline}</p>
                <p className="mt-2 text-sm text-muted-foreground">
                  Goal: {challenge.goal.target} {GOAL_WORD[challenge.goal.kind]} ·{" "}
                  {challenge.config.lives} {challenge.config.lives === 1 ? "life" : "lives"} ·{" "}
                  {challenge.config.startSpeed < 320
                    ? "calm pace"
                    : challenge.config.startSpeed < 450
                      ? "brisk pace"
                      : "furious pace"}
                </p>
              </div>
              <GameButton tone="primary" className="w-full" onClick={() => startGame(challenge)}>
                Play this challenge
              </GameButton>
              <GameButton
                tone="secondary"
                className="w-full"
                onClick={() => {
                  audio().play("click");
                  setChallenge(null);
                }}
              >
                Make another
              </GameButton>
            </>
          ) : (
            <form
              className="space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                const style = playStyle.trim();
                if (style.length < 3 || generate.isPending) return;
                audio().play("click");
                setAiError("");
                generate.mutate(style);
              }}
            >
              <label htmlFor="play-style" className="block text-sm font-bold">
                How do you like to play?
              </label>
              <textarea
                id="play-style"
                rows={2}
                maxLength={PLAY_STYLE_MAX}
                value={playStyle}
                onChange={(e) => setPlayStyle(e.target.value)}
                disabled={generate.isPending}
                placeholder="e.g. slow start, lots of cats to kick"
                className="w-full resize-none rounded-lg border-4 border-foreground bg-background/40 p-2 text-sm font-semibold text-foreground select-text placeholder:text-muted-foreground focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-ring"
              />
              <div className="flex flex-wrap justify-center gap-1.5">
                {STYLE_IDEAS.map((idea) => (
                  <button
                    key={idea}
                    type="button"
                    disabled={generate.isPending}
                    onClick={() => setPlayStyle(idea)}
                    className="rounded-full border-2 border-foreground bg-muted px-2 py-1 text-xs font-bold hover:bg-primary"
                  >
                    {idea}
                  </button>
                ))}
              </div>
              {aiError && (
                <p role="alert" className="text-sm font-bold text-accent">
                  {aiError}
                </p>
              )}
              <button
                type="submit"
                disabled={generate.isPending || playStyle.trim().length < 3}
                className="w-full rounded-lg border-4 border-foreground bg-accent px-4 py-3 font-display text-[10px] leading-none text-accent-foreground uppercase shadow-block disabled:opacity-60 sm:text-xs"
              >
                {generate.isPending ? "Building your challenge…" : "Create my challenge"}
              </button>
            </form>
          )}
          <GameButton tone="plain" className="w-full" onClick={closePanel}>
            Back
          </GameButton>
        </Panel>
      )}

      {screen === "cleared" && clearedLevel !== null && (
        <div className="absolute inset-0 flex items-center justify-end p-3 sm:p-6">
          <div className="w-full max-w-xs rounded-xl border-4 border-foreground bg-card p-4 text-center text-card-foreground shadow-block">
            <h2 className="font-display text-xs text-accent sm:text-sm">
              Level {clearedLevel + 1} complete!
            </h2>
            <p className="mt-3 text-sm font-semibold">
              You reached {((clearedLevel + 1) * LEVEL_SCORE).toLocaleString("en-US")} points in{" "}
              {STAGES[worldOf(clearedLevel)]?.name}. Next stop:{" "}
              {STAGES[worldOf(clearedLevel + 1)]?.name}.
            </p>
            <div className="mt-4 space-y-3">
              <GameButton tone="primary" className="w-full" onClick={continueLevel}>
                Next level
              </GameButton>
              <GameButton tone="plain" className="w-full" onClick={toMenu}>
                Menu
              </GameButton>
            </div>
          </div>
        </div>
      )}

      {screen === "won" && (
        <Panel side={gameRef.current?.rescued ?? false} title={gameRef.current?.rescued ? "Princess rescued!" : "Challenge complete!"}>
          <p className="text-sm font-semibold">
            {gameRef.current?.rescued ? "You defeated the dragon and freed the princess! Final score: " : `You beat “${challengeRef.current?.name}” with a score of `}
            <span data-testid="final-score">{result.score}</span> and {result.coins} coins.
          </p>
          <GameButton
            tone="primary"
            className="w-full"
            onClick={() => startGame(challengeRef.current, practiceWorldRef.current)}
          >
            Play it again
          </GameButton>
          <GameButton tone="plain" className="w-full" onClick={toMenu}>
            Menu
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
          <GameButton
            tone="primary"
            className="w-full"
            onClick={() => startGame(challengeRef.current, practiceWorldRef.current)}
          >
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
