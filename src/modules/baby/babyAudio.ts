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

/** 咚咚小鼓（柔和弹性低鼓，零延迟） */
export function playBabyDrum(volume = 0.28): void {
  const ac = getAudioCtx();
  if (!ac) return;
  const now = ac.currentTime;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(170, now);
  osc.frequency.exponentialRampToValueAtTime(58, now + 0.14);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(volume, now + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
  osc.connect(gain);
  gain.connect(ac.destination);
  osc.start(now);
  osc.stop(now + 0.24);
}

/** 清脆拍拍手（双拍滤波噪声，温柔不刺耳） */
export function playBabyClap(volume = 0.18): void {
  const ac = getAudioCtx();
  if (!ac) return;
  const burst = (offsetSec: number, gainPeak: number) => {
    const start = ac.currentTime + offsetSec;
    const len = Math.floor(ac.sampleRate * 0.09);
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.28));
    }
    const src = ac.createBufferSource();
    src.buffer = buf;
    const filter = ac.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1450, start);
    filter.Q.setValueAtTime(1.4, start);
    const gain = ac.createGain();
    gain.gain.setValueAtTime(gainPeak, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.09);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ac.destination);
    src.start(start);
  };
  burst(0, volume);
  burst(0.024, volume * 0.72);
}

/** 摇铃铛 / 铃鼓（清脆柔和的高音闪烁） */
export function playBabyBell(volume = 0.15): void {
  const ac = getAudioCtx();
  if (!ac) return;
  const freqs = [1567.98, 2093.0, 2637.02];
  freqs.forEach((f, idx) => {
    const start = ac.currentTime + idx * 0.022;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(f, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(volume * (1 - idx * 0.2), start + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.26);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(start);
    osc.stop(start + 0.28);
  });
}

/** 放礼花欢呼音（明亮上行琶音） */
export function playBabyCheer(): void {
  const notes = [523.25, 659.25, 783.99, 880.0, 1046.5];
  notes.forEach((f, i) => {
    window.setTimeout(() => playBabyNote(f, 0.36, 'musicbox', 0.2), i * 65);
  });
  window.setTimeout(() => playBabyBell(0.14), 260);
}

/** 柔和 Q 弹低音贝斯（伴奏铺底） */
function playSoftBass(freq: number, durSec: number, volume = 0.12): void {
  const ac = getAudioCtx();
  if (!ac) return;
  const now = ac.currentTime;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(volume, now + 0.016);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + Math.max(0.18, durSec));
  osc.connect(gain);
  gain.connect(ac.destination);
  osc.start(now);
  osc.stop(now + Math.max(0.22, durSec + 0.04));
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

/* ===================== 宝宝音乐舞会 · 动感律动伴奏引擎 ===================== */

const DANCE_FREQ: Record<string, number> = {
  G4: 392.0,
  A4: 440.0,
  B4: 493.88,
  C5: 523.25,
  D5: 587.33,
  E5: 659.25,
  F5: 698.46,
  G5: 783.99,
  A5: 880.0,
  B5: 987.77,
  C6: 1046.5,
  D6: 1174.66,
};

const BASS_CYCLE = [130.81, 196.0, 174.61, 196.0]; // C3 - G3 - F3 - G3

export interface BabyDanceSong {
  id: string;
  emoji: string;
  title: string;
  actionTag: string;
  cheerZh: string;
  color: string;
  beatMs: number;
  /** [noteName | 'R'(rest) | 'CLAP', beats] */
  melody: [string, number][];
}

export const BABY_DANCE_SONGS: BabyDanceSong[] = [
  {
    id: 'shark',
    emoji: '🦈',
    title: '鲨鱼宝宝',
    actionTag: '拍手摇摆',
    cheerZh: '鲨鱼宝宝，游呀游，拍拍小手跳起来！',
    color: '#FF7EB6',
    beatMs: 420,
    melody: [
      ['G4', 1], ['A4', 1], ['C5', 0.5], ['C5', 0.5], ['C5', 0.5], ['C5', 0.25], ['C5', 0.5], ['C5', 0.25], ['C5', 0.5],
      ['G4', 0.5], ['A4', 0.5], ['C5', 0.5], ['C5', 0.5], ['C5', 0.5], ['C5', 0.25], ['C5', 0.5], ['C5', 0.25], ['C5', 0.5],
      ['G4', 0.5], ['A4', 0.5], ['C5', 0.5], ['C5', 0.5], ['C5', 0.5], ['C5', 0.25], ['C5', 0.5], ['C5', 0.25], ['C5', 0.5],
      ['C5', 0.5], ['C5', 0.5], ['B4', 2],
    ],
  },
  {
    id: 'happy',
    emoji: '👏',
    title: '幸福拍手歌',
    actionTag: '拍拍手啪啪',
    cheerZh: '如果感到幸福你就拍拍手，啪啪！跳一跳！',
    color: '#FF9E57',
    beatMs: 400,
    melody: [
      ['G4', 0.5], ['G4', 0.5], ['C5', 0.5], ['C5', 0.5], ['C5', 0.5], ['C5', 0.5], ['B4', 0.5], ['C5', 0.5], ['D5', 1],
      ['CLAP', 0.5], ['CLAP', 0.5], ['R', 1],
      ['G4', 0.5], ['G4', 0.5], ['D5', 0.5], ['D5', 0.5], ['D5', 0.5], ['D5', 0.5], ['C5', 0.5], ['D5', 0.5], ['E5', 1],
      ['CLAP', 0.5], ['CLAP', 0.5], ['R', 1],
      ['E5', 0.5], ['E5', 0.5], ['F5', 0.5], ['F5', 0.5], ['F5', 0.5], ['F5', 0.5], ['A4', 0.5], ['A4', 0.5], ['F5', 1],
      ['E5', 0.5], ['E5', 0.5], ['D5', 0.5], ['C5', 0.5], ['D5', 0.5], ['D5', 0.5], ['C5', 2],
    ],
  },
  {
    id: 'bus',
    emoji: '🚌',
    title: '巴士车轮转',
    actionTag: '转个圈圈',
    cheerZh: '巴士车轮转呀转，大家一起来转圈！',
    color: '#5CC3FF',
    beatMs: 410,
    melody: [
      ['G4', 0.5], ['C5', 1], ['C5', 0.5], ['C5', 0.5], ['C5', 1], ['E5', 1], ['G5', 1], ['E5', 1], ['C5', 2],
      ['D5', 1], ['B4', 1], ['G4', 2], ['G5', 1], ['E5', 1], ['C5', 2],
      ['G4', 0.5], ['C5', 1], ['C5', 0.5], ['C5', 0.5], ['C5', 1], ['E5', 1], ['G5', 1], ['E5', 1], ['C5', 2],
      ['D5', 1], ['G4', 1], ['C5', 2],
    ],
  },
  {
    id: 'tigers',
    emoji: '🐯',
    title: '两只老虎',
    actionTag: '快快跑跳',
    cheerZh: '两只老虎跑得快，扭扭小屁股跳一跳！',
    color: '#FFC44D',
    beatMs: 390,
    melody: [
      ['C5', 1], ['D5', 1], ['E5', 1], ['C5', 1],
      ['C5', 1], ['D5', 1], ['E5', 1], ['C5', 1],
      ['E5', 1], ['F5', 1], ['G5', 2],
      ['E5', 1], ['F5', 1], ['G5', 2],
      ['G5', 0.5], ['A5', 0.5], ['G5', 0.5], ['F5', 0.5], ['E5', 1], ['C5', 1],
      ['G5', 0.5], ['A5', 0.5], ['G5', 0.5], ['F5', 0.5], ['E5', 1], ['C5', 1],
      ['C5', 1], ['G4', 1], ['C5', 2],
      ['C5', 1], ['G4', 1], ['C5', 2],
    ],
  },
  {
    id: 'rabbit',
    emoji: '🐰',
    title: '小兔子乖乖',
    actionTag: '蹦蹦跳跳',
    cheerZh: '小兔子乖乖，竖起小耳朵蹦蹦跳！',
    color: '#FF8AC5',
    beatMs: 410,
    melody: [
      ['G5', 1], ['G5', 1], ['E5', 1], ['G5', 1], ['A5', 1], ['G5', 1], ['E5', 2],
      ['D5', 1], ['E5', 1], ['D5', 1], ['C5', 1], ['D5', 2], ['R', 1],
      ['E5', 1], ['E5', 1], ['G5', 1], ['E5', 1], ['D5', 1], ['C5', 1], ['D5', 2],
      ['E5', 1], ['D5', 1], ['C5', 2], ['R', 1],
    ],
  },
  {
    id: 'twinkle',
    emoji: '⭐',
    title: '小星星舞曲',
    actionTag: '摇摇小手',
    cheerZh: '一闪一闪亮晶晶，举起小手摇一摇！',
    color: '#A58DFF',
    beatMs: 430,
    melody: [
      ['C5', 1], ['C5', 1], ['G5', 1], ['G5', 1], ['A5', 1], ['A5', 1], ['G5', 2],
      ['F5', 1], ['F5', 1], ['E5', 1], ['E5', 1], ['D5', 1], ['D5', 1], ['C5', 2],
      ['G5', 1], ['G5', 1], ['F5', 1], ['F5', 1], ['E5', 1], ['E5', 1], ['D5', 2],
      ['G5', 1], ['G5', 1], ['F5', 1], ['F5', 1], ['E5', 1], ['E5', 1], ['D5', 2],
      ['C5', 1], ['C5', 1], ['G5', 1], ['G5', 1], ['A5', 1], ['A5', 1], ['G5', 2],
      ['F5', 1], ['F5', 1], ['E5', 1], ['E5', 1], ['D5', 1], ['D5', 1], ['C5', 2],
    ],
  },
  {
    id: 'friend',
    emoji: '🐸',
    title: '找朋友拍手',
    actionTag: '拉拉小手',
    cheerZh: '找呀找呀找朋友，敬个礼，握握手！',
    color: '#5AD697',
    beatMs: 395,
    melody: [
      ['G5', 1], ['A5', 1], ['G5', 1], ['E5', 1],
      ['G5', 1], ['A5', 1], ['G5', 1], ['E5', 1],
      ['G5', 1], ['G5', 1], ['E5', 1], ['C5', 1],
      ['D5', 1], ['E5', 1], ['D5', 2],
      ['E5', 1], ['G5', 1], ['E5', 1], ['D5', 1],
      ['C5', 1], ['D5', 1], ['E5', 1], ['G5', 1],
      ['A5', 1], ['G5', 1], ['E5', 1], ['D5', 1],
      ['C5', 2], ['CLAP', 0.5], ['CLAP', 0.5], ['R', 1],
    ],
  },
  {
    id: 'mary',
    emoji: '🐑',
    title: '小羊羔踏步',
    actionTag: '踏踏小脚',
    cheerZh: '小羊羔，踏踏步，左摇摇，右摇摇！',
    color: '#73C2FB',
    beatMs: 400,
    melody: [
      ['E5', 1], ['D5', 1], ['C5', 1], ['D5', 1], ['E5', 1], ['E5', 1], ['E5', 2],
      ['D5', 1], ['D5', 1], ['D5', 2], ['E5', 1], ['G5', 1], ['G5', 2],
      ['E5', 1], ['D5', 1], ['C5', 1], ['D5', 1], ['E5', 1], ['E5', 1], ['E5', 1], ['E5', 1],
      ['D5', 1], ['D5', 1], ['E5', 1], ['D5', 1], ['C5', 3], ['R', 1],
    ],
  },
];

/**
 * 启动一首带鼓点 + 贝斯 + 主旋律的宝宝律动舞曲，自动循环并回调每个节拍驱动小动物踩点跳舞
 */
export function startDanceTrack(
  song: BabyDanceSong,
  options: {
    onBeat?: (beatIdx: number) => void;
    onPhraseLoop?: (loopCount: number) => void;
  } = {},
): () => void {
  let stopped = false;
  let melodyTimer: number | null = null;
  let beatTimer: number | null = null;
  let mIdx = 0;
  let beatCount = 0;
  let loopCount = 0;

  // 1. 固定鼓点 + Q弹低音节拍器（咚 - 哒 - 咚 - 哒）
  const tickBeat = () => {
    if (stopped) return;
    const stepInBar = beatCount % 4;
    if (stepInBar === 0 || stepInBar === 2) {
      playBabyDrum(0.2);
      const bassFreq = BASS_CYCLE[Math.floor(beatCount / 2) % BASS_CYCLE.length];
      playSoftBass(bassFreq, (song.beatMs * 1.4) / 1000, 0.11);
    } else {
      playBabyClap(0.11);
      if (stepInBar === 3) playBabyBell(0.06);
    }
    options.onBeat?.(beatCount);
    beatCount += 1;
    beatTimer = window.setTimeout(tickBeat, song.beatMs);
  };

  // 2. 明亮主旋律
  const tickMelody = () => {
    if (stopped) return;
    if (mIdx >= song.melody.length) {
      mIdx = 0;
      loopCount += 1;
      options.onPhraseLoop?.(loopCount);
      melodyTimer = window.setTimeout(tickMelody, song.beatMs * 2);
      return;
    }
    const [token, beats] = song.melody[mIdx];
    mIdx += 1;
    if (token === 'CLAP') {
      playBabyClap(0.22);
    } else if (token !== 'R' && DANCE_FREQ[token]) {
      playBabyNote(DANCE_FREQ[token], (beats * song.beatMs) / 1000, 'marimba', 0.24);
    }
    melodyTimer = window.setTimeout(tickMelody, Math.max(110, Math.round(beats * song.beatMs)));
  };

  tickBeat();
  tickMelody();

  return () => {
    stopped = true;
    if (melodyTimer !== null) window.clearTimeout(melodyTimer);
    if (beatTimer !== null) window.clearTimeout(beatTimer);
  };
}
