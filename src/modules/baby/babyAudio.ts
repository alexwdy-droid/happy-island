/**
 * 宝宝启蒙屋 · 温和 Web Audio 乐器与童趣音效合成器
 * - 专为 18 个月宝宝调校：柔和起音、无刺耳高频、零延迟、完全离线可用
 */

let ctx: AudioContext | null = null;

function getAudioCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    const AC =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') {
    void ctx.resume().catch(() => {});
  }
  return ctx;
}

export type InstrumentKind = 'marimba' | 'musicbox';

/** 弹奏单个柔和音符（木琴或八音盒音色） */
export function playBabyNote(
  freq: number,
  duration = 0.55,
  instrument: InstrumentKind = 'marimba',
  volume = 0.24,
): void {
  const ac = getAudioCtx();
  if (!ac) return;
  const now = ac.currentTime;

  const master = ac.createGain();
  master.connect(ac.destination);
  master.gain.setValueAtTime(0.0001, now);

  if (instrument === 'musicbox') {
    // 清脆温暖的八音盒：基频 + 轻柔八度泛音
    const o1 = ac.createOscillator();
    const o2 = ac.createOscillator();
    const g2 = ac.createGain();
    o1.type = 'sine';
    o2.type = 'triangle';
    o1.frequency.setValueAtTime(freq, now);
    o2.frequency.setValueAtTime(freq * 2, now);
    g2.gain.setValueAtTime(0.18, now);
    o1.connect(master);
    o2.connect(g2);
    g2.connect(master);

    master.gain.linearRampToValueAtTime(volume, now + 0.014);
    master.gain.exponentialRampToValueAtTime(0.0001, now + Math.max(0.4, duration * 1.45));

    o1.start(now);
    o2.start(now);
    o1.stop(now + Math.max(0.45, duration * 1.5));
    o2.stop(now + Math.max(0.45, duration * 1.5));
  } else {
    // 温润圆滑的木琴/马林巴音色
    const o1 = ac.createOscillator();
    const o2 = ac.createOscillator();
    const g2 = ac.createGain();
    o1.type = 'sine';
    o2.type = 'sine';
    o1.frequency.setValueAtTime(freq, now);
    o2.frequency.setValueAtTime(freq * 3, now);
    g2.gain.setValueAtTime(0.08, now);
    o1.connect(master);
    o2.connect(g2);
    g2.connect(master);

    master.gain.linearRampToValueAtTime(volume * 1.1, now + 0.012);
    master.gain.exponentialRampToValueAtTime(0.0001, now + Math.max(0.32, duration));

    o1.start(now);
    o2.start(now);
    o1.stop(now + Math.max(0.36, duration + 0.05));
    o2.stop(now + Math.max(0.36, duration + 0.05));
  }
}

