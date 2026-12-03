import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { setAiVoiceOverride, speakCloudChain, type AiTtsLang, type AiVoiceOverride } from '../../core/aiTts';
import { speakSeq, speakZh, stopAllSpeech } from '../../core/speech';
import {
  BABY_SONGS,
  RAINBOW_KEYS,
  playBabyNote,
  playBubblePop,
  playPeekabooChime,
  startBabySong,
  type BabySong,
  type InstrumentKind,
} from './babyAudio';
import {
  BABY_CARDS,
  BABY_CATEGORIES,
  BABY_RHYMES,
  BUBBLE_COLORS,
  PEEKABOO_SPOTS,
  type BabyCardItem,
  type BabyCategoryId,
  type BabyRhyme,
} from './babyData';
import { BabyDanceStage } from './BabyDanceStage';
import './baby.css';

type BabyTab = 'dance' | 'cards' | 'play' | 'piano' | 'radio';
type LangMode = 'zh' | 'zh-en' | 'zh-en-ja';
type PlaySub = 'peekaboo' | 'bubbles';
type BubbleVoiceMode = 'color-zh' | 'count-zh' | 'color-en';

interface FloatingBubble {
  uid: number;
  xPct: number;
  size: number;
  duration: number;
  delay: number;
  colorIdx: number;
}

interface PopBurst {
  id: number;
  xPct: number;
  yPct: number;
  label: string;
}

const COUNT_ZH = ['一个', '两个', '三个', '四个', '五个', '六个', '七个', '八个', '九个', '十个'];
const CARDS_BY_ID: Record<string, BabyCardItem> = Object.fromEntries(
  BABY_CARDS.map((c) => [c.id, c]),
);

interface BabyVoicePreset {
  id: string;
  label: string;
  override: AiVoiceOverride;
}

const BABY_VOICE_KEY = 'hi-baby-voice-v2';

const BABY_VOICE_PRESETS: BabyVoicePreset[] = [
  {
    id: 'leda',
    label: '🐰 活泼小姐姐 (Leda · 清晰默认)',
    override: {
      voices: {
        zh: 'cmn-CN-Chirp3-HD-Leda',
        en: 'en-US-Chirp3-HD-Leda',
        ja: 'ja-JP-Chirp3-HD-Leda',
      },
    },
  },
  {
    id: 'kawaii',
    label: '🧸 甜美小奶音 (慢速清晰不吞字)',
    override: {
      voices: {
        zh: 'cmn-CN-Wavenet-A',
        en: 'en-US-Neural2-F',
        ja: 'ja-JP-Neural2-B',
      },
      pitch: 2.5,
    },
  },
  {
    id: 'aoede',
    label: '🌸 温柔姐姐 (Aoede · 哄睡推荐)',
    override: {
      voices: {
        zh: 'cmn-CN-Chirp3-HD-Aoede',
        en: 'en-US-Chirp3-HD-Aoede',
        ja: 'ja-JP-Chirp3-HD-Aoede',
      },
    },
  },
];

function loadSavedBabyVoiceId(): string {
  try {
    const saved = window.localStorage.getItem(BABY_VOICE_KEY);
    if (saved && BABY_VOICE_PRESETS.some((p) => p.id === saved)) return saved;
  } catch {
    // ignore
  }
  return BABY_VOICE_PRESETS[0].id;
}

/** 干净清晰、所见即所听的宝宝启蒙短句（去掉波浪号与易吞音语气词） */
function buildBabyCardSpeechZh(item: BabyCardItem): string {
  return `${item.zh}，${item.soundZh}。`;
}

function makeBubble(uid: number, slot: number): FloatingBubble {
  const lane = 12 + (slot % 4) * 23 + ((uid * 7) % 10) - 5;
  return {
    uid,
    xPct: Math.max(10, Math.min(86, lane)),
    size: 74 + ((uid * 13) % 24),
    duration: 7.5 + ((uid * 17) % 40) / 10,
    delay: (slot * 0.7) % 3.2,
    colorIdx: uid % BUBBLE_COLORS.length,
  };
}

