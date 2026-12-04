import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { setAiVoiceOverride, speakCloudChain, type AiTtsLang, type AiVoiceOverride } from '../../core/aiTts';
import { confetti } from '../../core/sfx';
import { speakSeq, speakZh, stopAllSpeech } from '../../core/speech';
import {
  BABY_SONGS,
  RAINBOW_KEYS,
  playBabyCheer,
  playBabyNote,
  playBubblePop,
  playPeekabooChime,
  playPeekabooWiggle,
  startBabySong,
  type BabySong,
  type InstrumentKind,
} from './babyAudio';
import {
  BABY_CARDS,
  BABY_CATEGORIES,
  BUBBLE_COLORS,
  PEEKABOO_SPOTS,
  type BabyCardItem,
  type BabyCategoryId,
} from './babyData';
import { BabyDanceStage } from './BabyDanceStage';
import { BabyLullabyRadio } from './BabyLullabyRadio';
import './baby.css';

type BabyTab = 'dance' | 'cards' | 'play' | 'piano' | 'radio';
type LangMode = 'zh' | 'zh-en' | 'zh-en-ja';
type CardViewMode = 'big' | 'find' | 'grid';
type PlaySub = 'peekaboo' | 'bubbles';
type BubbleVoiceMode = 'color-zh' | 'count-zh' | 'color-en';
type PianoMode = 'free' | 'follow';

interface FloatingBubble {
  uid: number;
  xPct: number;
  size: number;
  duration: number;
  delay: number;
  colorIdx: number;
  prizeEmoji: string;
  prizeImg?: string;
}

interface PopBurst {
  id: number;
  xPct: number;
  yPct: number;
  label: string;
  emoji: string;
}

interface FindRound {
  target: BabyCardItem;
  options: BabyCardItem[];
}

const COUNT_ZH = ['一个', '两个', '三个', '四个', '五个', '六个', '七个', '八个', '九个', '十个'];
const BUBBLE_PRIZES: Array<{ emoji: string; img?: string }> = [
  { emoji: '🐱', img: '/images/baby/cat.jpg' },
  { emoji: '🐰', img: '/images/baby/rabbit.jpg' },
  { emoji: '🍓', img: '/images/baby/strawberry.jpg' },
  { emoji: '🐥', img: '/images/baby/duck.jpg' },
  { emoji: '⭐' },
  { emoji: '🐻', img: '/images/baby/bear.jpg' },
  { emoji: '🍉', img: '/images/baby/watermelon.jpg' },
  { emoji: '🦋' },
  { emoji: '🎈', img: '/images/baby/balloon.jpg' },
  { emoji: '🌈' },
];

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

function buildBabyCardSpeechZh(item: BabyCardItem): string {
  return `${item.zh}，${item.soundZh}。`;
}

function makeBubble(uid: number, slot: number): FloatingBubble {
  const lane = 10 + (slot % 4) * 23 + ((uid * 7) % 10) - 5;
  const prize = BUBBLE_PRIZES[uid % BUBBLE_PRIZES.length];
  return {
    uid,
    xPct: Math.max(8, Math.min(84, lane)),
    size: 80 + ((uid * 13) % 24),
    duration: 7.4 + ((uid * 17) % 38) / 10,
    delay: (slot * 0.7) % 3.2,
    colorIdx: uid % BUBBLE_COLORS.length,
    prizeEmoji: prize.emoji,
    prizeImg: prize.img,
  };
}