/** 戳破泡泡的清脆“啵！”音效 */
export function playBubblePop(): void {
  const ac = getAudioCtx();
  if (!ac) return;
  const now = ac.currentTime;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(340, now);
  osc.frequency.exponentialRampToValueAtTime(920, now + 0.09);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(0.22, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
  osc.connect(gain);
  gain.connect(ac.destination);
  osc.start(now);
  osc.stop(now + 0.13);
}

/** 躲猫猫跳出时的欢快三连音 */
export function playPeekabooChime(): void {
  const notes = [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((f, i) => {
    window.setTimeout(() => playBabyNote(f, 0.35, 'musicbox', 0.18), i * 80);
  });
}

/** 彩虹琴键定义（C5 ~ C6） */
export interface RainbowKey {
  idx: number;
  note: string;
  solfege: string;
  freq: number;
  color: string;
  shadow: string;
  pentatonic: boolean;
}

export const RAINBOW_KEYS: RainbowKey[] = [
  { idx: 0, note: 'C5', solfege: 'Do', freq: 523.25, color: '#FF7E8B', shadow: '#E05766', pentatonic: true },
  { idx: 1, note: 'D5', solfege: 'Re', freq: 587.33, color: '#FFA45B', shadow: '#DC7D33', pentatonic: true },
  { idx: 2, note: 'E5', solfege: 'Mi', freq: 659.25, color: '#FFD452', shadow: '#D8AB29', pentatonic: true },
  { idx: 3, note: 'F5', solfege: 'Fa', freq: 698.46, color: '#7ED98B', shadow: '#54B463', pentatonic: false },
  { idx: 4, note: 'G5', solfege: 'Sol', freq: 783.99, color: '#64C8F5', shadow: '#38A0D1', pentatonic: true },
  { idx: 5, note: 'A5', solfege: 'La', freq: 880.0, color: '#8CA3FF', shadow: '#617AE0', pentatonic: true },
  { idx: 6, note: 'B5', solfege: 'Si', freq: 987.77, color: '#C18FFF', shadow: '#9762DB', pentatonic: false },
  { idx: 7, note: 'C6', solfege: 'Do+', freq: 1046.5, color: '#FF9AD5', shadow: '#DC6EB0', pentatonic: true },
];

export interface BabySong {
  id: string;
  emoji: string;
  title: string;
  tempoMs: number;
  instrument: InstrumentKind;
  /** [keyIndex (0..7, -1=rest), beats] */
  notes: [number, number][];
}

export const BABY_SONGS: BabySong[] = [
  {
    id: 'twinkle',
    emoji: '⭐',
    title: '小星星',
    tempoMs: 420,
    instrument: 'musicbox',
    notes: [
      [0, 1], [0, 1], [4, 1], [4, 1], [5, 1], [5, 1], [4, 2],
      [3, 1], [3, 1], [2, 1], [2, 1], [1, 1], [1, 1], [0, 2],
      [4, 1], [4, 1], [3, 1], [3, 1], [2, 1], [2, 1], [1, 2],
      [4, 1], [4, 1], [3, 1], [3, 1], [2, 1], [2, 1], [1, 2],
      [0, 1], [0, 1], [4, 1], [4, 1], [5, 1], [5, 1], [4, 2],
      [3, 1], [3, 1], [2, 1], [2, 1], [1, 1], [1, 1], [0, 2],
    ],
  },
  {
    id: 'tigers',
    emoji: '🐯',
    title: '两只老虎',
    tempoMs: 360,
    instrument: 'marimba',
    notes: [
      [0, 1], [1, 1], [2, 1], [0, 1], [0, 1], [1, 1], [2, 1], [0, 1],
      [2, 1], [3, 1], [4, 2], [2, 1], [3, 1], [4, 2],
      [4, 0.5], [5, 0.5], [4, 0.5], [3, 0.5], [2, 1], [0, 1],
      [4, 0.5], [5, 0.5], [4, 0.5], [3, 0.5], [2, 1], [0, 1],
      [0, 1], [4, 1], [0, 2], [0, 1], [4, 1], [0, 2],
    ],
  },
  {
    id: 'mary',
    emoji: '🐑',
    title: '玛丽有只小羊羔',
    tempoMs: 380,
    instrument: 'marimba',
    notes: [
      [2, 1], [1, 1], [0, 1], [1, 1], [2, 1], [2, 1], [2, 2],
      [1, 1], [1, 1], [1, 2], [2, 1], [4, 1], [4, 2],
      [2, 1], [1, 1], [0, 1], [1, 1], [2, 1], [2, 1], [2, 1], [2, 1],
      [1, 1], [1, 1], [2, 1], [1, 1], [0, 3],
    ],
  },
  {
    id: 'rabbit',
    emoji: '🐰',
    title: '小兔子乖乖',
    tempoMs: 390,
    instrument: 'marimba',
    notes: [
      [4, 1], [4, 1], [2, 1], [4, 1], [5, 1], [4, 1], [2, 2],
      [1, 1], [2, 1], [1, 1], [0, 1], [1, 2], [-1, 1],
      [2, 1], [2, 1], [4, 1], [2, 1], [1, 1], [0, 1], [1, 2],
      [2, 1], [1, 1], [0, 2], [0, 2],
    ],
  },
  {
    id: 'lullaby',
    emoji: '🌙',
    title: '晚安摇篮曲',
    tempoMs: 560,
    instrument: 'musicbox',
    notes: [
      [2, 0.8], [2, 0.8], [4, 2.2], [2, 0.8], [2, 0.8], [4, 2.2],
      [2, 1], [4, 1], [7, 1.5], [6, 1], [5, 1], [5, 1], [4, 2],
      [1, 0.8], [2, 0.8], [3, 1.5], [1, 1], [1, 0.8], [2, 0.8], [3, 2],
      [1, 0.8], [3, 0.8], [6, 1], [5, 1], [4, 1], [6, 1], [7, 2.5],
      [0, 0.8], [0, 0.8], [7, 2], [5, 1], [3, 1], [4, 2],
      [2, 1], [0, 1], [3, 1], [4, 1], [5, 1.5], [4, 2.5],
    ],
  },
];

/** 播放一首儿歌或摇篮曲，返回取消函数 */
export function startBabySong(
  song: BabySong,
  options: {
    loop?: boolean;
    volume?: number;
    onKey?: (keyIdx: number) => void;
    onEnd?: () => void;
  } = {},
): () => void {
  let stopped = false;
  let timer: number | null = null;
  let pos = 0;

  const step = () => {
    if (stopped) return;
    if (pos >= song.notes.length) {
      if (options.loop) {
        pos = 0;
        timer = window.setTimeout(step, 900);
        return;
      }
      options.onKey?.(-1);
      options.onEnd?.();
      return;
    }

    const [kIdx, beats] = song.notes[pos];
    pos += 1;
    if (kIdx >= 0 && RAINBOW_KEYS[kIdx]) {
      const key = RAINBOW_KEYS[kIdx];
      playBabyNote(key.freq, (beats * song.tempoMs) / 1000, song.instrument, options.volume ?? 0.2);
      options.onKey?.(kIdx);
    } else {
      options.onKey?.(-1);
    }

    timer = window.setTimeout(step, Math.round(beats * song.tempoMs));
  };

  step();

  return () => {
    stopped = true;
    if (timer !== null) window.clearTimeout(timer);
    options.onKey?.(-1);
  };
}
