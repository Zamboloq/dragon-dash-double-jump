// All sounds are synthesised in the browser, so there are no audio files to load.

export type Sfx =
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
  | "menu"
  | "win"
  | "levelUp"
  | "levelClear"
  | "hit"
  | "gameOver"
  | "click"
  | "start"
  | "pause";

const midi = (n: number) => 440 * Math.pow(2, (n - 69) / 12);

// 0 = rest. Eight bars of eighth notes.
const MELODY = [
  76, 79, 84, 79, 76, 79, 84, 0, 77, 81, 84, 81, 77, 81, 84, 0, 79, 83, 86, 83, 79, 83, 86, 88, 84,
  0, 79, 0, 76, 79, 72, 0, 69, 72, 76, 81, 76, 72, 76, 0, 77, 0, 81, 0, 84, 81, 77, 0, 74, 79, 83,
  86, 83, 79, 74, 0, 72, 76, 79, 84, 0, 0, 0, 0,
];
const BASS = [48, 53, 55, 48, 45, 53, 55, 48];
const STEP = 0.19;

// A calm tune for the options menu.
const MENU_MELODY = [
  60, 64, 67, 72, 67, 64, 57, 60, 64, 69, 64, 60, 53, 57, 60, 65, 60, 57, 55, 59, 62, 67, 62, 59,
];
const MENU_BASS = [36, 33, 29, 31];
const MENU_STEP = 0.24;

// A bouncy tune for the main menu.
const TITLE_MELODY = [
  72, 0, 76, 79, 0, 76, 72, 0, 69, 0, 72, 76, 0, 72, 69, 0, 65, 0, 69, 72, 0, 69, 65, 0, 67, 0, 71,
  74, 0, 71, 67, 0,
];
const TITLE_BASS = [48, 45, 41, 43];
const TITLE_STEP = 0.2;

// A cheerful party tune for the end-of-level celebration.
const PARTY_MELODY = [
  72, 76, 79, 76, 84, 79, 76, 79, 77, 81, 84, 81, 89, 84, 81, 84, 72, 76, 79, 76, 84, 79, 76, 79,
  79, 83, 86, 83, 91, 86, 83, 79,
];
const PARTY_BASS = [48, 53, 48, 55];
const PARTY_STEP = 0.14;

export type Track = "game" | "menu" | "title" | "party";

export class GameAudio {
  private ctx: AudioContext | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private nextTime = 0;
  private step = 0;
  private track: Track = "game";
  /** Semitones added to the game tune; each level plays a little higher. */
  transpose = 0;
  musicOn = true;
  sfxOn = true;

  /** Must be called from a click or key press: browsers block sound before that. */
  private ensure(): AudioContext | null {
    if (typeof window === "undefined") return null;
    if (!this.ctx) {
      const Ctor =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      this.ctx = new Ctor();
      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.35;
      this.sfxGain.connect(this.ctx.destination);
      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.16;
      this.musicGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === "suspended") void this.ctx.resume();
    return this.ctx;
  }

  private tone(
    out: GainNode,
    type: OscillatorType,
    freq: number,
    start: number,
    dur: number,
    vol: number,
    slideTo?: number,
  ) {
    const ctx = this.ctx;
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, start + dur);
    g.gain.setValueAtTime(0.0001, start);
    g.gain.linearRampToValueAtTime(vol, start + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    osc.connect(g).connect(out);
    osc.start(start);
    osc.stop(start + dur + 0.02);
  }

