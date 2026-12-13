// 効果音と BGM。2026-12-13 から、にゃんどくと同じ ElevenLabs 製の録音（src/assets/sfx/*.wav）と
// Suno 製の BGM（src/assets/bgm/main.mp3）を鳴らす。下の合成音は、録音を読み込めるまでの代わりにだけ使う。
// URL に ?mute を付けると鳴らさない。
import { createBgm } from './shared/bgm.ts';
import { settings } from './storage.ts';

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
const forceMute = typeof location !== 'undefined' && new URLSearchParams(location.search).has('mute');
let on = !forceMute && settings.sfx();

export const isOn = (): boolean => on;
export function setOn(v: boolean): void {
  on = v && !forceMute;
  settings.setSfx(v);
}

function audio(): AudioContext | null {
  if (!on) return null;
  try {
    if (!ctx) {
      ctx = new AudioContext();
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -10;
      comp.knee.value = 20;
      comp.ratio.value = 6;
      comp.attack.value = 0.003;
      comp.release.value = 0.15;
      master = ctx.createGain();
      master.gain.value = 2.2;
      master.connect(comp).connect(ctx.destination);
    }
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

const last: Record<string, number> = {};
const gate = (k: string, ms: number): boolean => {
  const n = performance.now();
  if (n - (last[k] ?? -1e9) < ms) return false;
  last[k] = n;
  return true;
};

function tone(freq: number, dur: number, type: OscillatorType, vol: number, at = 0, slideTo?: number, lp = 0): void {
  const c = audio();
  if (!c || !master) return;
  const t0 = c.currentTime + at;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t0);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  if (lp) {
    const f = c.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = lp;
    o.connect(f).connect(g);
  } else o.connect(g);
  g.connect(master);
  o.start(t0);
  o.stop(t0 + dur + 0.03);
}

// ペンタトニック（ド レ ミ ソ ラ）。連鎖が深くなるほど音が上がる。
const SCALE = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.5, 1567.98, 1760];
const buzz = (ms: number): void => {
  try {
    navigator.vibrate?.(ms);
  } catch {
    /* 無視 */
  }
};

const synthSfx = {
  /** 泡をタップして水が増えた（v = 増えたあとのつぶ数 1〜3） */
  add(v: number): void {
    tone(380 + v * 90, 0.11, 'sine', 0.16, 0, 520 + v * 110);
  },
  /** 泡がはじけた。depth = 連鎖の深さ（0 から） */
  pop(depth: number): void {
    if (!gate('pop', 35)) return;
    const f = SCALE[Math.min(depth, SCALE.length - 1)]!;
    tone(f, 0.22, 'triangle', 0.16, 0, f * 1.5, 3200);
    tone(f * 2, 0.12, 'sine', 0.05, 0.02);
    buzz(8);
  },
  /** しずくが泡に着いた */
  land(): void {
    if (gate('land', 40)) tone(980, 0.05, 'sine', 0.05);
  },
  /** しずくが石に当たった */
  plink(): void {
    if (gate('plink', 50)) tone(1500, 0.05, 'square', 0.04, 0, 900, 2600);
  },
  /** しずくが鏡で曲がった */
  bounce(): void {
    if (gate('bounce', 50)) tone(1900, 0.05, 'sine', 0.05, 0, 2400);
  },
  /** 泡のないマスをタップ */
  nope(): void {
    if (gate('nope', 120)) tone(170, 0.09, 'triangle', 0.09, 0, 130, 700);
  },
  undo(): void {
    if (gate('undo', 60)) tone(420, 0.08, 'sine', 0.07, 0, 300);
  },
  clear(): void {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      tone(f, 0.34, 'triangle', 0.11, i * 0.1, 0, 3400);
      tone(f * 2, 0.2, 'sine', 0.03, i * 0.1 + 0.02);
    });
    tone(1318.5, 0.6, 'sine', 0.05, 0.42);
    buzz(60);
  },
  star(i: number): void {
    tone(SCALE[2 + i * 2]!, 0.18, 'sine', 0.08);
  },
};