function pickFindRound(pool: BabyCardItem[], count: 2 | 3, prevTargetId?: string): FindRound | null {
  if (pool.length < 2) return null;
  const illustrated = pool.filter((c) => Boolean(c.img));
  const preferred = illustrated.length >= count ? illustrated : pool;
  const shuffled = [...preferred].sort(() => Math.random() - 0.5);
  let target = shuffled.find((c) => c.id !== prevTargetId) || shuffled[0];
  const others = shuffled.filter((c) => c.id !== target.id).slice(0, count - 1);
  if (others.length < count - 1) {
    const extra = pool.filter((c) => c.id !== target.id && !others.some((o) => o.id === c.id));
    others.push(...extra.slice(0, count - 1 - others.length));
  }
  const options = [target, ...others].sort(() => Math.random() - 0.5);
  return { target, options };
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

  // Tab 1: 点读卡 + 找一找小游戏
  const [cat, setCat] = useState<BabyCategoryId>('animals');
  const [lang, setLang] = useState<LangMode>('zh');
  const [cardView, setCardView] = useState<CardViewMode>('big');
  const [cardIdx, setCardIdx] = useState<number>(0);
  const [bounceId, setBounceId] = useState<string>('');
  const [cardSpark, setCardSpark] = useState<number>(0);
  const [findOptCount, setFindOptCount] = useState<2 | 3>(2);
  const [findRound, setFindRound] = useState<FindRound | null>(null);
  const [findCelebratedId, setFindCelebratedId] = useState<string>('');
  const [findNudgeId, setFindNudgeId] = useState<string>('');
  const [findScore, setFindScore] = useState<number>(0);
  const swipeStartXRef = useRef<number | null>(null);

  // Tab 2: 躲猫猫惊喜剧场 & 奇幻泡泡池
  const [playSub, setPlaySub] = useState<PlaySub>('peekaboo');
  const [pkIdx, setPkIdx] = useState<number>(0);
  const [pkRevealed, setPkRevealed] = useState<boolean>(false);
  const [pkWiggling, setPkWiggling] = useState<boolean>(false);
  const [bubbleMode, setBubbleMode] = useState<BubbleVoiceMode>('color-zh');
  const [bubbles, setBubbles] = useState<FloatingBubble[]>(() =>
    Array.from({ length: 7 }, (_, i) => makeBubble(i + 1, i)),
  );
  const [bursts, setBursts] = useState<PopBurst[]>([]);
  const [popCount, setPopCount] = useState<number>(0);
  const [bubbleCheerText, setBubbleCheerText] = useState<string>('');
  const bubbleUidRef = useRef<number>(20);
  const burstIdRef = useRef<number>(1);

  // Tab 3: 童话彩虹琴 & 跟灯弹儿歌
  const [pianoMode, setPianoMode] = useState<PianoMode>('free');
  const [pentatonic, setPentatonic] = useState<boolean>(true);
  const [instrument, setInstrument] = useState<InstrumentKind>('marimba');
  const [activeKey, setActiveKey] = useState<number>(-1);
  const [playingSongId, setPlayingSongId] = useState<string | null>(null);
  const [notePop, setNotePop] = useState<{ id: number; keyIdx: number } | null>(null);
  const [guideSongId, setGuideSongId] = useState<string>(BABY_SONGS[0].id);
  const [guideStep, setGuideStep] = useState<number>(0);
  const [guideFinished, setGuideFinished] = useState<boolean>(false);

  const speakGenRef = useRef<number>(0);
  const speakTimersRef = useRef<number[]>([]);
  const songStopRef = useRef<(() => void) | null>(null);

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
  }, [clearSpeakTimers, stopSongPlayback]);

  // 进入宝宝启蒙屋启用专属可爱音色，离开时自动恢复全局音色
  useEffect(() => {
    const preset = BABY_VOICE_PRESETS.find((p) => p.id === babyVoiceId) || BABY_VOICE_PRESETS[0];
    setAiVoiceOverride(preset.override);
  }, [babyVoiceId]);

  useEffect(() => {
    return () => {
      setAiVoiceOverride(null);
      stopAllBabyAudio();
    };
  }, [stopAllBabyAudio]);

  // 护眼陪伴倒计时（仅在看屏模式生效，进入哄睡纯听模式自动暂停屏幕倒计时）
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

  /* ---------- Tab 1: 点读卡 + 找一找逻辑 ---------- */
  const catCards = useMemo(() => BABY_CARDS.filter((c) => c.cat === cat), [cat]);
  const curCard = catCards[cardIdx] || catCards[0];

  const speakCard = useCallback(
    (item: BabyCardItem) => {
      clearSpeakTimers();
      stopSongPlayback();
      stopAllSpeech();
      setBounceId('');
      window.requestAnimationFrame(() => setBounceId(item.id));
      setCardSpark((s) => s + 1);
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
      const t = window.setTimeout(() => {
        if (speakGenRef.current !== gen) return;
        speakCloudChain(steps, 360);
      }, 120);
      speakTimersRef.current.push(t);
    },
    [clearSpeakTimers, stopSongPlayback, lang],
  );

  const startFindRound = useCallback(
    (pool: BabyCardItem[], count: 2 | 3, prevId?: string, autoSpeak = true) => {
      clearSpeakTimers();
      stopAllSpeech();
      const next = pickFindRound(pool, count, prevId);
      setFindRound(next);
      setFindCelebratedId('');
      setFindNudgeId('');
      if (next && autoSpeak) {
        playBabyNote(659.25, 0.22, 'musicbox', 0.14);
        speakZh(`宝宝找一找，${next.target.zh}在哪里呀？`, 0.88);
      }
    },
    [clearSpeakTimers],
  );

  const handlePickFindOption = (picked: BabyCardItem) => {
    if (!findRound || findCelebratedId) return;
    clearSpeakTimers();
    stopAllSpeech();
    if (picked.id === findRound.target.id) {
      setFindCelebratedId(picked.id);
      setFindScore((s) => s + 1);
      confetti(36);
      playBabyCheer();
      speakZh(`太棒啦！这就是${picked.zh}，${picked.soundZh}！`, 0.88);
      const gen = speakGenRef.current;
      const t = window.setTimeout(() => {
        if (speakGenRef.current !== gen) return;
        startFindRound(catCards, findOptCount, picked.id, true);
      }, 2100);
      speakTimersRef.current.push(t);
    } else {
      setFindNudgeId('');
      window.requestAnimationFrame(() => setFindNudgeId(picked.id));
      playBabyNote(523.25, 0.22, 'marimba', 0.16);
      speakZh(`这是${picked.zh}哦，再找找${findRound.target.zh}在哪里呀？`, 0.88);
    }
  };

  const handleHeroTouchStart = (e: React.TouchEvent) => {
    swipeStartXRef.current = e.touches[0]?.clientX ?? null;
  };

  const handleHeroTouchEnd = (e: React.TouchEvent) => {
    if (swipeStartXRef.current === null || !catCards.length) return;
    const endX = e.changedTouches[0]?.clientX ?? swipeStartXRef.current;
    const dx = endX - swipeStartXRef.current;
    swipeStartXRef.current = null;
    if (Math.abs(dx) < 48) return;
    const delta = dx < 0 ? 1 : -1;
    const next = (cardIdx + delta + catCards.length) % catCards.length;
    setCardIdx(next);
    speakCard(catCards[next]);
  };

  /* ---------- Tab 2: 躲猫猫惊喜剧场 & 奇幻泡泡池 ---------- */
  const curSpot = PEEKABOO_SPOTS[pkIdx % PEEKABOO_SPOTS.length];
  const curSpotAnimal = CARDS_BY_ID[curSpot.animalId] || BABY_CARDS[0];

  const handlePeekabooWiggleClue = () => {
    clearSpeakTimers();
    stopAllSpeech();
    setPkWiggling(false);
    window.requestAnimationFrame(() => setPkWiggling(true));
    window.setTimeout(() => setPkWiggling(false), 620);
    playPeekabooWiggle();
    speakZh(curSpot.clueZh, 0.88);
  };

  const handlePeekabooTap = () => {
    clearSpeakTimers();
    stopAllSpeech();
    if (!pkRevealed) {
      setPkRevealed(true);
      confetti(28);
      playPeekabooChime();
      speakZh(curSpot.revealZh, 0.88);
    } else {
      confetti(16);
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
    setPkWiggling(false);
    window.requestAnimationFrame(() => setPkWiggling(true));
    window.setTimeout(() => setPkWiggling(false), 620);
    const nextSpot = PEEKABOO_SPOTS[nextIdx];
    playPeekabooWiggle();
    speakZh(nextSpot.clueZh, 0.88);
  };

  const handlePopBubble = (b: FloatingBubble, e: React.MouseEvent | React.PointerEvent) => {
    e.stopPropagation();
    const nextCount = popCount + 1;
    setPopCount(nextCount);
    playBubblePop(nextCount - 1);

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
    setBursts((prev) => [...prev.slice(-6), { id: bid, xPct: b.xPct, yPct, label, emoji: b.prizeEmoji }]);
    window.setTimeout(() => {
      setBursts((prev) => prev.filter((x) => x.id !== bid));
    }, 950);

    // 每戳满 5 个触发彩纸烟花大惊喜！
    if (nextCount % 5 === 0) {
      confetti(40);
      playBabyCheer();
      setBubbleCheerText(`🎉 哇！戳破 ${nextCount} 个泡泡啦！`);
      window.setTimeout(() => setBubbleCheerText(''), 2000);
      speakZh(`哇！宝宝戳破了${nextCount}个泡泡，太棒啦！`, 0.9);
    } else if (bubbleMode === 'color-en') {
      speakSeq([{ text: `${col.nameEn}.`, rate: 0.88 }]);
    } else if (bubbleMode === 'count-zh') {
      speakZh(`${countLabel}。`, 0.9);
    } else {
      speakZh(`${col.nameZh}。`, 0.9);
    }

    const nextUid = bubbleUidRef.current++;
    setBubbles((prev) => prev.map((it) => (it.uid === b.uid ? makeBubble(nextUid, nextUid) : it)));
  };

  /* ---------- Tab 3: 童话彩虹琴 & 跟灯弹儿歌 ---------- */
  const guideSong = useMemo(
    () => BABY_SONGS.find((s) => s.id === guideSongId) || BABY_SONGS[0],
    [guideSongId],
  );
  const guidePlayableNotes = useMemo(
    () => guideSong.notes.filter(([k]) => k >= 0),
    [guideSong],
  );
  const guideTargetKey =
    pianoMode === 'follow' && !guideFinished && guidePlayableNotes[guideStep]
      ? guidePlayableNotes[guideStep][0]
      : -1;

  const visibleKeys = useMemo(() => {
    if (pianoMode === 'follow') return RAINBOW_KEYS;
    return pentatonic ? RAINBOW_KEYS.filter((k) => k.pentatonic) : RAINBOW_KEYS;
  }, [pentatonic, pianoMode]);

  const handleSelectGuideSong = (song: BabySong) => {
    stopSongPlayback();
    setGuideSongId(song.id);
    setGuideStep(0);
    setGuideFinished(false);
    setPianoMode('follow');
    if (song.notes.some(([k]) => k === 3 || k === 6)) {
      setPentatonic(false);
    }
    const firstKey = song.notes.find(([k]) => k >= 0)?.[0];
    if (firstKey !== undefined) {
      playBabyNote(RAINBOW_KEYS[firstKey].freq, 0.35, instrument, 0.16);
    }
  };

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

    if (pianoMode === 'follow' && !guideFinished && keyIdx === guideTargetKey) {
      const nextStep = guideStep + 1;
      if (nextStep >= guidePlayableNotes.length) {
        setGuideStep(nextStep);
        setGuideFinished(true);
        confetti(46);
        window.setTimeout(() => {
          playBabyCheer();
          speakZh(`哇！宝宝弹完${guideSong.title}啦，小小钢琴家真棒！`, 0.88);
        }, 260);
      } else {
        setGuideStep(nextStep);
      }
    }
  };

  const handleToggleSong = (song: BabySong) => {
    if (playingSongId === song.id) {
      stopSongPlayback();
      return;
    }
    stopAllBabyAudio();
    if (pentatonic && song.notes.some(([k]) => k === 3 || k === 6)) {
      setPentatonic(false);
    }
    setPlayingSongId(song.id);
    songStopRef.current = startBabySong(
      { ...song, instrument },
      {
        loop: false,
        volume: 0.24,
        onKey: (kIdx) => setActiveKey(kIdx),
        onEnd: () => {
          songStopRef.current = null;
          setPlayingSongId(null);
          setActiveKey(-1);
        },
      },
    );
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
          <p>宝宝已经玩满 {limitMin} 分钟啦～歇歇眼睛去玩积木，或者切到「🌙 哄睡摇篮曲」只听不看屏！</p>
          <div className="btn-row">
            <button
              type="button"
              className="btn primary"
              onClick={() => {
                setRestDue(false);
                setTab('radio');
              }}
            >
              🌙 切到哄睡电台（不看屏）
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

      {/* ===================== TAB 0: 💃 真人高清唱跳舞会（默认首屏） ===================== */}
      {!restDue && tab === 'dance' && <BabyDanceStage />}

      {/* ===================== TAB 1: 🖼️ 绘本点读卡 + 🎯 找一找小游戏 ===================== */}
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
                  if (cardView === 'find') {
                    const nextPool = BABY_CARDS.filter((item) => item.cat === c.id);
                    startFindRound(nextPool, findOptCount, undefined, true);
                  }
                }}
              >
                <span>{c.emoji}</span>
                <span>{c.label}</span>
              </button>
            ))}
          </div>

          <div className="bb-sub-toolbar">
            <div className="bb-card-modes" role="group" aria-label="点读玩法">
              <button
                type="button"
                className={`bb-view-toggle${cardView === 'big' ? ' on' : ''}`}
                onClick={() => setCardView('big')}
              >
                📖 大图点读
              </button>
              <button
                type="button"
                className={`bb-view-toggle${cardView === 'find' ? ' on' : ''}`}
                onClick={() => {
                  setCardView('find');
                  startFindRound(catCards, findOptCount, undefined, true);
                }}
              >
                🎯 找一找
              </button>
              <button
                type="button"
                className={`bb-view-toggle${cardView === 'grid' ? ' on' : ''}`}
                onClick={() => setCardView('grid')}
              >
                🧩 全部一览
              </button>
            </div>

            {cardView !== 'find' ? (
              <div className="bb-lang-pills">
                {(
                  [
                    ['zh', '🇨🇳 中文'],
                    ['zh-en', '🇺🇸 中英'],
                    ['zh-en-ja', '🇯🇵 三语'],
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
            ) : (
              <div className="bb-lang-pills">
                <button
                  type="button"
                  className={`hz-chip${findOptCount === 2 ? ' on' : ''}`}
                  onClick={() => {
                    setFindOptCount(2);
                    startFindRound(catCards, 2, undefined, true);
                  }}
                >
                  2 张 · 超简单
                </button>
                <button
                  type="button"
                  className={`hz-chip${findOptCount === 3 ? ' on' : ''}`}
                  onClick={() => {
                    setFindOptCount(3);
                    startFindRound(catCards, 3, undefined, true);
                  }}
                >
                  3 张 · 进阶
                </button>
              </div>
            )}
          </div>

          {cardView === 'big' && curCard && (
            <div className="bb-big-stage">
              <button
                type="button"
                className={`bb-hero-card${bounceId === curCard.id ? ' pop' : ''}`}
                style={{ background: curCard.bg }}
                onClick={() => speakCard(curCard)}
                onTouchStart={handleHeroTouchStart}
                onTouchEnd={handleHeroTouchEnd}
              >
                <span className="bb-tap-hint">👆 点一下说话 · 左右滑切卡</span>
                {cardSpark > 0 && (
                  <span key={cardSpark} className="bb-card-sparks" aria-hidden="true">
                    <span>✨</span>
                    <span>💖</span>
                    <span>⭐</span>
                  </span>
                )}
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
          )}

          {cardView === 'find' && findRound && (
            <div className="bb-find-wrap">
              <div className="bb-find-prompt">
                <div className="bb-find-q">
                  🎯 宝宝找一找：<strong>「{findRound.target.zh}」</strong>在哪里呀？
                </div>
                <div className="bb-find-actions">
                  <button
                    type="button"
                    className="bb-find-say"
                    onClick={() => speakZh(`宝宝找一找，${findRound.target.zh}在哪里呀？`, 0.88)}
                  >
                    🔊 再问一遍
                  </button>
                  <button
                    type="button"
                    className="bb-find-say ghost"
                    onClick={() => startFindRound(catCards, findOptCount, findRound.target.id, true)}
                  >
                    🔄 换一题
                  </button>
                  <span className="bb-find-score">⭐ 已找到 {findScore} 次</span>
                </div>
              </div>

              <div className={`bb-find-grid cols-${findRound.options.length}`}>
                {findRound.options.map((opt) => {
                  const isWin = findCelebratedId === opt.id;
                  const isNudge = findNudgeId === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      className={`bb-find-card${isWin ? ' win' : ''}${isNudge ? ' nudge' : ''}`}
                      style={{ background: opt.bg }}
                      onClick={() => handlePickFindOption(opt)}
                    >
                      {isWin && <span className="bb-find-win-badge">🎉 找到啦！</span>}
                      {opt.img ? (
                        <img src={opt.img} alt={opt.zh} className="bb-find-img" />
                      ) : opt.swatch ? (
                        <div className="bb-find-shape">{renderColorVisual(opt)}</div>
                      ) : (
                        <span className="bb-find-emoji" aria-hidden="true">
                          {opt.emoji}
                        </span>
                      )}
                      <span className="bb-find-label">
                        {isWin ? `${opt.zh} · ${opt.soundZh}` : opt.zh}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {cardView === 'grid' && (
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

      {/* ===================== TAB 2: 🙈 躲猫猫惊喜剧场 & 🫧 奇幻泡泡池 ===================== */}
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
              🙈 躲猫猫剧场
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
              🫧 奇幻泡泡池
            </button>
          </div>

          {playSub === 'peekaboo' ? (
            <div className="bb-pk-wrap">
              <button
                type="button"
                className={`bb-pk-stage${pkRevealed ? ' revealed' : ' hiding'}${pkWiggling ? ' wiggle' : ''}`}
                style={{ background: pkRevealed ? curSpotAnimal.bg : curSpot.coverBg }}
                onClick={handlePeekabooTap}
              >
                {/* 左右拉开的小幕布装饰 */}
                <span className={`bb-pk-door left${pkRevealed ? ' open' : ''}`} aria-hidden="true" />
                <span className={`bb-pk-door right${pkRevealed ? ' open' : ''}`} aria-hidden="true" />

                {!pkRevealed ? (
                  <div className="bb-pk-front">
                    <div className="bb-pk-peek-chip">🐾 好像动了一下，听听是谁在叫？</div>
                    <div className="bb-pk-cover-wrap">
                      <span className="bb-pk-cover-emoji">{curSpot.coverEmoji}</span>
                      <span className="bb-pk-ear-hint" aria-hidden="true">
                        {curSpotAnimal.emoji}
                      </span>
                    </div>
                    <div className="bb-pk-title">谁躲在{curSpot.coverLabel}里面呀？</div>
                    <div className="bb-pk-sub">👆 宝宝拍一拍打开看看！</div>
                  </div>
                ) : (
                  <div className="bb-pk-reveal-box">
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
                  </div>
                )}
              </button>

              <div className="btn-row">
                {!pkRevealed ? (
                  <button
                    type="button"
                    className="btn ghost"
                    onClick={handlePeekabooWiggleClue}
                  >
                    🔊 敲一敲听叫声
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
                <span className="bb-bub-count">🫧 已戳破 {popCount} 个（每 5 个放烟花）</span>
              </div>

              <div className="bb-bub-sky" aria-label="奇幻泡泡池">
                {bubbleCheerText && <div className="bb-bub-cheer">{bubbleCheerText}</div>}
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
                      {b.prizeImg ? (
                        <img
                          src={b.prizeImg}
                          alt=""
                          className="bb-bubble-prize-img"
                          aria-hidden="true"
                        />
                      ) : (
                        <span className="bb-bubble-prize-emo" aria-hidden="true">
                          {b.prizeEmoji}
                        </span>
                      )}
                    </button>
                  );
                })}
                {bursts.map((pt) => (
                  <span
                    key={pt.id}
                    className="bb-burst"
                    style={{ left: `${pt.xPct}%`, top: `${pt.yPct}%` }}
                  >
                    ✨ {pt.emoji} {pt.label}
                  </span>
                ))}
                <div className="bb-bub-hint">👆 小手戳破彩色泡泡，每满 5 个有烟花惊喜哦～</div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ===================== TAB 3: 🎹 童话彩虹琴 & ✨ 跟灯弹儿歌 ===================== */}
      {!restDue && tab === 'piano' && (
        <div className="panel-card bb-panel">
          <div className="bb-piano-bar">
            <div className="bb-piano-group" role="group" aria-label="弹奏模式">
              <button
                type="button"
                className={`hz-chip${pianoMode === 'free' ? ' on' : ''}`}
                onClick={() => setPianoMode('free')}
              >
                🎹 自由拍拍弹
              </button>
              <button
                type="button"
                className={`hz-chip${pianoMode === 'follow' ? ' on' : ''}`}
                onClick={() => handleSelectGuideSong(guideSong)}
              >
                ✨ 跟灯弹儿歌
              </button>
            </div>

            <div className="bb-piano-group" role="group" aria-label="乐器音色">
              {(
                [
                  ['marimba', '🪵 实木木琴'],
                  ['musicbox', '✨ 水晶八音盒'],
                  ['animal', '🐾 动物合唱'],
                ] as [InstrumentKind, string][]
              ).map(([inst, label]) => (
                <button
                  key={inst}
                  type="button"
                  className={`hz-chip${instrument === inst ? ' on' : ''}`}
                  onClick={() => setInstrument(inst)}
                >
                  {label}
                </button>
              ))}
              {pianoMode === 'free' && (
                <button
                  type="button"
                  className={`hz-chip${pentatonic ? ' on' : ''}`}
                  onClick={() => setPentatonic((v) => !v)}
                >
                  {pentatonic ? '🌟 五声音阶' : '🎼 8音阶'}
                </button>
              )}
            </div>
          </div>

          {pianoMode === 'follow' && (
            <div className="bb-guide-banner">
              <div className="bb-guide-top">
                <b>
                  {guideSong.emoji} 正在跟灯弹：《{guideSong.title}》
                </b>
                <span>
                  {guideFinished
                    ? '🎉 弹完啦！真棒！'
                    : `跟着亮灯拍一拍 · ${guideStep} / ${guidePlayableNotes.length}`}
                </span>
              </div>
              <div className="bb-guide-track">
                <i
                  style={{
                    width: `${Math.min(100, (guideStep / Math.max(1, guidePlayableNotes.length)) * 100)}%`,
                  }}
                />
              </div>
              {guideFinished && (
                <div className="bb-guide-done-row">
                  <button
                    type="button"
                    className="btn primary sm"
                    onClick={() => handleSelectGuideSong(guideSong)}
                  >
                    🔁 再弹一遍
                  </button>
                </div>
              )}
            </div>
          )}

          <div className={`bb-keys-grid${visibleKeys.length === 6 ? ' six' : ''}`}>
            {visibleKeys.map((k) => {
              const isHit = activeKey === k.idx;
              const isGuide = guideTargetKey === k.idx;
              return (
                <button
                  key={k.note}
                  type="button"
                  className={`bb-key${isHit ? ' hit' : ''}${isGuide ? ' guide' : ''}`}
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
                  {isGuide && (
                    <span className="bb-guide-hand" aria-hidden="true">
                      👆
                    </span>
                  )}
                  {notePop && notePop.keyIdx === k.idx && (
                    <span key={notePop.id} className="bb-note-float">
                      {instrument === 'animal' ? '🐾' : '🎵'}
                    </span>
                  )}
                  <span className="bb-key-dot" />
                  <span className="bb-key-sol">{k.solfege}</span>
                </button>
              );
            })}
          </div>

          <div className="bb-songs-box">
            <div className="bb-songs-title">
              🎶 选一首儿歌：点歌名可「✨ 跟着亮灯自己弹」，点 🔊 可「自动示范弹」
            </div>
            <div className="bb-songs-list">
              {BABY_SONGS.map((song) => {
                const isPlaying = playingSongId === song.id;
                const isGuided = pianoMode === 'follow' && guideSongId === song.id;
                return (
                  <div key={song.id} className={`bb-song-pill${isGuided || isPlaying ? ' active' : ''}`}>
                    <button
                      type="button"
                      className="bb-song-pick"
                      onClick={() => handleSelectGuideSong(song)}
                    >
                      <span>{song.emoji}</span>
                      <span>{song.title}</span>
                    </button>
                    <button
                      type="button"
                      className={`bb-song-demo${isPlaying ? ' playing' : ''}`}
                      onClick={() => handleToggleSong(song)}
                      aria-label={isPlaying ? `停止示范 ${song.title}` : `自动示范 ${song.title}`}
                    >
                      {isPlaying ? '⏹️' : '🔊'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ===================== TAB 4: 🌙 真人哄睡摇篮曲 & 晚安故事馆 ===================== */}
      {!restDue && tab === 'radio' && <BabyLullabyRadio />}
    </div>
  );
}