function renderColorVisual(item: BabyCardItem) {
  const color = item.swatch || '#FF8FC4';
  if (item.shape === 'star') {
    return (
      <svg className="bb-shape-svg" viewBox="0 0 120 120" aria-hidden="true">
        <path
          d="M60 12 L74 42 L107 46 L83 69 L89 102 L60 86 L31 102 L37 69 L13 46 L46 42 Z"
          fill={color}
          stroke="#fff"
          strokeWidth="4"
          strokeLinejoin="round"
        />
        <circle cx="50" cy="58" r="3.5" fill="#4A3528" />
        <circle cx="70" cy="58" r="3.5" fill="#4A3528" />
        <path d="M54 68 Q60 74 66 68" fill="none" stroke="#4A3528" strokeWidth="3" strokeLinecap="round" />
      </svg>
    );
  }
  if (item.shape === 'heart') {
    return (
      <svg className="bb-shape-svg" viewBox="0 0 120 120" aria-hidden="true">
        <path
          d="M60 100 C25 76 14 54 14 38 C14 23 26 14 39 14 C49 14 56 20 60 28 C64 20 71 14 81 14 C94 14 106 23 106 38 C106 54 95 76 60 100 Z"
          fill={color}
          stroke="#fff"
          strokeWidth="4"
        />
        <circle cx="48" cy="48" r="3.5" fill="#fff" />
        <circle cx="72" cy="48" r="3.5" fill="#fff" />
        <path d="M53 58 Q60 65 67 58" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
      </svg>
    );
  }
  if (item.shape === 'moon') {
    return (
      <svg className="bb-shape-svg" viewBox="0 0 120 120" aria-hidden="true">
        <path
          d="M78 18 C46 18 22 42 22 70 C22 92 40 106 64 106 C80 106 94 98 102 86 C80 90 60 74 60 50 C60 36 67 25 78 18 Z"
          fill={color}
          stroke="#fff"
          strokeWidth="4"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  return (
    <svg className="bb-shape-svg" viewBox="0 0 120 120" aria-hidden="true">
      <circle cx="60" cy="60" r="46" fill={color} stroke="#fff" strokeWidth="5" />
      <circle cx="46" cy="54" r="4" fill="#fff" />
      <circle cx="74" cy="54" r="4" fill="#fff" />
      <path d="M50 68 Q60 77 70 68" fill="none" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" />
    </svg>
  );
}

function formatMMSS(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

export default function BabyIsland() {
  const [tab, setTab] = useState<BabyTab>('dance');
  const [babyVoiceId, setBabyVoiceId] = useState<string>(() => loadSavedBabyVoiceId());
  const [parentSettingsOpen, setParentSettingsOpen] = useState<boolean>(false);

  // 护眼陪伴计时（默认 10 分钟，可切换 5 / 10 / 0不限）
  const [limitMin, setLimitMin] = useState<number>(10);
  const [remainSec, setRemainSec] = useState<number>(600);
  const [restDue, setRestDue] = useState<boolean>(false);

  // Tab 1: 点读卡状态
  const [cat, setCat] = useState<BabyCategoryId>('animals');
  const [lang, setLang] = useState<LangMode>('zh');
  const [gridView, setGridView] = useState<boolean>(false);
  const [cardIdx, setCardIdx] = useState<number>(0);
  const [bounceId, setBounceId] = useState<string>('');

  // Tab 2: 躲猫猫 & 戳泡泡状态
  const [playSub, setPlaySub] = useState<PlaySub>('peekaboo');
  const [pkIdx, setPkIdx] = useState<number>(0);
  const [pkRevealed, setPkRevealed] = useState<boolean>(false);
  const [bubbleMode, setBubbleMode] = useState<BubbleVoiceMode>('color-zh');
  const [bubbles, setBubbles] = useState<FloatingBubble[]>(() =>
    Array.from({ length: 7 }, (_, i) => makeBubble(i + 1, i)),
  );
  const [bursts, setBursts] = useState<PopBurst[]>([]);
  const [popCount, setPopCount] = useState<number>(0);
  const bubbleUidRef = useRef<number>(20);
  const burstIdRef = useRef<number>(1);

  // Tab 3: 彩虹琴状态
  const [pentatonic, setPentatonic] = useState<boolean>(true);
  const [instrument, setInstrument] = useState<InstrumentKind>('marimba');
  const [activeKey, setActiveKey] = useState<number>(-1);
  const [playingSongId, setPlayingSongId] = useState<string | null>(null);
  const [notePop, setNotePop] = useState<{ id: number; keyIdx: number } | null>(null);

  // Tab 4: 护眼磨耳朵电台状态
  const [radioTimerMin, setRadioTimerMin] = useState<number>(10);
  const [radioRemainSec, setRadioRemainSec] = useState<number>(0);
  const [radioActiveId, setRadioActiveId] = useState<string | null>(null);
  const [radioLabel, setRadioLabel] = useState<string>('');
  const [dimLock, setDimLock] = useState<boolean>(false);
  const [unlockProgress, setUnlockProgress] = useState<number>(0);

  const speakGenRef = useRef<number>(0);
  const speakTimersRef = useRef<number[]>([]);
  const songStopRef = useRef<(() => void) | null>(null);
  const unlockRafRef = useRef<number | null>(null);
  const unlockStartRef = useRef<number>(0);

  const clearSpeakTimers = useCallback(() => {
    speakGenRef.current += 1;
    speakTimersRef.current.forEach((t) => window.clearTimeout(t));
    speakTimersRef.current = [];
  }, []);

  const stopSongPlayback = useCallback(() => {
    if (songStopRef.current) {
      songStopRef.current();
      songStopRef.current = null;
    }
    setPlayingSongId(null);
    setActiveKey(-1);
  }, []);

  const stopAllBabyAudio = useCallback(() => {
    clearSpeakTimers();
    stopSongPlayback();
    stopAllSpeech();
    setRadioActiveId(null);
    setRadioLabel('');
    setRadioRemainSec(0);
  }, [clearSpeakTimers, stopSongPlayback]);

  // 进入宝宝启蒙屋启用专属可爱音色，离开时自动恢复哥哥的全局音色
  useEffect(() => {
    const preset = BABY_VOICE_PRESETS.find((p) => p.id === babyVoiceId) || BABY_VOICE_PRESETS[0];
    setAiVoiceOverride(preset.override);
  }, [babyVoiceId]);

  useEffect(() => {
    return () => {
      setAiVoiceOverride(null);
      stopAllBabyAudio();
      if (unlockRafRef.current !== null) window.cancelAnimationFrame(unlockRafRef.current);
    };
  }, [stopAllBabyAudio]);

  // 护眼陪伴倒计时（仅在看屏模式生效，进入磨耳朵纯听模式自动暂停屏幕倒计时）
  useEffect(() => {
    if (limitMin === 0 || restDue || tab === 'radio') return;
    const id = window.setInterval(() => {
      setRemainSec((prev) => {
        if (prev <= 1) {
          setRestDue(true);
          stopAllBabyAudio();
          speakZh('宝宝玩得真开心！小眼睛要休息一下啦，我们去抱抱玩具吧！', 0.88);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [limitMin, restDue, tab, stopAllBabyAudio]);

  // 磨耳朵电台定时自动停止
  useEffect(() => {
    if (!radioActiveId || radioRemainSec <= 0) return;
    const id = window.setInterval(() => {
      setRadioRemainSec((prev) => {
        if (prev <= 1) {
          stopAllBabyAudio();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [radioActiveId, radioRemainSec, stopAllBabyAudio]);

  const setEyeLimit = (min: number) => {
    setLimitMin(min);
    setRemainSec(min * 60);
    setRestDue(false);
  };

  const switchTab = (next: BabyTab) => {
    if (next === tab) return;
    stopAllBabyAudio();
    setTab(next);
  };

  /* ---------- Tab 1: 点读卡逻辑 ---------- */
  const catCards = useMemo(() => BABY_CARDS.filter((c) => c.cat === cat), [cat]);
  const curCard = catCards[cardIdx] || catCards[0];

  const speakCard = useCallback(
    (item: BabyCardItem) => {
      clearSpeakTimers();
      stopSongPlayback();
      stopAllSpeech();
      setBounceId('');
      window.requestAnimationFrame(() => setBounceId(item.id));
      playBabyNote(783.99, 0.25, 'musicbox', 0.14);

      const gen = speakGenRef.current;
      const steps: Array<{ lang: AiTtsLang; text: string; rate?: number }> = [
        { lang: 'zh', text: buildBabyCardSpeechZh(item), rate: 0.88 },
      ];
      if (lang === 'zh-en' || lang === 'zh-en-ja') {
        steps.push({ lang: 'en', text: `${item.en}. ${item.soundEn}.`, rate: 0.86 });
      }
      if (lang === 'zh-en-ja') {
        steps.push({ lang: 'ja', text: `${item.ja}。`, rate: 0.86 });
      }
      // 稍等 120ms 让叮咚提示音落完，再清晰顺次播报（真正播完一句再接下一句，绝不掐断）
      const t = window.setTimeout(() => {
        if (speakGenRef.current !== gen) return;
        speakCloudChain(steps, 360);
      }, 120);
      speakTimersRef.current.push(t);
    },
    [clearSpeakTimers, stopSongPlayback, lang],
  );

  /* ---------- Tab 2: 躲猫猫 & 戳泡泡 ---------- */
  const curSpot = PEEKABOO_SPOTS[pkIdx % PEEKABOO_SPOTS.length];
  const curSpotAnimal = CARDS_BY_ID[curSpot.animalId] || BABY_CARDS[0];

  const handlePeekabooTap = () => {
    clearSpeakTimers();
    stopAllSpeech();
    if (!pkRevealed) {
      setPkRevealed(true);
      playPeekabooChime();
      speakZh(curSpot.revealZh, 0.88);
    } else {
      playBabyNote(880, 0.3, 'musicbox', 0.16);
      speakZh(`${curSpotAnimal.zh}，${curSpotAnimal.soundZh}！`, 0.88);
    }
  };

  const handleNextPeekaboo = () => {
    clearSpeakTimers();
    stopAllSpeech();
    const nextIdx = (pkIdx + 1) % PEEKABOO_SPOTS.length;
    setPkIdx(nextIdx);
    setPkRevealed(false);
    const nextSpot = PEEKABOO_SPOTS[nextIdx];
    playBabyNote(587.33, 0.25, 'marimba', 0.15);
    speakZh(nextSpot.clueZh, 0.88);
  };

  const handlePopBubble = (b: FloatingBubble, e: React.MouseEvent | React.PointerEvent) => {
    e.stopPropagation();
    playBubblePop();
    const nextCount = popCount + 1;
    setPopCount(nextCount);
    const col = BUBBLE_COLORS[b.colorIdx];
    const countLabel = COUNT_ZH[(nextCount - 1) % COUNT_ZH.length];
    const label =
      bubbleMode === 'count-zh'
        ? `${countLabel}！`
        : bubbleMode === 'color-en'
          ? `${col.nameEn}!`
          : `${col.nameZh}！`;

    const rect = (e.currentTarget.parentElement as HTMLElement | null)?.getBoundingClientRect();
    let yPct = 45;
    if (rect && 'clientY' in e) {
      yPct = Math.max(12, Math.min(82, ((e.clientY - rect.top) / rect.height) * 100));
    }

    const bid = burstIdRef.current++;
    setBursts((prev) => [...prev.slice(-5), { id: bid, xPct: b.xPct, yPct, label }]);
    window.setTimeout(() => {
      setBursts((prev) => prev.filter((x) => x.id !== bid));
    }, 950);

    // 清晰简洁语音反馈（不加多余拟声字）
    if (bubbleMode === 'color-en') {
      speakSeq([{ text: `${col.nameEn}.`, rate: 0.88 }]);
    } else if (bubbleMode === 'count-zh') {
      speakZh(`${countLabel}。`, 0.9);
    } else {
      speakZh(`${col.nameZh}。`, 0.9);
    }

    // 生成一个新泡泡接替飘上来
    const nextUid = bubbleUidRef.current++;
    setBubbles((prev) => prev.map((it) => (it.uid === b.uid ? makeBubble(nextUid, nextUid) : it)));
  };

  /* ---------- Tab 3: 彩虹琴 ---------- */
  const visibleKeys = useMemo(
    () => (pentatonic ? RAINBOW_KEYS.filter((k) => k.pentatonic) : RAINBOW_KEYS),
    [pentatonic],
  );

  const handlePressKey = (keyIdx: number) => {
    if (playingSongId) stopSongPlayback();
    const key = RAINBOW_KEYS[keyIdx];
    if (!key) return;
    playBabyNote(key.freq, 0.65, instrument, 0.26);
    setActiveKey(keyIdx);
    setNotePop({ id: Date.now() + keyIdx, keyIdx });
    window.setTimeout(() => {
      setActiveKey((cur) => (cur === keyIdx ? -1 : cur));
    }, 240);
  };

  const handleToggleSong = (song: BabySong) => {
    if (playingSongId === song.id) {
      stopSongPlayback();
      return;
    }
    stopAllBabyAudio();
    // 儿歌可能需要 Fa/Si，如果正在五声音阶模式则自动展开 8 键让亮灯完整可见
    if (pentatonic && song.notes.some(([k]) => k === 3 || k === 6)) {
      setPentatonic(false);
    }
    setPlayingSongId(song.id);
    songStopRef.current = startBabySong(song, {
      loop: false,
      volume: 0.22,
      onKey: (kIdx) => setActiveKey(kIdx),
      onEnd: () => {
        songStopRef.current = null;
        setPlayingSongId(null);
        setActiveKey(-1);
      },
    });
  };

  /* ---------- Tab 4: 护眼磨耳朵电台 ---------- */
  const startRadioTimer = () => {
    setRadioRemainSec(radioTimerMin > 0 ? radioTimerMin * 60 : 0);
  };

  const handlePlayRhyme = (rhyme: BabyRhyme) => {
    if (radioActiveId === rhyme.id) {
      stopAllBabyAudio();
      return;
    }
    stopAllBabyAudio();
    setRadioActiveId(rhyme.id);
    setRadioLabel(`${rhyme.emoji} ${rhyme.title}`);
    startRadioTimer();
    if (rhyme.lang === 'zh') {
      speakZh(rhyme.speakText, 0.84);
    } else {
      speakSeq([{ text: rhyme.speakText, rate: 0.82 }]);
    }
  };

  const handlePlayAllRhymes = (targetLang: 'zh' | 'en') => {
    const id = `all-${targetLang}`;
    if (radioActiveId === id) {
      stopAllBabyAudio();
      return;
    }
    stopAllBabyAudio();
    const list = BABY_RHYMES.filter((r) => r.lang === targetLang);
    setRadioActiveId(id);
    setRadioLabel(targetLang === 'zh' ? '🇨🇳 中文童谣连播' : '🇺🇸 英文儿歌连播');
    startRadioTimer();

    const gen = speakGenRef.current;
    let idx = 0;
    const playNext = () => {
      if (speakGenRef.current !== gen) return;
      const item = list[idx % list.length];
      setRadioLabel(`${item.emoji} ${item.title}`);
      if (item.lang === 'zh') {
        speakZh(item.speakText, 0.84);
      } else {
        speakSeq([{ text: item.speakText, rate: 0.82 }]);
      }
      const waitMs = Math.max(9000, item.speakText.length * (item.lang === 'zh' ? 280 : 95) + 2500);
      idx += 1;
      const t = window.setTimeout(playNext, waitMs);
      speakTimersRef.current.push(t);
    };
    playNext();
  };

  const handlePlayLullaby = (song: BabySong) => {
    const id = `lullaby-${song.id}`;
    if (radioActiveId === id) {
      stopAllBabyAudio();
      return;
    }
    stopAllBabyAudio();
    setRadioActiveId(id);
    setRadioLabel(`🎼 ${song.title}（八音盒循环）`);
    startRadioTimer();
    songStopRef.current = startBabySong(
      { ...song, instrument: 'musicbox' },
      { loop: true, volume: 0.16 },
    );
  };

  // 护眼暗屏锁：长按 1.6 秒解锁
  const beginUnlockHold = () => {
    unlockStartRef.current = performance.now();
    const tick = (now: number) => {
      const pct = Math.min(100, ((now - unlockStartRef.current) / 1600) * 100);
      setUnlockProgress(pct);
      if (pct >= 100) {
        setDimLock(false);
        setUnlockProgress(0);
        unlockRafRef.current = null;
        return;
      }
      unlockRafRef.current = window.requestAnimationFrame(tick);
    };
    unlockRafRef.current = window.requestAnimationFrame(tick);
  };

  const cancelUnlockHold = () => {
    if (unlockRafRef.current !== null) {
      window.cancelAnimationFrame(unlockRafRef.current);
      unlockRafRef.current = null;
    }
    setUnlockProgress(0);
  };

  const handleBabyVoiceChange = (nextId: string) => {
    setBabyVoiceId(nextId);
    try {
      window.localStorage.setItem(BABY_VOICE_KEY, nextId);
    } catch {
      // ignore
    }
    const preset = BABY_VOICE_PRESETS.find((p) => p.id === nextId) || BABY_VOICE_PRESETS[0];
    setAiVoiceOverride(preset.override);
    stopAllBabyAudio();
    speakZh('你好，小宝贝！小猫，喵喵喵。小兔子，蹦蹦跳。', 0.88);
  };

  return (
    <div className="baby-root">
      {/* 极简模式栏（默认直接进入舞会大舞台，大人设置收进角落按钮防宝宝误触） */}
      <div className="bb-top-compact">
        <div className="island-mode-bar bb-mode-bar" role="tablist" aria-label="宝宝启蒙玩法切换">
          <button
            type="button"
            className={`imb-btn${tab === 'dance' ? ' active' : ''}`}
            role="tab"
            aria-selected={tab === 'dance'}
            onClick={() => switchTab('dance')}
          >
            💃 舞会
          </button>
          <button
            type="button"
            className={`imb-btn${tab === 'cards' ? ' active' : ''}`}
            role="tab"
            aria-selected={tab === 'cards'}
            onClick={() => switchTab('cards')}
          >
            🖼️ 点读
          </button>
          <button
            type="button"
            className={`imb-btn${tab === 'play' ? ' active' : ''}`}
            role="tab"
            aria-selected={tab === 'play'}
            onClick={() => switchTab('play')}
          >
            🙈 躲猫猫
          </button>
          <button
            type="button"
            className={`imb-btn${tab === 'piano' ? ' active' : ''}`}
            role="tab"
            aria-selected={tab === 'piano'}
            onClick={() => switchTab('piano')}
          >
            🎹 琴键
          </button>
          <button
            type="button"
            className={`imb-btn${tab === 'radio' ? ' active' : ''}`}
            role="tab"
            aria-selected={tab === 'radio'}
            onClick={() => switchTab('radio')}
          >
            🌙 哄睡
          </button>
        </div>

        <div className="bb-parent-mini">
          <span className="bb-timer-mini">
            {limitMin === 0 ? '⏰ 不限时' : tab === 'radio' ? '🌙 纯听' : `⏰ ${formatMMSS(remainSec)}`}
          </span>
          <button
            type="button"
            className={`bb-gear-btn${parentSettingsOpen ? ' on' : ''}`}
            aria-expanded={parentSettingsOpen}
            onClick={() => setParentSettingsOpen((v) => !v)}
          >
            ⚙️ {parentSettingsOpen ? '收起设置' : '家长设置'}
          </button>
        </div>
      </div>

      {/* 折叠式家长设置抽屉（声音与护眼定时） */}
      {parentSettingsOpen && (
        <div className="bb-settings-drawer">
          <div className="bb-voice-bar">
            <span className="bb-voice-badge">🎀 宝宝专属萌音</span>
            <select
              className="bb-voice-select"
              aria-label="选择宝宝启蒙屋声音"
              value={babyVoiceId}
              onChange={(e) => handleBabyVoiceChange(e.target.value)}
            >
              {BABY_VOICE_PRESETS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              className="bb-voice-test"
              onClick={() => {
                stopAllBabyAudio();
                speakZh('你好，小宝贝！小猫，喵喵喵。小兔子，蹦蹦跳。', 0.88);
              }}
            >
              🔊 试听
            </button>
          </div>

          <div className="bb-guard-bar">
            <span className="bb-guard-left">
              🍼 <strong>护眼定时</strong>
              <span className="bb-guard-age">1-3岁亲子共玩</span>
            </span>
            <div className="bb-guard-right">
              <div className="bb-limit-btns" role="group" aria-label="护眼定时">
                {[5, 10, 0].map((m) => (
                  <button
                    key={m}
                    type="button"
                    className={`bb-mini-btn${limitMin === m ? ' on' : ''}`}
                    onClick={() => setEyeLimit(m)}
                  >
                    {m === 0 ? '不限' : `${m}分`}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 护眼休息提醒遮罩 */}
      {restDue && (
        <div className="panel-card bb-rest-card">
          <img src="/images/baby/bear.jpg" alt="小熊休息" className="bb-rest-img" />
          <h3>🐻 小熊打哈欠啦，保护小眼睛！</h3>
          <p>宝宝已经玩满 {limitMin} 分钟啦～歇歇眼睛去玩积木，或者切到「🌙 护眼磨耳朵」只听儿歌不看屏！</p>
          <div className="btn-row">
            <button
              type="button"
              className="btn primary"
              onClick={() => {
                setRestDue(false);
                setTab('radio');
              }}
            >
              🌙 切到磨耳朵（不看屏）
            </button>
            <button
              type="button"
              className="btn ghost"
              onClick={() => {
                setRemainSec(5 * 60);
                setLimitMin(5);
                setRestDue(false);
              }}
            >
              再玩 5 分钟
            </button>
          </div>
        </div>
      )}

      {/* ===================== TAB 0: 💃 宝宝音乐舞会（默认首屏） ===================== */}
      {!restDue && tab === 'dance' && <BabyDanceStage />}

      {/* ===================== TAB 1: 超大点读认知卡 ===================== */}
      {!restDue && tab === 'cards' && (
        <div className="panel-card bb-panel">
          <div className="bb-cat-row">
            {BABY_CATEGORIES.map((c) => (
              <button
                key={c.id}
                type="button"
                className={`bb-cat-pill${cat === c.id ? ' on' : ''}`}
                style={{ '--cat-bg': c.bg } as React.CSSProperties}
                onClick={() => {
                  clearSpeakTimers();
                  stopAllSpeech();
                  setCat(c.id);
                  setCardIdx(0);
                }}
              >
                <span>{c.emoji}</span>
                <span>{c.label}</span>
              </button>
            ))}
          </div>

          <div className="bb-sub-toolbar">
            <div className="bb-lang-pills">
              {(
                [
                  ['zh', '🇨🇳 中文+拟声'],
                  ['zh-en', '🇺🇸 中英双语'],
                  ['zh-en-ja', '🇯🇵 中英日三语'],
                ] as [LangMode, string][]
              ).map(([m, label]) => (
                <button
                  key={m}
                  type="button"
                  className={`hz-chip${lang === m ? ' on' : ''}`}
                  onClick={() => setLang(m)}
                >
                  {label}
                </button>
              ))}
            </div>
            <button
              type="button"
              className="bb-view-toggle"
              onClick={() => setGridView((v) => !v)}
            >
              {gridView ? '📖 切到大图模式' : '🧩 全部一览'}
            </button>
          </div>

          {!gridView && curCard ? (
            <div className="bb-big-stage">
              <button
                type="button"
                className={`bb-hero-card${bounceId === curCard.id ? ' pop' : ''}`}
                style={{ background: curCard.bg }}
                onClick={() => speakCard(curCard)}
              >
                <span className="bb-tap-hint">👆 点一点就会说话哦</span>
                {curCard.img ? (
                  <div className="bb-img-frame">
                    <img src={curCard.img} alt={curCard.zh} className="bb-card-img" />
                  </div>
                ) : curCard.swatch ? (
                  <div className="bb-visual-frame">{renderColorVisual(curCard)}</div>
                ) : (
                  <div className="bb-emoji-frame" aria-hidden="true">
                    {curCard.emoji}
                  </div>
                )}
                <div className="bb-card-zh">{curCard.zh}</div>
                <div className="bb-card-sound">🔊 {curCard.soundZh}</div>
                {(lang === 'zh-en' || lang === 'zh-en-ja') && (
                  <div className="bb-card-en">
                    {curCard.en} · {curCard.soundEn}
                  </div>
                )}
                {lang === 'zh-en-ja' && <div className="bb-card-ja">{curCard.ja}</div>}
              </button>

              <div className="bb-big-nav">
                <button
                  type="button"
                  className="bb-nav-btn"
                  onClick={() => {
                    const next = (cardIdx - 1 + catCards.length) % catCards.length;
                    setCardIdx(next);
                    speakCard(catCards[next]);
                  }}
                >
                  ◀ 上一个
                </button>
                <span className="bb-nav-pos">
                  {cardIdx + 1} / {catCards.length}
                </span>
                <button
                  type="button"
                  className="bb-nav-btn primary"
                  onClick={() => {
                    const next = (cardIdx + 1) % catCards.length;
                    setCardIdx(next);
                    speakCard(catCards[next]);
                  }}
                >
                  下一个 ▶
                </button>
              </div>
            </div>
          ) : (
            <div className="bb-card-grid">
              {catCards.map((item, i) => (
                <button
                  key={item.id}
                  type="button"
                  className={`bb-grid-card${bounceId === item.id ? ' pop' : ''}`}
                  style={{ background: item.bg }}
                  onClick={() => {
                    setCardIdx(i);
                    speakCard(item);
                  }}
                >
                  {item.img ? (
                    <img src={item.img} alt={item.zh} className="bb-grid-img" loading="lazy" />
                  ) : item.swatch ? (
                    <div className="bb-grid-shape">{renderColorVisual(item)}</div>
                  ) : (
                    <span className="bb-grid-emoji" aria-hidden="true">
                      {item.emoji}
                    </span>
                  )}
                  <span className="bb-grid-zh">{item.zh}</span>
                  <span className="bb-grid-sound">{item.soundZh}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ===================== TAB 2: 躲猫猫 & 戳泡泡 ===================== */}
      {!restDue && tab === 'play' && (
        <div className="panel-card bb-panel">
          <div className="bb-play-switch">
            <button
              type="button"
              className={`hz-chip${playSub === 'peekaboo' ? ' on' : ''}`}
              onClick={() => {
                clearSpeakTimers();
                stopAllSpeech();
                setPlaySub('peekaboo');
              }}
            >
              🙈 躲猫猫 Peek-a-Boo
            </button>
            <button
              type="button"
              className={`hz-chip${playSub === 'bubbles' ? ' on' : ''}`}
              onClick={() => {
                clearSpeakTimers();
                stopAllSpeech();
                setPlaySub('bubbles');
              }}
            >
              🫧 戳彩色泡泡
            </button>
          </div>

          {playSub === 'peekaboo' ? (
            <div className="bb-pk-wrap">
              <button
                type="button"
                className={`bb-pk-stage${pkRevealed ? ' revealed' : ' hiding'}`}
                style={{ background: pkRevealed ? curSpotAnimal.bg : curSpot.coverBg }}
                onClick={handlePeekabooTap}
              >
                {!pkRevealed ? (
                  <>
                    <div className="bb-pk-cover-emoji">{curSpot.coverEmoji}</div>
                    <div className="bb-pk-title">谁躲在{curSpot.coverLabel}里面呀？</div>
                    <div className="bb-pk-sub">👆 宝宝拍一拍打开看看！</div>
                  </>
                ) : (
                  <>
                    <div className="bb-pk-badge">🎉 躲猫猫！被你找到啦！</div>
                    <div className="bb-img-frame pk">
                      <img
                        src={curSpotAnimal.img}
                        alt={curSpotAnimal.zh}
                        className="bb-card-img"
                      />
                    </div>
                    <div className="bb-card-zh">{curSpotAnimal.zh}</div>
                    <div className="bb-card-sound">🔊 {curSpotAnimal.soundZh}！</div>
                  </>
                )}
              </button>

              <div className="btn-row">
                {!pkRevealed ? (
                  <button
                    type="button"
                    className="btn ghost"
                    onClick={() => speakZh(curSpot.clueZh, 0.88)}
                  >
                    🔊 听听是谁在叫
                  </button>
                ) : (
                  <button type="button" className="btn primary" onClick={handleNextPeekaboo}>
                    🎁 再藏一只小动物！
                  </button>
                )}
                <button type="button" className="btn ghost" onClick={handleNextPeekaboo}>
                  🔄 换一个藏身处
                </button>
              </div>
            </div>
          ) : (
            <div className="bb-bub-wrap">
              <div className="bb-bub-bar">
                <div className="bb-lang-pills">
                  {(
                    [
                      ['color-zh', '🎨 报中文颜色'],
                      ['count-zh', '🔢 边戳边数数'],
                      ['color-en', '🇺🇸 报英文颜色'],
                    ] as [BubbleVoiceMode, string][]
                  ).map(([m, label]) => (
                    <button
                      key={m}
                      type="button"
                      className={`hz-chip${bubbleMode === m ? ' on' : ''}`}
                      onClick={() => setBubbleMode(m)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <span className="bb-bub-count">🫧 已戳破 {popCount} 个</span>
              </div>

              <div className="bb-bub-sky" aria-label="泡泡池">
                {bubbles.map((b) => {
                  const col = BUBBLE_COLORS[b.colorIdx];
                  return (
                    <button
                      key={b.uid}
                      type="button"
                      className="bb-bubble"
                      style={{
                        left: `${b.xPct}%`,
                        width: `${b.size}px`,
                        height: `${b.size}px`,
                        background: col.bg,
                        animationDuration: `${b.duration}s`,
                        animationDelay: `-${b.delay}s`,
                      }}
                      aria-label={`${col.nameZh}泡泡`}
                      onPointerDown={(e) => handlePopBubble(b, e)}
                    >
                      <span className="bb-bubble-shine" />
                    </button>
                  );
                })}
                {bursts.map((pt) => (
                  <span
                    key={pt.id}
                    className="bb-burst"
                    style={{ left: `${pt.xPct}%`, top: `${pt.yPct}%` }}
                  >
                    ✨ {pt.label}
                  </span>
                ))}
                <div className="bb-bub-hint">👆 小手轻轻戳泡泡，会“啵”一声说话哦～</div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ===================== TAB 3: 彩虹八音盒小琴键 ===================== */}
      {!restDue && tab === 'piano' && (
        <div className="panel-card bb-panel">
          <div className="bb-piano-bar">
            <button
              type="button"
              className={`hz-chip${pentatonic ? ' on' : ''}`}
              onClick={() => setPentatonic((v) => !v)}
            >
              {pentatonic ? '✨ 五声音阶（怎么拍都好听）' : '🎼 完整 8 音阶'}
            </button>
            <button
              type="button"
              className={`hz-chip${instrument === 'musicbox' ? ' on' : ''}`}
              onClick={() => setInstrument((v) => (v === 'marimba' ? 'musicbox' : 'marimba'))}
            >
              {instrument === 'marimba' ? '🪵 木琴音色' : '✨ 八音盒音色'}
            </button>
          </div>

          <div className={`bb-keys-grid${visibleKeys.length === 6 ? ' six' : ''}`}>
            {visibleKeys.map((k) => {
              const isHit = activeKey === k.idx;
              return (
                <button
                  key={k.note}
                  type="button"
                  className={`bb-key${isHit ? ' hit' : ''}`}
                  style={
                    {
                      '--key-bg': k.color,
                      '--key-sh': k.shadow,
                    } as React.CSSProperties
                  }
                  onPointerDown={(e) => {
                    e.preventDefault();
                    handlePressKey(k.idx);
                  }}
                >
                  {notePop && notePop.keyIdx === k.idx && (
                    <span key={notePop.id} className="bb-note-float">
                      🎵
                    </span>
                  )}
                  <span className="bb-key-dot" />
                  <span className="bb-key-sol">{k.solfege}</span>
                </button>
              );
            })}
          </div>

          <div className="bb-songs-box">
            <div className="bb-songs-title">🎶 点一首经典儿歌，自动弹给宝宝听（彩虹键会跟着亮哦）：</div>
            <div className="bb-songs-list">
              {BABY_SONGS.map((song) => {
                const isOn = playingSongId === song.id;
                return (
                  <button
                    key={song.id}
                    type="button"
                    className={`bb-song-btn${isOn ? ' playing' : ''}`}
                    onClick={() => handleToggleSong(song)}
                  >
                    <span>{isOn ? '⏹️' : song.emoji}</span>
                    <span>{isOn ? `停止：${song.title}` : song.title}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ===================== TAB 4: 护眼磨耳朵电台 ===================== */}
      {!restDue && tab === 'radio' && (
        <div className="panel-card bb-panel bb-radio-panel">
          <div className="bb-radio-head">
            <div>
              <h3>🌙 护眼磨耳朵电台</h3>
              <p>少看屏幕多听好声音！支持定时自动停，点「护眼暗屏锁」还能放枕边防误触。</p>
            </div>
            <button
              type="button"
              className="btn primary sm"
              onClick={() => setDimLock(true)}
            >
              🌙 护眼暗屏锁
            </button>
          </div>

          <div className="bb-radio-status">
            <div className="bb-radio-now">
              {radioActiveId ? (
                <>
                  <span className="bb-pulse-dot" />
                  <span>正在播放：{radioLabel}</span>
                  {radioRemainSec > 0 && <span className="bb-radio-cd">· {formatMMSS(radioRemainSec)} 后停</span>}
                </>
              ) : (
                <span>🎧 选一首童谣或八音盒摇篮曲开始播放</span>
              )}
            </div>
            {radioActiveId && (
              <button type="button" className="btn ghost sm" onClick={stopAllBabyAudio}>
                ⏹️ 停止
              </button>
            )}
          </div>

          <div className="bb-radio-timer-row">
            <span className="bb-sec-label">⏱️ 定时停止：</span>
            {[5, 10, 15, 0].map((m) => (
              <button
                key={m}
                type="button"
                className={`hz-chip${radioTimerMin === m ? ' on' : ''}`}
                onClick={() => {
                  setRadioTimerMin(m);
                  if (radioActiveId) setRadioRemainSec(m * 60);
                }}
              >
                {m === 0 ? '不定时' : `${m} 分钟`}
              </button>
            ))}
          </div>

          <div className="bb-radio-sec">
            <div className="bb-radio-sec-head">
              <b>🇨🇳 中文宝宝童谣 & 手指谣</b>
              <button
                type="button"
                className={`bb-mini-play${radioActiveId === 'all-zh' ? ' on' : ''}`}
                onClick={() => handlePlayAllRhymes('zh')}
              >
                {radioActiveId === 'all-zh' ? '⏹️ 停止连播' : '▶️ 全部连播'}
              </button>
            </div>
            <div className="bb-rhyme-grid">
              {BABY_RHYMES.filter((r) => r.lang === 'zh').map((r) => (
                <button
                  key={r.id}
                  type="button"
                  className={`bb-rhyme-card${radioActiveId === r.id ? ' on' : ''}`}
                  onClick={() => handlePlayRhyme(r)}
                >
                  <div className="bb-rhyme-top">
                    <span>
                      {r.emoji} <strong>{r.title}</strong>
                    </span>
                    <span className="bb-rhyme-play">{radioActiveId === r.id ? '⏹️' : '🔊'}</span>
                  </div>
                  <div className="bb-rhyme-sub">{r.subtitle}</div>
                  <div className="bb-rhyme-lines">{r.lines.join(' ')}</div>
                </button>
              ))}
            </div>
          </div>

          <div className="bb-radio-sec">
            <div className="bb-radio-sec-head">
              <b>🇺🇸 英文磨耳朵经典童谣</b>
              <button
                type="button"
                className={`bb-mini-play${radioActiveId === 'all-en' ? ' on' : ''}`}
                onClick={() => handlePlayAllRhymes('en')}
              >
                {radioActiveId === 'all-en' ? '⏹️ 停止连播' : '▶️ 全部连播'}
              </button>
            </div>
            <div className="bb-rhyme-grid">
              {BABY_RHYMES.filter((r) => r.lang === 'en').map((r) => (
                <button
                  key={r.id}
                  type="button"
                  className={`bb-rhyme-card en${radioActiveId === r.id ? ' on' : ''}`}
                  onClick={() => handlePlayRhyme(r)}
                >
                  <div className="bb-rhyme-top">
                    <span>
                      {r.emoji} <strong>{r.title}</strong>
                    </span>
                    <span className="bb-rhyme-play">{radioActiveId === r.id ? '⏹️' : '🔊'}</span>
                  </div>
                  <div className="bb-rhyme-sub">{r.subtitle}</div>
                  <div className="bb-rhyme-lines">{r.lines[0]}</div>
                </button>
              ))}
            </div>
          </div>

          <div className="bb-radio-sec">
            <div className="bb-radio-sec-head">
              <b>🎼 哄睡八音盒（离线柔和循环）</b>
            </div>
            <div className="bb-songs-list">
              {BABY_SONGS.map((song) => {
                const isOn = radioActiveId === `lullaby-${song.id}`;
                return (
                  <button
                    key={song.id}
                    type="button"
                    className={`bb-song-btn${isOn ? ' playing' : ''}`}
                    onClick={() => handlePlayLullaby(song)}
                  >
                    <span>{isOn ? '⏹️' : song.emoji}</span>
                    <span>{isOn ? `正在循环：${song.title}` : `${song.title}（八音盒）`}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* 🌙 全屏护眼暗屏防误触锁 */}
      {dimLock && (
        <div className="bb-dim-overlay" role="dialog" aria-label="护眼暗屏模式">
          <div className="bb-dim-moon">🌙</div>
          <div className="bb-dim-title">护眼纯听模式</div>
          <div className="bb-dim-now">
            {radioActiveId ? radioLabel : '当前未在播放，解锁后可点选儿歌或摇篮曲'}
          </div>
          {radioRemainSec > 0 && (
            <div className="bb-dim-cd">⏱️ {formatMMSS(radioRemainSec)} 后自动停止</div>
          )}
          <button
            type="button"
            className="bb-dim-unlock"
            onPointerDown={beginUnlockHold}
            onPointerUp={cancelUnlockHold}
            onPointerLeave={cancelUnlockHold}
            onPointerCancel={cancelUnlockHold}
          >
            <span className="bb-dim-fill" style={{ width: `${unlockProgress}%` }} />
            <span className="bb-dim-unlock-txt">🔓 长按 2 秒解锁亮屏</span>
          </button>
        </div>
      )}
    </div>
  );
}