// ---- 録音（にゃんどくと同じ音。読み込めるまでは上の合成音が鳴る）----
type SampleName = 'cross' | 'conflict' | 'win';
const sampleUrls = import.meta.glob('../assets/sfx/*.wav', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const buffers = new Map<SampleName, AudioBuffer>();
const SAMPLE_GAIN: Record<SampleName, number> = { cross: 0.16, conflict: 0.12, win: 0.36 };
let loading = false;
function loadSamples(c: AudioContext): void {
  if (loading) return;
  loading = true;
  for (const [path, url] of Object.entries(sampleUrls)) {
    const m = /\/(\w+)\.wav$/.exec(path);
    if (!m) continue;
    fetch(url)
      .then((r) => r.arrayBuffer())
      .then((d) => c.decodeAudioData(d))
      .then((buf) => buffers.set(m[1] as SampleName, buf))
      .catch(() => {
        /* 読めなければ合成音のまま */
      });
  }
}
const semis = (n: number): number => Math.pow(2, n / 12);
/** 録音を鳴らす。rate は再生速度（音の高さ）。鳴らせたら true（音を切っているときも true）。 */
function sample(name: SampleName, rate = 1, gainScale = 1, at = 0): boolean {
  if (!on) return true;
  const c = audio();
  if (!c || !master) return true;
  loadSamples(c);
  const buf = buffers.get(name);
  if (!buf) return false;
  const src = c.createBufferSource();
  src.buffer = buf;
  src.playbackRate.value = rate;
  const g = c.createGain();
  g.gain.value = SAMPLE_GAIN[name] * gainScale;
  src.connect(g).connect(master);
  src.start(c.currentTime + at);
  return true;
}
// 連鎖が深くなるほど高く（ペンタトニックの段）
const LADDER = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21];

export const sfx = {
  add(v: number): void {
    if (!sample('cross', semis(-4 + v * 2), 0.8)) synthSfx.add(v);
  },
  pop(depth: number): void {
    if (!gate('pop-s', 35)) return;
    if (sample('cross', semis(3 + LADDER[Math.min(depth, LADDER.length - 1)]!), 1.25)) buzz(8);
    else synthSfx.pop(depth);
  },
  land(): void {
    if (!gate('land-s', 40)) return;
    if (!sample('cross', semis(14), 0.35)) synthSfx.land();
  },
  plink(): void {
    if (!gate('plink-s', 50)) return;
    if (!sample('cross', semis(-9), 0.5)) synthSfx.plink();
  },
  bounce(): void {
    if (!gate('bounce-s', 50)) return;
    if (!sample('cross', semis(19), 0.45)) synthSfx.bounce();
  },
  nope(): void {
    if (!gate('nope-s', 250)) return;
    if (!sample('conflict', 1, 0.8)) synthSfx.nope();
  },
  undo(): void {
    if (!gate('undo-s', 60)) return;
    if (!sample('cross', semis(-5), 0.9)) synthSfx.undo();
  },
  clear(): void {
    if (sample('win')) buzz(60);
    else synthSfx.clear();
  },
  star(i: number): void {
    if (!sample('cross', semis(12 + i * 4), 0.9)) synthSfx.star(i);
  },
};

/** iOS などで、最初の操作の中で音を使えるようにする（タッチの pointerdown は操作と数えられないため）。 */
function unlockOnce(): void {
  const go = (): void => {
    const c = audio();
    if (c) loadSamples(c);
    if (c && c.state === 'running') {
      document.removeEventListener('pointerup', go, true);
      document.removeEventListener('click', go, true);
      document.removeEventListener('keydown', go, true);
    }
  };
  document.addEventListener('pointerup', go, true);
  document.addEventListener('click', go, true);
  document.addEventListener('keydown', go, true);
}
if (typeof document !== 'undefined') unlockOnce();

// ---- BGM ----
// 部品は shared-ui の bgm.ts をそのまま写したもの（src/ui/shared/bgm.ts。drop-burst は sync.mjs の配り先に入っていない）。
// 曲はにゃんどくと同じ Suno 製「Lilting Garden Path」。効果音の入切とは別に持つ。
const bgmUrl = Object.values(import.meta.glob('../assets/bgm/main.mp3', { eager: true, query: '?url', import: 'default' }) as Record<string, string>)[0];
const bgm = createBgm({ url: bgmUrl, on: !forceMute && settings.bgm() });
export const isBgmOn = (): boolean => bgm.isOn();
export function setBgmOn(v: boolean): void {
  settings.setBgm(v);
  bgm.setOn(v && !forceMute);
}