  private noise(out: GainNode, start: number, dur: number, vol: number) {
    const ctx = this.ctx;
    if (!ctx) return;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, start);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    src.connect(g).connect(out);
    src.start(start);
  }

  play(name: Sfx) {
    if (!this.sfxOn) return;
    const ctx = this.ensure();
    const out = this.sfxGain;
    if (!ctx || !out) return;
    const t = ctx.currentTime;
    switch (name) {
      case "swim":
        this.tone(out, "sine", 180, t, 0.14, 0.55, 500);
        this.tone(out, "sine", 330, t + 0.08, 0.12, 0.35, 650);
        break;
      case "dragonHit":
        this.noise(out, t, 0.18, 0.6);
        this.tone(out, "sawtooth", 180, t, 0.4, 0.6, 45);
        break;
      case "dragonFire":
        this.noise(out, t, 0.35, 0.45);
        this.tone(out, "sawtooth", 90, t, 0.3, 0.4, 180);
        break;
      case "jump":
        this.tone(out, "square", 330, t, 0.18, 0.5, 760);
        break;
      case "doubleJump":
        this.tone(out, "square", 520, t, 0.16, 0.5, 1100);
        break;
      case "stomp":
        this.noise(out, t, 0.12, 0.6);
        this.tone(out, "square", 420, t, 0.16, 0.6, 90);
        this.tone(out, "square", midi(83), t + 0.1, 0.08, 0.5);
        this.tone(out, "square", midi(88), t + 0.18, 0.22, 0.5);
        break;
      case "coin":
        this.tone(out, "square", midi(83), t, 0.07, 0.45);
        this.tone(out, "square", midi(88), t + 0.07, 0.25, 0.45);
        break;
      case "hit":
        this.noise(out, t, 0.2, 0.5);
        this.tone(out, "sawtooth", 300, t, 0.35, 0.6, 60);
        break;
      case "smash":
        this.noise(out, t, 0.18, 0.7);
        this.tone(out, "sawtooth", 220, t, 0.2, 0.6, 55);
        this.tone(out, "square", midi(79), t + 0.08, 0.14, 0.4);
        break;
      case "garlic":
        // Angry grumbling when a garlic group charges in.
        this.tone(out, "sawtooth", 150, t, 0.14, 0.45, 95);
        this.tone(out, "sawtooth", 170, t + 0.15, 0.14, 0.45, 100);
        this.tone(out, "sawtooth", 190, t + 0.3, 0.22, 0.5, 80);
        break;
      case "heart":
        [72, 76, 79, 84, 88].forEach((n, i) =>
          this.tone(out, "triangle", midi(n), t + i * 0.08, 0.2, 0.8),
        );
        break;
      case "grow":
        [48, 55, 60, 52, 59, 64, 55, 62, 67, 72].forEach((n, i) =>
          this.tone(out, "square", midi(n), t + i * 0.055, 0.1, 0.45),
        );
        break;
      case "shrink":
        [72, 67, 62, 55].forEach((n, i) =>
          this.tone(out, "square", midi(n), t + i * 0.07, 0.1, 0.4),
        );
        break;
      case "speed":
        // An electric zap followed by a fast rising charge.
        this.noise(out, t, 0.08, 0.35);
        [60, 67, 72, 79, 84].forEach((n, i) =>
          this.tone(out, "square", midi(n), t + i * 0.045, 0.12, 0.45),
        );
        this.tone(out, "sawtooth", 180, t, 0.3, 0.25, 900);
        break;
      case "speedEnd":
        [79, 72, 67].forEach((n, i) =>
          this.tone(out, "triangle", midi(n), t + i * 0.07, 0.12, 0.35),
        );
        break;
      case "levelClear": {
        // Victory fanfare: a quick climb, then three proud notes with harmony.
        [60, 64, 67, 72, 76].forEach((n, i) =>
          this.tone(out, "square", midi(n), t + i * 0.09, 0.14, 0.5),
        );
        const big: [number, number, number][] = [
          [79, 0.5, 0.28],
          [77, 0.8, 0.14],
          [79, 0.95, 0.14],
          [84, 1.1, 0.7],
        ];
        for (const [n, at, dur] of big) {
          this.tone(out, "square", midi(n), t + at, dur, 0.55);
          this.tone(out, "square", midi(n - 5), t + at, dur, 0.35);
          this.tone(out, "triangle", midi(n - 24), t + at, dur, 0.9);
        }
        this.noise(out, t + 1.1, 0.3, 0.3);
        break;
      }
      case "levelUp":
        [60, 64, 67, 72, 76, 79, 84].forEach((n, i) =>
          this.tone(out, "square", midi(n), t + i * 0.07, 0.16, 0.5),
        );
        this.tone(out, "triangle", midi(48), t, 0.6, 0.8);
        break;
      case "win":
        [72, 76, 79, 84, 79, 84, 88, 91].forEach((n, i) => {
          this.tone(out, "square", midi(n), t + i * 0.11, 0.2, 0.5);
          this.tone(out, "triangle", midi(n - 12), t + i * 0.11, 0.2, 0.7);
        });
        break;
      case "menu":
        [67, 72, 76].forEach((n, i) =>
          this.tone(out, "triangle", midi(n), t + i * 0.09, 0.22, 0.8),
        );
        break;
      case "gameOver": {
        // A long, sad falling tune with a low final chord.
        this.noise(out, t, 0.25, 0.5);
        this.tone(out, "sawtooth", 400, t, 0.4, 0.5, 70);
        const tune = [76, 72, 69, 67, 64, 60, 57];
        tune.forEach((n, i) => {
          const at = t + 0.4 + i * 0.17;
          this.tone(out, "square", midi(n), at, 0.24, 0.55);
          this.tone(out, "triangle", midi(n - 12), at, 0.24, 0.7);
        });
        const end = t + 0.4 + tune.length * 0.17;
        [45, 48, 52].forEach((n) => this.tone(out, "square", midi(n), end, 0.9, 0.4));
        this.tone(out, "triangle", midi(33), end, 1.1, 0.9);
        break;
      }
      case "click":
        this.tone(out, "square", 660, t, 0.06, 0.35);
        break;
      case "start":
        [60, 64, 67, 72].forEach((n, i) =>
          this.tone(out, "square", midi(n), t + i * 0.07, 0.12, 0.45),
        );
        break;
      case "pause":
        this.tone(out, "triangle", 520, t, 0.1, 0.5);
        this.tone(out, "triangle", 390, t + 0.1, 0.14, 0.5);
        break;
    }
  }

  private schedule() {
    const ctx = this.ctx;
    const out = this.musicGain;
    if (!ctx || !out) return;
    while (this.track === "menu" && this.nextTime < ctx.currentTime + 0.25) {
      const i = this.step % MENU_MELODY.length;
      const note = MENU_MELODY[i] ?? 60;
      this.tone(out, "triangle", midi(note), this.nextTime, MENU_STEP * 1.8, 0.9);
      if (i % 6 === 0) {
        const bass = MENU_BASS[Math.floor(i / 6)] ?? 36;
        this.tone(out, "sine", midi(bass + 12), this.nextTime, MENU_STEP * 5.5, 1);
      }
      this.nextTime += MENU_STEP;
      this.step += 1;
    }
    while (this.track === "party" && this.nextTime < ctx.currentTime + 0.25) {
      const i = this.step % PARTY_MELODY.length;
      const note = PARTY_MELODY[i] ?? 72;
      this.tone(out, "square", midi(note), this.nextTime, PARTY_STEP * 0.9, 0.45);
      if (i % 2 === 0) {
        const root = PARTY_BASS[Math.floor(i / 8)] ?? 48;
        this.tone(
          out,
          "triangle",
          midi(i % 4 === 0 ? root : root + 7),
          this.nextTime,
          PARTY_STEP * 1.6,
          1,
        );
      } else {
        this.noise(out, this.nextTime, 0.05, 0.25); // hand claps
      }
      this.nextTime += PARTY_STEP;
      this.step += 1;
    }
    while (this.track === "title" && this.nextTime < ctx.currentTime + 0.25) {
      const i = this.step % TITLE_MELODY.length;
      const note = TITLE_MELODY[i] ?? 0;
      if (note) this.tone(out, "square", midi(note), this.nextTime, TITLE_STEP * 1.2, 0.35);
      if (i % 4 === 0) {
        const root = TITLE_BASS[Math.floor(i / 8)] ?? 48;
        this.tone(
          out,
          "triangle",
          midi(i % 8 === 0 ? root : root + 7),
          this.nextTime,
          TITLE_STEP * 3,
          0.9,
        );
      }
      this.nextTime += TITLE_STEP;
      this.step += 1;
    }
    while (this.track === "game" && this.nextTime < ctx.currentTime + 0.25) {
      const i = this.step % MELODY.length;
      const note = MELODY[i] ?? 0;
      if (note) {
        this.tone(out, "square", midi(note + this.transpose), this.nextTime, STEP * 0.9, 0.5);
      }
      if (i % 2 === 0) {
        const root = BASS[Math.floor(i / 8)] ?? 48;
        const bass = i % 4 === 0 ? root : root + 7;
        this.tone(out, "triangle", midi(bass + this.transpose), this.nextTime, STEP * 1.6, 0.9);
      } else {
        this.noise(out, this.nextTime, 0.04, 0.18);
      }
      this.nextTime += STEP;
      this.step += 1;
    }
  }

  /** `delay` lets a jingle finish before the tune comes in. */
  startMusic(track: Track = "game", delay = 0.05) {
    if (!this.musicOn) return;
    if (this.timer && this.track === track) return;
    this.stopMusic();
    const ctx = this.ensure();
    if (!ctx) return;
    this.track = track;
    this.step = 0;
    this.nextTime = ctx.currentTime + delay;
    this.schedule();
    this.timer = setInterval(() => this.schedule(), 80);
  }

  stopMusic() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  get musicPlaying() {
    return this.timer !== null;
  }

  dispose() {
    this.stopMusic();
    void this.ctx?.close();
    this.ctx = null;
  }
}
