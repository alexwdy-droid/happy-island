import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { setAiVoiceOverride, type AiVoiceOverride } from '../../core/aiTts';
import { shuffle } from '../../core/dom';
import { beep } from '../../core/sfx';
import { speakJa, speakJaParts, stopAllSpeech } from '../../core/speech';
import {
  loadDeletedSrsMap,
  markSrsCardDeleted,
  saveDeletedSrsMap,
  syncJpStateWithCloud,
  type JpCloudSyncStatus,
} from './jpCloudSync';
import {
  CHUNK_ROLE_LABEL,
  COURSE_STAGES,
  getLessonStage,
  JP_ALL_LESSONS,
  type ChunkRole,
  type CourseStage,
  type JpLesson,
  type LessonCheck,
} from './jpCourseData';
import { loadCourseJlptBank, type CourseJlptBank } from './jpCourseJlptBank';
import {
  GRAMMAR_POINTS,
  KANJI_READINGS,
  LISTEN_DRILLS,
  type GrammarPointItem,
  type KanjiTrapItem,
  type ListenDrillItem,
} from './jpExamData';
import { JP_LEVEL_META, JP_SCENES, JP_SPEAK_CARDS, type JpScene } from './jpScenesData';
import {
  formatNextDue,
  getDueCards,
  loadSrsCards,
  removeSrsCard,
  reviewSrsCard,
  saveSrsCards,
  stripRuby,
  upsertSrsCard,
  type JpLevel,
  type SrsCard,
  type SrsQuality,
} from './jpSrs';
import { JpMiniMock } from './JpMiniMock';
import { JpVerbTrainer } from './JpVerbTrainer';
import { JpVocabDrill, type DrillWordItem } from './JpVocabDrill';
import {
  JLPT_TIERS,
  jlptToJpLevel,
  loadAllVocabTiers,
  loadVocabTier,
  loadVocabProgress,
  recordWordStudy,
  saveVocabProgress,
  UNIT_SIZE,
  VOCAB_CAT_META,
  type JlptTier,
  type JpVocabEntry,
  type VocabCategory,
  type VocabProgressState,
} from './jpVocabStore';
import { JpDateCounterTrainer } from './JpDateCounterTrainer';
import { JpRoadmapPanel } from './JpRoadmapPanel';
import { JpAudioBlog } from './JpAudioBlog';
import { JpDiary } from './JpDiary';
import './jp.css';

type JpTab = 'course' | 'scenes' | 'vocab' | 'speak' | 'exam' | 'srs' | 'roadmap' | 'audioblog' | 'diary';
type CourseStep = 1 | 2 | 3 | 4;
type LevelFilter = JpLevel | 'ALL';
type ScaffoldMode = 'furigana' | 'plain' | 'blind';
type VocabMode = 'study' | 'unit' | 'alltable' | 'quiz' | 'search';
type VocabCatFilter = 'all' | 'featured' | VocabCategory;
type ExamSub = 'kanji' | 'grammar' | 'listen' | 'verb' | 'mock' | 'date';

const JP_COURSE_DONE_KEY = 'hi_jp_course_done_v1';

function loadCompletedLessons(): string[] {
  try {
    const raw = window.localStorage.getItem(JP_COURSE_DONE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.filter((x): x is string => typeof x === 'string');
    }
  } catch {
    // ignore
  }
  return [];
}

function saveCompletedLessons(ids: string[]): void {
  try {
    window.localStorage.setItem(JP_COURSE_DONE_KEY, JSON.stringify(ids));
  } catch {
    // ignore
  }
}

const CHUNK_ROLE_ORDER: ChunkRole[] = ['topic', 'particle', 'noun', 'verb', 'adj', 'polite'];

interface JpVoicePreset {
  id: string;
  label: string;
  rate: number;
  override: AiVoiceOverride;
}

const JP_VOICE_KEY = 'hi_jp_adult_voice_v1';

const JP_VOICE_PRESETS: JpVoicePreset[] = [
  {
    id: 'aoede',
    label: '🗼 东京女声 · Aoede (Chirp 3 自然常速)',
    rate: 0.94,
    override: {
      voices: {
        ja: 'ja-JP-Chirp3-HD-Aoede',
        zh: 'cmn-CN-Chirp3-HD-Aoede',
        en: 'en-US-Chirp3-HD-Aoede',
      },
    },
  },
  {
    id: 'puck',
    label: '🗼 东京男声 · Puck (Chirp 3 职场推荐)',
    rate: 0.94,
    override: {
      voices: {
        ja: 'ja-JP-Chirp3-HD-Puck',
        zh: 'cmn-CN-Chirp3-HD-Puck',
        en: 'en-US-Chirp3-HD-Puck',
      },
    },
  },
  {
    id: 'leda',
    label: '🗼 活泼女声 · Leda (Chirp 3 日常对话)',
    rate: 0.94,
    override: {
      voices: {
        ja: 'ja-JP-Chirp3-HD-Leda',
        zh: 'cmn-CN-Chirp3-HD-Leda',
        en: 'en-US-Chirp3-HD-Leda',
      },
    },
  },
  {
    id: 'slow-f',
    label: '🐢 慢速清晰女声 (Neural2 · 0.82x 新手跟读)',
    rate: 0.82,
    override: {
      voices: {
        ja: 'ja-JP-Neural2-B',
        zh: 'cmn-CN-Wavenet-A',
        en: 'en-US-Neural2-F',
      },
    },
  },
  {
    id: 'slow-m',
    label: '🐢 慢速清晰男声 (Neural2 · 0.82x 新手跟读)',
    rate: 0.82,
    override: {
      voices: {
        ja: 'ja-JP-Neural2-C',
        zh: 'cmn-CN-Wavenet-B',
        en: 'en-US-Neural2-D',
      },
    },
  },
];

function loadSavedJpVoice(): string {
  try {
    const v = window.localStorage.getItem(JP_VOICE_KEY);
    if (v && JP_VOICE_PRESETS.some((p) => p.id === v)) return v;
  } catch {
    // ignore
  }
  return JP_VOICE_PRESETS[0].id;
}

/** 安全渲染 {漢字|かな} 注音标记（不使用 dangerouslySetInnerHTML） */
function RubyText({ text, showFurigana = true }: { text: string; showFurigana?: boolean }) {
  if (!showFurigana) {
    return <>{stripRuby(text)}</>;
  }
  const parts: Array<{ type: 'text'; val: string } | { type: 'ruby'; base: string; rt: string }> = [];
  const re = /\{([^|{}]+)\|([^|{}]+)\}/g;
  let lastIdx = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    if (m.index > lastIdx) {
      parts.push({ type: 'text', val: text.slice(lastIdx, m.index) });
    }
    parts.push({ type: 'ruby', base: m[1], rt: m[2] });
    lastIdx = re.lastIndex;
  }
  if (lastIdx < text.length) {
    parts.push({ type: 'text', val: text.slice(lastIdx) });
  }
  return (
    <>
      {parts.map((p, idx) =>
        p.type === 'ruby' ? (
          <ruby key={idx}>
            {p.base}
            <rt>{p.rt}</rt>
          </ruby>
        ) : (
          <span key={idx}>{p.val}</span>
        ),
      )}
    </>
  );
}

export default function JpProIsland() {
  const [tab, setTab] = useState<JpTab>('course');
  const [level, setLevel] = useState<LevelFilter>('L1');
  const [voiceId, setVoiceId] = useState<string>(() => loadSavedJpVoice());

  // SRS 间隔复习持久化状态
  const [srsCards, setSrsCards] = useState<SrsCard[]>(() => loadSrsCards());
  const dueCards = useMemo(() => getDueCards(srsCards), [srsCards]);
  const srsIdSet = useMemo(() => new Set(srsCards.map((c) => c.id)), [srsCards]);

  // Tab 0: 36 课三阶段主线（N5-N4 → N3 → N2）
  const [completedLessons, setCompletedLessons] = useState<string[]>(() => loadCompletedLessons());
  const completedSet = useMemo(() => new Set(completedLessons), [completedLessons]);
  const [courseIdx, setCourseIdx] = useState<number>(() => {
    const done = new Set(loadCompletedLessons());
    const nextTodo = JP_ALL_LESSONS.findIndex((l) => !done.has(l.id));
    return nextTodo >= 0 ? nextTodo : 0;
  });
  const [courseStage, setCourseStage] = useState<CourseStage>(() => {
    const done = new Set(loadCompletedLessons());
    const nextTodo = JP_ALL_LESSONS.find((l) => !done.has(l.id));
    return nextTodo ? getLessonStage(nextTodo) : 'N5N4';
  });
  const [courseStep, setCourseStep] = useState<CourseStep>(1);
  const [courseShowKana, setCourseShowKana] = useState<boolean>(true);
  const [courseWordDrillOpen, setCourseWordDrillOpen] = useState<boolean>(false);
  const [coursePairedTierWords, setCoursePairedTierWords] = useState<JpVocabEntry[]>([]);
  const [coursePairedExpanded, setCoursePairedExpanded] = useState<boolean>(false);

  // 云端数据库同步状态（独立存储于 Neon Postgres dad_jp_state，与儿子家长看板隔离）
  const [cloudStatus, setCloudStatus] = useState<JpCloudSyncStatus>('local');
  const cloudHydratedRef = useRef(false);
  const applyingCloudRef = useRef(false);
  const cloudTimerRef = useRef<number | null>(null);
  const lastCloudSyncRef = useRef<number>(0);
  const [courseAnswers, setCourseAnswers] = useState<Record<number, string>>({});
  const [coursePlayingIdx, setCoursePlayingIdx] = useState<number>(-1);
  const [courseSavedBanner, setCourseSavedBanner] = useState<boolean>(false);
  const [courseJlptBank, setCourseJlptBank] = useState<CourseJlptBank | null>(null);
  const [courseJlptExpanded, setCourseJlptExpanded] = useState<boolean>(false);
  const [jlptPlayingIdx, setJlptPlayingIdx] = useState<number>(-1);

  // Tab 1: 场景句矿
  const [sceneId, setSceneId] = useState<string>(JP_SCENES[0].id);
  const [scaffold, setScaffold] = useState<ScaffoldMode>('furigana');
  const [playingLine, setPlayingLine] = useState<number>(-1);
  const [revealedBlindIdx, setRevealedBlindIdx] = useState<number>(-1);

  // Tab 2: 6,361 词真·分级词库 + 每日背词引擎
  const [vocabProgress, setVocabProgress] = useState<VocabProgressState>(() => loadVocabProgress());
  const [vocabTierList, setVocabTierList] = useState<JpVocabEntry[]>([]);
  const [vocabLoading, setVocabLoading] = useState<boolean>(false);
  const [vocabError, setVocabError] = useState<string>('');
  const [vocabCat, setVocabCat] = useState<VocabCatFilter>('all');
  const [vocabMode, setVocabMode] = useState<VocabMode>('study');
  const [vocabCardOffset, setVocabCardOffset] = useState<number>(0);
  const [vocabFlipped, setVocabFlipped] = useState<boolean>(false);
  const [vocabShowFrontKana, setVocabShowFrontKana] = useState<boolean>(true);
  const [vocabQuery, setVocabQuery] = useState<string>('');
  const [allVocabPool, setAllVocabPool] = useState<JpVocabEntry[] | null>(null);
  const [searchLoading, setSearchLoading] = useState<boolean>(false);
  const [allTableScope, setAllTableScope] = useState<
    'N5' | 'N4' | 'N3' | 'N2' | 'N1' | 'N5N4' | 'ALL'
  >('N5');
  const [allTableStatus, setAllTableStatus] = useState<'all' | 'unseen' | 'learning' | 'mastered'>('all');
  const [allTableFilter, setAllTableFilter] = useState<string>('');
  const [allTablePage, setAllTablePage] = useState<number>(0);
  const [quizScope, setQuizScope] = useState<
    'unit' | 'N5' | 'N4' | 'N3' | 'N2' | 'N1' | 'N5N4' | 'ALL'
  >('unit');
  const [quizOnlyUnmastered, setQuizOnlyUnmastered] = useState<boolean>(false);

  // Tab 3: 开口回译
  const [speakIdx, setSpeakIdx] = useState<number>(0);
  const [speakFlipped, setSpeakFlipped] = useState<boolean>(false);
  const [speakShowRuby, setSpeakShowRuby] = useState<boolean>(true);
  const [courseRoleplay, setCourseRoleplay] = useState<boolean>(false);
  const [roleplayRevealed, setRoleplayRevealed] = useState<Record<string, boolean>>({});
  const [asrListening, setAsrListening] = useState<boolean>(false);
  const [asrText, setAsrText] = useState<string>('');
  const [asrFeedback, setAsrFeedback] = useState<string>('');

  const startJaAsr = useCallback((targetRuby: string) => {
    const w = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        maxAlternatives: number;
        onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
        onerror: ((ev: { error?: string }) => void) | null;
        onend: (() => void) | null;
        start: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        maxAlternatives: number;
        onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
        onerror: ((ev: { error?: string }) => void) | null;
        onend: (() => void) | null;
        start: () => void;
      };
    };
    const Rec = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Rec) {
      setAsrFeedback('当前浏览器不支持日语语音识别，请直接大声跟读并点击下方自评。');
      return;
    }
    try {
      stopAllSpeech();
      const rec = new Rec();
      rec.lang = 'ja-JP';
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      setAsrListening(true);
      setAsrText('');
      setAsrFeedback('🎙️ 正在聆听，请开口说日语…');
      rec.onresult = (ev) => {
        const spoken = ev.results?.[0]?.[0]?.transcript?.trim() || '';
        setAsrText(spoken);
        const norm = (s: string) =>
          stripRuby(s)
            .replace(/[。、！？!?,.\s「」『』（）()]/g, '')
            .trim();
        const target = norm(targetRuby);
        const got = norm(spoken);
        if (!got) {
          setAsrFeedback('没有听清，请靠近麦克风再试一次。');
          return;
        }
        let hit = 0;
        for (const ch of got) {
          if (target.includes(ch)) hit++;
        }
        const ratio = target.length > 0 ? Math.round((hit / Math.max(target.length, got.length)) * 100) : 0;
        if (got === target || ratio >= 80) {
          beep('ok');
          setAsrFeedback(`🎉 发音很棒！（匹配度约 ${Math.min(100, ratio)}%）`);
        } else if (ratio >= 45) {
          setAsrFeedback(`👍 已经接近了（匹配度约 ${ratio}%），可以再听原声跟读一遍。`);
        } else {
          setAsrFeedback(`💡 识别为「${spoken}」，建议先听 0.8x 慢速原声再跟读。`);
        }
      };
      rec.onerror = () => {
        setAsrListening(false);
        setAsrFeedback('未能获取麦克风权限或识别中断，请检查权限或直接翻卡自评。');
      };
      rec.onend = () => {
        setAsrListening(false);
      };
      rec.start();
    } catch {
      setAsrListening(false);
      setAsrFeedback('语音识别启动失败，请直接开口跟读并自评。');
    }
  }, []);

  // Tab 3: N2 阶梯提分
  const [examSub, setExamSub] = useState<ExamSub>('kanji');
  const [kanjiIdx, setKanjiIdx] = useState<number>(0);
  const [kanjiPicked, setKanjiPicked] = useState<string | null>(null);
  const [grammarMode, setGrammarMode] = useState<'study' | 'quiz'>('study');
  const [grammarIdx, setGrammarIdx] = useState<number>(0);
  const [grammarPicked, setGrammarPicked] = useState<string | null>(null);
  const [listenIdx, setListenIdx] = useState<number>(0);
  const [listenPeek, setListenPeek] = useState<boolean>(false);
  const [listenPicked, setListenPicked] = useState<number | null>(null);

  // Tab 4: SRS 复习 & 随手句矿
  const [srsRevealed, setSrsRevealed] = useState<boolean>(false);
  const [srsShowRuby, setSrsShowRuby] = useState<boolean>(true);
  const [customJp, setCustomJp] = useState<string>('');
  const [customZh, setCustomZh] = useState<string>('');
  const [customNote, setCustomNote] = useState<string>('');
  const [showAllVault, setShowAllVault] = useState<boolean>(false);

  const activeVoicePreset = useMemo(
    () => JP_VOICE_PRESETS.find((p) => p.id === voiceId) || JP_VOICE_PRESETS[0],
    [voiceId],
  );

  // 独立激活东京成人日语语音，离开页面自动恢复孩子的全局设置
  useEffect(() => {
    setAiVoiceOverride(activeVoicePreset.override);
  }, [activeVoicePreset]);

  useEffect(() => {
    return () => {
      setAiVoiceOverride(null);
      stopAllSpeech();
    };
  }, []);

  const sayJa = useCallback(
    (jpRubyOrPlain: string) => {
      const plain = stripRuby(jpRubyOrPlain).trim();
      if (!plain) return;
      speakJa(plain, activeVoicePreset.rate);
    },
    [activeVoicePreset.rate],
  );

  const cleanSpeechWord = (raw: string): string =>
    raw
      .replace(/^[-－−–—―─～〜~]+/, '')
      .replace(/[-－−–—―─～〜~]+$/, '')
      .replace(/[（(][^）)]*[）)]/g, '')
      .trim() || raw;

  const kanjiExampleToSpeech = (exampleRuby: string, word: string, reading: string): string => {
    const targetTag = `{${word}|${reading}}`;
    const replaced = exampleRuby.split(targetTag).join(reading);
    return stripRuby(replaced);
  };

  const handleVoiceChange = (nextId: string) => {
    setVoiceId(nextId);
    try {
      window.localStorage.setItem(JP_VOICE_KEY, nextId);
    } catch {
      // ignore
    }
    const preset = JP_VOICE_PRESETS.find((p) => p.id === nextId) || JP_VOICE_PRESETS[0];
    setAiVoiceOverride(preset.override);
    stopAllSpeech();
    speakJa('こんにちは。毎日少しずつ練習して、N2からN1まで着実に合格しましょう！', preset.rate);
  };

  const matchLevel = useCallback(
    (lv: JpLevel) => level === 'ALL' || lv === level,
    [level],
  );

  /* ---------- Tab 1: 场景句矿数据 ---------- */
  const filteredScenes = useMemo(() => JP_SCENES.filter((s) => matchLevel(s.level)), [matchLevel]);
  const curScene: JpScene =
    filteredScenes.find((s) => s.id === sceneId) || filteredScenes[0] || JP_SCENES[0];
  const curScenePos = Math.max(0, filteredScenes.findIndex((s) => s.id === curScene.id));

  const playFullScene = () => {
    stopAllSpeech();
    const parts = curScene.lines.map((ln) => ({
      text: stripRuby(ln.jpRuby),
      rate: activeVoicePreset.rate,
      gap: 480,
    }));
    speakJaParts(parts, activeVoicePreset.rate, false, undefined, {
      gapMs: 480,
      onStep: (idx) => setPlayingLine(idx),
      onDone: () => setPlayingLine(-1),
    });
  };

  const toggleSaveSrs = (input: {
    id: string;
    level: JpLevel;
    kind: SrsCard['kind'];
    jpRuby: string;
    zh: string;
    note?: string;
    altRegister?: string;
  }) => {
    if (srsIdSet.has(input.id)) {
      markSrsCardDeleted(input.id);
      setSrsCards((prev) => removeSrsCard(prev, input.id));
    } else {
      setSrsCards((prev) => upsertSrsCard(prev, input));
      beep('ok');
    }
  };

  const handleRemoveSrsCard = (id: string) => {
    markSrsCardDeleted(id);
    setSrsCards((prev) => removeSrsCard(prev, id));
  };

  /* ---------- 云端多设备双向同步（Neon Postgres dad_jp_state） ---------- */
  const syncPayloadRef = useRef({
    courseDone: completedLessons,
    vocabProgress,
    srsCards,
  });
  syncPayloadRef.current = {
    courseDone: completedLessons,
    vocabProgress,
    srsCards,
  };

  const runCloudSync = useCallback(async (opts?: { force?: boolean; keepalive?: boolean }) => {
    const now = Date.now();
    if (!opts?.force && !opts?.keepalive && now - lastCloudSyncRef.current < 8000) return;
    lastCloudSyncRef.current = now;
    if (!opts?.keepalive) setCloudStatus('syncing');
    const cur = syncPayloadRef.current;
    const res = await syncJpStateWithCloud(
      {
        courseDone: cur.courseDone,
        vocabProgress: cur.vocabProgress,
        srsCards: cur.srsCards,
        deletedSrsMap: loadDeletedSrsMap(),
      },
      { keepalive: opts?.keepalive },
    );
    if (!opts?.keepalive) setCloudStatus(res.status);
    if (res.state && !opts?.keepalive) {
      applyingCloudRef.current = true;
      saveCompletedLessons(res.state.courseDone);
      saveVocabProgress(res.state.vocabProgress);
      saveSrsCards(res.state.srsCards);
      saveDeletedSrsMap(res.state.deletedSrsMap);
      setCompletedLessons(res.state.courseDone);
      setVocabProgress(res.state.vocabProgress);
      setSrsCards(res.state.srsCards);
      window.setTimeout(() => {
        applyingCloudRef.current = false;
      }, 60);
    }
    cloudHydratedRef.current = true;
  }, []);

  // 打开日语馆自动拉取合并云端进度，并在切回前台 / 恢复联网 / 离开页面时自动同步
  useEffect(() => {
    void runCloudSync({ force: true });
    const onOnline = () => void runCloudSync({ force: true });
    const onVis = () => {
      if (document.visibilityState === 'visible') void runCloudSync();
    };
    const onPageHide = () => {
      void runCloudSync({ force: true, keepalive: true });
    };
    window.addEventListener('online', onOnline);
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('pagehide', onPageHide);
    return () => {
      window.removeEventListener('online', onOnline);
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('pagehide', onPageHide);
      if (cloudTimerRef.current !== null) window.clearTimeout(cloudTimerRef.current);
    };
  }, [runCloudSync]);

  // 每次学完课、背词、刷题或更新复习本后，防抖同步至数据库
  useEffect(() => {
    if (!cloudHydratedRef.current || applyingCloudRef.current) return;
    if (cloudTimerRef.current !== null) window.clearTimeout(cloudTimerRef.current);
    cloudTimerRef.current = window.setTimeout(() => {
      cloudTimerRef.current = null;
      void runCloudSync({ force: true });
    }, 1200);
  }, [completedLessons, vocabProgress, srsCards, runCloudSync]);

  /* ---------- Tab 2: 6,361 词分级词库加载与背词引擎 ---------- */
  const activeTier = vocabProgress.activeTier;
  const activeUnit = vocabProgress.activeUnitByTier[activeTier] || 0;

  useEffect(() => {
    if (tab !== 'vocab') return;
    let cancelled = false;
    setVocabLoading(true);
    setVocabError('');
    loadVocabTier(activeTier)
      .then((list) => {
        if (!cancelled) setVocabTierList(list);
      })
      .catch(() => {
        if (!cancelled) setVocabError('词库加载失败，请检查网络后重试');
      })
      .finally(() => {
        if (!cancelled) setVocabLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [tab, activeTier]);

  useEffect(() => {
    const needAllPool =
      vocabMode === 'search' ||
      vocabMode === 'alltable' ||
      (vocabMode === 'quiz' && quizScope !== 'unit');
    if (tab !== 'vocab' || !needAllPool || allVocabPool !== null) return;
    let cancelled = false;
    setSearchLoading(true);
    loadAllVocabTiers()
      .then((all) => {
        if (!cancelled) setAllVocabPool(all);
      })
      .catch(() => {
        // fallback to current tier
      })
      .finally(() => {
        if (!cancelled) setSearchLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [tab, vocabMode, quizScope, allVocabPool]);

  const allTableWords = useMemo(() => {
    const src = allVocabPool || vocabTierList;
    const base =
      allTableScope === 'ALL'
        ? src
        : allTableScope === 'N5N4'
          ? src.filter((w) => w.jlpt === 'N5' || w.jlpt === 'N4')
          : src.filter((w) => w.jlpt === allTableScope);
    const kw = allTableFilter.trim().toLowerCase();
    return base.filter((w) => {
      const rec = vocabProgress.learned[w.id];
      const st = !rec ? 'unseen' : rec.status;
      if (allTableStatus !== 'all' && st !== allTableStatus) return false;
      if (!kw) return true;
      return (
        w.word.toLowerCase().includes(kw) ||
        (w.reading || '').toLowerCase().includes(kw) ||
        w.zh.toLowerCase().includes(kw)
      );
    });
  }, [allTableScope, allTableStatus, allTableFilter, allVocabPool, vocabTierList, vocabProgress.learned]);

  const vocabFilteredByCat = useMemo(() => {
    if (vocabCat === 'all') return vocabTierList;
    if (vocabCat === 'featured') return vocabTierList.filter((v) => v.featured);
    return vocabTierList.filter((v) => v.cat === vocabCat);
  }, [vocabTierList, vocabCat]);

  const totalUnits = Math.max(1, Math.ceil(vocabFilteredByCat.length / UNIT_SIZE));
  const safeUnit = Math.min(activeUnit, totalUnits - 1);
  const currentUnitWords = useMemo(
    () => vocabFilteredByCat.slice(safeUnit * UNIT_SIZE, (safeUnit + 1) * UNIT_SIZE),
    [vocabFilteredByCat, safeUnit],
  );

  const quizPoolData = useMemo(() => {
    let raw: JpVocabEntry[];
    let title: string;
    if (quizScope === 'unit') {
      raw = currentUnitWords;
      title = `${activeTier} · Unit ${safeUnit + 1} 词汇互动考`;
    } else if (quizScope === 'N5N4') {
      raw = (allVocabPool || vocabTierList).filter((w) => w.jlpt === 'N5' || w.jlpt === 'N4');
      title = '全部 N5 + N4 词汇综合互动考';
    } else if (quizScope === 'ALL') {
      raw = allVocabPool || vocabTierList;
      title = '全词库（N5–N1）综合互动考';
    } else {
      raw = (allVocabPool || vocabTierList).filter((w) => w.jlpt === quizScope);
      title = `全部 ${quizScope} 词汇综合互动考`;
    }
    const filtered = quizOnlyUnmastered
      ? raw.filter((w) => vocabProgress.learned[w.id]?.status !== 'mastered')
      : raw;
    return {
      title: quizOnlyUnmastered ? `${title}（仅未掌握）` : title,
      words: filtered.length > 0 ? filtered : raw,
      distractorPool: raw.length >= 4 ? raw : vocabTierList,
    };
  }, [quizScope, quizOnlyUnmastered, currentUnitWords, activeTier, safeUnit, allVocabPool, vocabTierList, vocabProgress.learned]);

  // 智能背词队列：优先排本单元尚未掌握的新词，永不刷新回到第 1 词
  const studyQueue = useMemo(() => {
    const unitUnlearned = currentUnitWords.filter((w) => !vocabProgress.learned[w.id]);
    if (unitUnlearned.length > 0) return unitUnlearned;
    const tierUnlearned = vocabFilteredByCat.filter((w) => !vocabProgress.learned[w.id]);
    if (tierUnlearned.length > 0) return tierUnlearned;
    return currentUnitWords.length > 0 ? currentUnitWords : vocabFilteredByCat;
  }, [currentUnitWords, vocabFilteredByCat, vocabProgress.learned]);

  const curVocab: JpVocabEntry | null =
    studyQueue.length > 0 ? studyQueue[vocabCardOffset % studyQueue.length] : null;

  const tierStats = useMemo(() => {
    let learned = 0;
    let mastered = 0;
    for (const w of vocabTierList) {
      const rec = vocabProgress.learned[w.id];
      if (rec) {
        learned++;
        if (rec.status === 'mastered') mastered++;
      }
    }
    return { total: vocabTierList.length, learned, mastered };
  }, [vocabTierList, vocabProgress.learned]);

  const searchResults = useMemo(() => {
    const q = vocabQuery.trim().toLowerCase();
    if (!q) return [];
    const src = allVocabPool || vocabTierList;
    const out: JpVocabEntry[] = [];
    for (const v of src) {
      if (
        v.word.toLowerCase().includes(q) ||
        v.reading.toLowerCase().includes(q) ||
        v.zh.toLowerCase().includes(q)
      ) {
        out.push(v);
        if (out.length >= 40) break;
      }
    }
    return out;
  }, [vocabQuery, allVocabPool, vocabTierList]);

  const updateTier = (nextTier: JlptTier) => {
    stopAllSpeech();
    setVocabFlipped(false);
    setVocabCardOffset(0);
    setVocabCat('all');
    setVocabProgress((prev) => {
      const next = { ...prev, activeTier: nextTier };
      saveVocabProgress(next);
      return next;
    });
  };

  const updateUnit = (nextUnit: number) => {
    stopAllSpeech();
    setVocabFlipped(false);
    setVocabCardOffset(0);
    setVocabProgress((prev) => {
      const next: VocabProgressState = {
        ...prev,
        activeUnitByTier: { ...prev.activeUnitByTier, [activeTier]: Math.max(0, nextUnit) },
      };
      saveVocabProgress(next);
      return next;
    });
  };

  const updateDailyGoal = (goal: number) => {
    setVocabProgress((prev) => {
      const next = { ...prev, dailyGoal: goal };
      saveVocabProgress(next);
      return next;
    });
    beep('ok');
  };

  const vocabToSrsInput = (v: JpVocabEntry) => ({
    id: v.id,
    level: jlptToJpLevel(v.jlpt),
    kind: 'kanji' as const,
    jpRuby: v.ruby || (v.word === v.reading ? v.word : `{${v.word}|${v.reading}}`),
    zh: `${v.zh}（${v.jlpt} · ${v.pos}${v.accent ? ` ${v.accent}` : ''}）`,
    note: v.tip
      ? v.exampleRuby
        ? `${v.tip}｜例：${stripRuby(v.exampleRuby)}（${v.exampleZh || ''}）`
        : v.tip
      : `${v.jlpt} 高频词 · 读音：${v.reading}`,
    altRegister: v.exampleRuby,
  });

  const handleRateVocab = (q: SrsQuality) => {
    if (!curVocab) return;
    setSrsCards((prev) => {
      const withCard = upsertSrsCard(prev, vocabToSrsInput(curVocab));
      return reviewSrsCard(withCard, curVocab.id, q);
    });
    setVocabProgress((prev) => recordWordStudy(prev, curVocab, q));
    if (q === 'good') beep('ok');
    setVocabFlipped(false);
    // 如果所有词都已经学过，向后翻；若还有未学词，新词会自动顶到队列首位
    if (vocabProgress.learned[curVocab.id]) {
      setVocabCardOffset((i) => i + 1);
    } else {
      setVocabCardOffset(0);
    }
  };

  const handleDrillWordResult = useCallback(
    (item: DrillWordItem, correct: boolean) => {
      const entry: JpVocabEntry = {
        id: item.id,
        jlpt: item.jlpt,
        cat: 'noun',
        word: item.word,
        reading: item.reading,
        accent: item.accent,
        pos: item.pos || '核心词',
        zh: item.zh,
        tip: item.tip,
        exampleRuby: item.exampleRuby,
        exampleZh: item.exampleZh,
      };
      setVocabProgress((prev) => recordWordStudy(prev, entry, correct ? 'good' : 'again'));
      if (!correct) {
        setSrsCards((prev) => upsertSrsCard(prev, vocabToSrsInput(entry)));
      }
    },
    [],
  );

  /* ---------- Tab 3: 开口回译数据 ---------- */
  const filteredSpeak = useMemo(() => JP_SPEAK_CARDS.filter((c) => matchLevel(c.level)), [matchLevel]);
  const curSpeak = filteredSpeak[speakIdx % Math.max(1, filteredSpeak.length)] || JP_SPEAK_CARDS[0];

  const handleRateSpeak = (q: SrsQuality) => {
    setSrsCards((prev) => {
      const withCard = upsertSrsCard(prev, {
        id: curSpeak.id,
        level: curSpeak.level,
        kind: 'speaking',
        jpRuby: curSpeak.jpRuby,
        zh: curSpeak.zhPrompt,
        note: curSpeak.tip,
        altRegister: curSpeak.casualRuby,
      });
      return reviewSrsCard(withCard, curSpeak.id, q);
    });
    if (q === 'good') beep('ok');
    setSpeakFlipped(false);
    setSpeakIdx((i) => (i + 1) % filteredSpeak.length);
  };

  /* ---------- Tab 3: N2 阶梯提分数据 ---------- */
  const filteredKanji = useMemo(() => KANJI_READINGS.filter((k) => matchLevel(k.level)), [matchLevel]);
  const curKanji: KanjiTrapItem =
    filteredKanji[kanjiIdx % Math.max(1, filteredKanji.length)] || KANJI_READINGS[0];
  const kanjiOptions = useMemo(
    () => shuffle([curKanji.reading, ...curKanji.distractors]),
    [curKanji.id, curKanji.reading, curKanji.distractors],
  );

  const filteredGrammar = useMemo(() => GRAMMAR_POINTS.filter((g) => matchLevel(g.level)), [matchLevel]);
  const curGrammar: GrammarPointItem =
    filteredGrammar[grammarIdx % Math.max(1, filteredGrammar.length)] || GRAMMAR_POINTS[0];
  const grammarOptions = useMemo(
    () => shuffle([...curGrammar.options]),
    [curGrammar.id, curGrammar.options],
  );

  const filteredListen = useMemo(() => LISTEN_DRILLS.filter((l) => matchLevel(l.level)), [matchLevel]);
  const curListen: ListenDrillItem =
    filteredListen[listenIdx % Math.max(1, filteredListen.length)] || LISTEN_DRILLS[0];
  const listenShuffled = useMemo(() => {
    const indexed = curListen.options.map((text, idx) => ({
      text,
      isAns: idx === curListen.ansIdx,
    }));
    return shuffle(indexed);
  }, [curListen.id, curListen.options, curListen.ansIdx]);

  const handleChooseKanji = (opt: string) => {
    if (kanjiPicked !== null) return;
    setKanjiPicked(opt);
    const ok = opt === curKanji.reading;
    beep(ok ? 'ok' : 'no');
    sayJa(curKanji.reading);
    if (!ok) {
      setSrsCards((prev) =>
        upsertSrsCard(prev, {
          id: curKanji.id,
          level: curKanji.level,
          kind: 'kanji',
          jpRuby: `{${curKanji.word}|${curKanji.reading}}`,
          zh: `${curKanji.zh}（读音：${curKanji.reading}）`,
          note: curKanji.trapTip,
        }),
      );
    }
  };

  const handleChooseGrammar = (opt: string) => {
    if (grammarPicked !== null) return;
    setGrammarPicked(opt);
    const ok = opt === curGrammar.ans;
    beep(ok ? 'ok' : 'no');
    const filled = stripRuby(curGrammar.quizSentenceRuby).replace('（　　）', curGrammar.ans);
    sayJa(filled);
    if (!ok) {
      setSrsCards((prev) =>
        upsertSrsCard(prev, {
          id: curGrammar.id,
          level: curGrammar.level,
          kind: 'grammar',
          jpRuby: curGrammar.exampleRuby,
          zh: `【${curGrammar.title}】${curGrammar.exampleZh}`,
          note: curGrammar.compareTip,
        }),
      );
    }
  };

  const handleChooseListen = (optIdx: number) => {
    if (listenPicked !== null) return;
    setListenPicked(optIdx);
    const pickedObj = listenShuffled[optIdx];
    const ok = Boolean(pickedObj?.isAns);
    beep(ok ? 'ok' : 'no');
    const correctOpt = curListen.options[curListen.ansIdx];
    sayJa(correctOpt);
    if (!ok) {
      setSrsCards((prev) =>
        upsertSrsCard(prev, {
          id: curListen.id,
          level: curListen.level,
          kind: 'sentence',
          jpRuby: `${curListen.promptRuby} → ${correctOpt}`,
          zh: `${curListen.promptZh} → 应答：${correctOpt}`,
          note: curListen.explain,
        }),
      );
    }
  };

  /* ---------- Tab 4: SRS 复习 & 自定义句矿 ---------- */
  const curDue = dueCards[0] || null;

  const handleSeedStarterSrs = () => {
    const starter = JP_SPEAK_CARDS.filter((c) => c.level === 'L1').slice(0, 6);
    setSrsCards((prev) => {
      let next = prev;
      starter.forEach((s) => {
        next = upsertSrsCard(next, {
          id: s.id,
          level: s.level,
          kind: 'speaking',
          jpRuby: s.jpRuby,
          zh: s.zhPrompt,
          note: s.tip,
          altRegister: s.casualRuby,
        });
      });
      return next;
    });
    beep('ok');
  };

  const handleAddCustomCard = () => {
    const jp = customJp.trim();
    const zh = customZh.trim();
    if (!jp) return;
    const id = `custom-${Date.now()}`;
    setSrsCards((prev) =>
      upsertSrsCard(prev, {
        id,
        level: level === 'ALL' ? 'L1' : level,
        kind: 'custom',
        jpRuby: jp,
        zh: zh || '自定义句矿',
        note: customNote.trim() || undefined,
      }),
    );
    setCustomJp('');
    setCustomZh('');
    setCustomNote('');
    beep('ok');
    sayJa(jp);
  };

  const switchLevel = (next: LevelFilter) => {
    stopAllSpeech();
    setPlayingLine(-1);
    setLevel(next);
    setSpeakIdx(0);
    setSpeakFlipped(false);
    setKanjiIdx(0);
    setKanjiPicked(null);
    setGrammarIdx(0);
    setGrammarPicked(null);
    setListenIdx(0);
    setListenPicked(null);
    setListenPeek(false);
  };

  const switchTab = (next: JpTab) => {
    if (next === tab) return;
    stopAllSpeech();
    setPlayingLine(-1);
    setCoursePlayingIdx(-1);
    setJlptPlayingIdx(-1);
    setTab(next);
  };

  useEffect(() => {
    if (tab !== 'course' || courseJlptBank !== null) return;
    let cancelled = false;
    loadCourseJlptBank()
      .then((bank) => {
        if (!cancelled) setCourseJlptBank(bank);
      })
      .catch(() => {
        // ignore transient network error
      });
    return () => {
      cancelled = true;
    };
  }, [tab, courseJlptBank]);

  /* ---------- Tab 0: 36 课三阶段主线逻辑 ---------- */
  const curLesson: JpLesson = JP_ALL_LESSONS[courseIdx] || JP_ALL_LESSONS[0];
  const curJlptPack = courseJlptBank ? courseJlptBank[curLesson.id] : undefined;

  // 每节主线课自动挂接大词库中对应的 20 词 JLPT 单元，打通“主线语法骨架 + 9,220 考级词汇量”
  const coursePairedMeta = useMemo((): { tier: JlptTier; unitIdx: number } => {
    const n = curLesson.num;
    if (n <= 6) return { tier: 'N5', unitIdx: n - 1 };
    if (n <= 12) return { tier: 'N4', unitIdx: n - 7 };
    if (n <= 24) return { tier: 'N3', unitIdx: n - 13 };
    if (n <= 36) return { tier: 'N2', unitIdx: n - 25 };
    return { tier: 'N1', unitIdx: n - 37 };
  }, [curLesson.num]);

  useEffect(() => {
    if (tab !== 'course') return;
    let cancelled = false;
    loadVocabTier(coursePairedMeta.tier)
      .then((list) => {
        if (!cancelled) setCoursePairedTierWords(list);
      })
      .catch(() => {
        if (!cancelled) setCoursePairedTierWords([]);
      });
    return () => {
      cancelled = true;
    };
  }, [tab, coursePairedMeta.tier]);

  // 切课时收起本课词汇互动考
  useEffect(() => {
    setCourseWordDrillOpen(false);
    setCoursePairedExpanded(false);
  }, [curLesson.id]);

  const coursePairedWords = useMemo(() => {
    const start = coursePairedMeta.unitIdx * UNIT_SIZE;
    return coursePairedTierWords.slice(start, start + UNIT_SIZE);
  }, [coursePairedTierWords, coursePairedMeta.unitIdx]);

  const courseDrillWords = useMemo<DrillWordItem[]>(() => {
    const core: DrillWordItem[] = curLesson.words.map((w, i) => ({
      id: `cw-${curLesson.id}-${i}`,
      word: w.jp,
      reading: w.kana,
      zh: w.zh,
      jlpt: coursePairedMeta.tier,
      pos: '本课核心词',
      tip: w.hint,
    }));
    const paired: DrillWordItem[] = coursePairedWords.map((v) => ({
      id: v.id,
      word: v.word,
      reading: v.reading,
      zh: v.zh,
      jlpt: v.jlpt,
      pos: v.pos,
      accent: v.accent,
      tip: v.tip,
      exampleRuby: v.exampleRuby,
      exampleZh: v.exampleZh,
    }));
    const seen = new Set<string>();
    return [...core, ...paired].filter((x) => {
      if (seen.has(x.word)) return false;
      seen.add(x.word);
      return true;
    });
  }, [curLesson.id, curLesson.words, coursePairedWords, coursePairedMeta.tier]);

  const coursePairedDistractors = useMemo<DrillWordItem[]>(
    () =>
      coursePairedTierWords.slice(0, 120).map((v) => ({
        id: v.id,
        word: v.word,
        reading: v.reading,
        zh: v.zh,
        jlpt: v.jlpt,
        pos: v.pos,
        accent: v.accent,
        tip: v.tip,
        exampleRuby: v.exampleRuby,
        exampleZh: v.exampleZh,
      })),
    [coursePairedTierWords],
  );

  const curStageMeta =
    COURSE_STAGES.find((s) => s.id === courseStage) || COURSE_STAGES[0];
  const curLessonSrsLevel: JpLevel =
    COURSE_STAGES.find((s) => s.id === getLessonStage(curLesson))?.srsLevel || 'L1';
  const stageLessons = useMemo(
    () =>
      JP_ALL_LESSONS.map((lesson, globalIdx) => ({ lesson, globalIdx })).filter(
        ({ lesson }) => getLessonStage(lesson) === courseStage,
      ),
    [courseStage],
  );
  const curLessonChecks: Array<LessonCheck & { jlptKind?: string }> = useMemo(() => {
    const base: Array<LessonCheck & { jlptKind?: string }> = [...curLesson.checks];
    if (curJlptPack?.examCheck) {
      base.push({ ...curJlptPack.examCheck, jlptKind: curJlptPack.examCheck.kind });
    }
    return base;
  }, [curLesson.checks, curJlptPack]);
  const passNeedCount = curLessonChecks.length >= 4 ? 3 : 2;
  const lessonCheckOptions = useMemo(
    () => curLessonChecks.map((ck) => shuffle([...ck.options])),
    [curLesson.id, curLessonChecks],
  );
  const courseAnsweredCount = Object.keys(courseAnswers).length;
  const courseCorrectCount = curLessonChecks.reduce(
    (acc, ck, i) => (courseAnswers[i] === ck.ans ? acc + 1 : acc),
    0,
  );
  const allChecksAnswered = courseAnsweredCount >= curLessonChecks.length;
  const isLessonDone = completedSet.has(curLesson.id);

  const selectLesson = (nextIdx: number) => {
    stopAllSpeech();
    setCoursePlayingIdx(-1);
    setJlptPlayingIdx(-1);
    setCourseJlptExpanded(false);
    const target = JP_ALL_LESSONS[nextIdx] || JP_ALL_LESSONS[0];
    setCourseIdx(nextIdx);
    setCourseStage(getLessonStage(target));
    setCourseStep(1);
    setCourseAnswers({});
    setCourseSavedBanner(false);
  };

  const selectCourseStage = (stage: CourseStage) => {
    if (stage === courseStage) return;
    stopAllSpeech();
    setCoursePlayingIdx(-1);
    setJlptPlayingIdx(-1);
    setCourseJlptExpanded(false);
    setCourseStage(stage);
    const firstUnfinished = JP_ALL_LESSONS.findIndex(
      (l) => getLessonStage(l) === stage && !completedSet.has(l.id),
    );
    const firstInStage = JP_ALL_LESSONS.findIndex((l) => getLessonStage(l) === stage);
    const targetIdx = firstUnfinished >= 0 ? firstUnfinished : firstInStage >= 0 ? firstInStage : 0;
    setCourseIdx(targetIdx);
    setCourseStep(1);
    setCourseAnswers({});
    setCourseSavedBanner(false);
  };

  const playAllJlptExamples = () => {
    if (!curJlptPack || curJlptPack.examples.length === 0) return;
    stopAllSpeech();
    setCourseJlptExpanded(true);
    const parts = curJlptPack.examples.map((ex) => ({
      text: stripRuby(ex.jpRuby),
      rate: activeVoicePreset.rate,
      gap: 600,
    }));
    speakJaParts(parts, activeVoicePreset.rate, false, undefined, {
      gapMs: 600,
      onStep: (idx) => setJlptPlayingIdx(idx),
      onDone: () => setJlptPlayingIdx(-1),
    });
  };

  const markLessonDone = (lessonId: string) => {
    setCompletedLessons((prev) => {
      if (prev.includes(lessonId)) return prev;
      const next = [...prev, lessonId];
      saveCompletedLessons(next);
      return next;
    });
  };

  const handleChooseCourseCheck = (qIdx: number, opt: string) => {
    if (courseAnswers[qIdx] !== undefined) return;
    const ck = curLessonChecks[qIdx];
    if (!ck) return;
    const ok = opt === ck.ans;
    beep(ok ? 'ok' : 'no');
    const nextAnswers = { ...courseAnswers, [qIdx]: opt };
    setCourseAnswers(nextAnswers);

    // JLPT 仿真压轴题答错自动收入 🧠 复习本
    if (!ok && ck.jlptKind) {
      const filled = ck.prompt.replace('（　　）', ck.ans);
      setSrsCards((prev) =>
        upsertSrsCard(prev, {
          id: `course-jlpt-q-${curLesson.id}`,
          level: curLessonSrsLevel,
          kind: 'grammar',
          jpRuby: filled,
          zh: `${ck.zhHint || `第 ${curLesson.num} 课 JLPT 错题`}（答案：${ck.ans}）`,
          note: ck.explain,
        }),
      );
    }

    if (Object.keys(nextAnswers).length >= curLessonChecks.length) {
      const totalOk = curLessonChecks.reduce(
        (acc, item, idx) => (nextAnswers[idx] === item.ans ? acc + 1 : acc),
        0,
      );
      if (totalOk >= passNeedCount) {
        markLessonDone(curLesson.id);
      }
    }
  };

  const playCourseDialogue = () => {
    stopAllSpeech();
    const parts = curLesson.dialogue.map((sent) => ({
      text: sent.jpPlain,
      rate: activeVoicePreset.rate,
      gap: 550,
    }));
    speakJaParts(parts, activeVoicePreset.rate, false, undefined, {
      gapMs: 550,
      onStep: (idx) => setCoursePlayingIdx(idx),
      onDone: () => setCoursePlayingIdx(-1),
    });
  };

  const handleImportLessonToSrs = (lesson: JpLesson) => {
    const lv =
      COURSE_STAGES.find((s) => s.id === getLessonStage(lesson))?.srsLevel || 'L1';
    setSrsCards((prev) => {
      let next = prev;
      lesson.dialogue.forEach((sent, idx) => {
        next = upsertSrsCard(next, {
          id: `course-${lesson.id}-${idx}`,
          level: lv,
          kind: 'sentence',
          jpRuby: sent.jpRuby,
          zh: sent.zh,
          note: `主线第 ${lesson.num} 课：${lesson.formula}`,
        });
      });
      return next;
    });
    setCourseSavedBanner(true);
    beep('ok');
  };

  const masteredCount = useMemo(
    () => srsCards.filter((c) => c.intervalDays >= 7).length,
    [srsCards],
  );

  const todayNewCount = vocabProgress.todayNewIds.length;
  const totalVocabLearned = useMemo(
    () => Object.keys(vocabProgress.learned).length,
    [vocabProgress.learned],
  );
  const nextTodoLessonIdx = useMemo(() => {
    const idx = JP_ALL_LESSONS.findIndex((l) => !completedSet.has(l.id));
    return idx >= 0 ? idx : -1;
  }, [completedSet]);

  const dailyCoachAction = useMemo(() => {
    if (dueCards.length > 0) {
      return {
        label: `🧠 第 1 步：清空今日 ${dueCards.length} 张到期复习 ▶`,
        run: () => switchTab('srs'),
      };
    }
    if (todayNewCount < vocabProgress.dailyGoal) {
      return {
        label: `📚 背今日新词（${todayNewCount}/${vocabProgress.dailyGoal} · ${activeTier}）▶`,
        run: () => {
          setVocabMode('study');
          switchTab('vocab');
        },
      };
    }
    if (nextTodoLessonIdx >= 0) {
      const ls = JP_ALL_LESSONS[nextTodoLessonIdx];
      return {
        label: `🧭 继续主线第 ${ls.num} 课：${ls.emoji} ▶`,
        run: () => {
          selectLesson(nextTodoLessonIdx);
          switchTab('course');
        },
      };
    }
    return {
      label: '🏙️ 今日达标！去日本真实场景开口实战 ▶',
      run: () => switchTab('scenes'),
    };
  }, [dueCards.length, todayNewCount, vocabProgress.dailyGoal, activeTier, nextTodoLessonIdx]);

  const levelFilterStrip = (
    <div className="jp-level-inline" role="group" aria-label="日语学习阶段筛选">
      {(['L1', 'L2', 'L3'] as JpLevel[]).map((lv) => (
        <button
          key={lv}
          type="button"
          className={`jp-lv-btn${level === lv ? ' on' : ''}`}
          onClick={() => switchLevel(lv)}
        >
          {JP_LEVEL_META[lv].label}
        </button>
      ))}
      <button
        type="button"
        className={`jp-lv-btn${level === 'ALL' ? ' on' : ''}`}
        onClick={() => switchLevel('ALL')}
      >
        🌐 全部
      </button>
    </div>
  );

  return (
    <div className="jp-root">
      {/* 顶部东京日语专属语音条 */}
      <div className="jp-voice-bar">
        <span className="jp-voice-badge">🗼 东京日语语音</span>
        <select
          className="jp-voice-select"
          aria-label="选择东京日语语音"
          value={voiceId}
          onChange={(e) => handleVoiceChange(e.target.value)}
        >
          {JP_VOICE_PRESETS.map((p) => (
            <option key={p.id} value={p.id}>
              {p.label}
            </option>
          ))}
        </select>
        <button
          type="button"
          className="jp-voice-test"
          onClick={() => sayJa('お疲れ様です。毎日少しずつ練習しましょう！')}
        >
          🔊 试听
        </button>
      </div>

      {/* 📍 今日学习闭环引导条（解决“打开不知道先学啥”） */}
      <div className="jp-daily-coach">
        <div className="jp-coach-stats">
          <span className="jp-coach-chip">
            🔥 {vocabProgress.streakDays > 0 ? `连续 ${vocabProgress.streakDays} 天` : '今日起步'}
          </span>
          <span className="jp-coach-chip">
            📚 今日新词 <b>{todayNewCount}</b>/{vocabProgress.dailyGoal}
          </span>
          <span className="jp-coach-chip">
            🧭 主线 <b>{completedLessons.length}</b>/{JP_ALL_LESSONS.length}
          </span>
          <span className="jp-coach-chip">
            🧠 待复习 <b>{dueCards.length}</b>
          </span>
          <button
            type="button"
            className={`jp-sync-pill st-${cloudStatus}`}
            title="点击立即与云端数据库双向同步（手机/平板/电脑进度一致）"
            onClick={() => void runCloudSync({ force: true })}
          >
            {cloudStatus === 'syncing'
              ? '☁️ 同步中…'
              : cloudStatus === 'synced'
                ? '☁️ 已云端同步'
                : cloudStatus === 'offline'
                  ? '📡 离线暂存'
                  : '💻 本地预览'}
          </button>
        </div>
        <button
          type="button"
          className="jp-coach-cta"
          onClick={dailyCoachAction.run}
        >
          {dailyCoachAction.label}
        </button>
      </div>

      {/* 7 大核心模式条：固定位置永不上下跳动 */}
      <div className="island-mode-bar jp-mode-bar" role="tablist" aria-label="爸爸日语模块切换">
        <button
          type="button"
          className={`imb-btn${tab === 'course' ? ' active' : ''}`}
          role="tab"
          aria-selected={tab === 'course'}
          onClick={() => switchTab('course')}
        >
          🧭 主线课
        </button>
        <button
          type="button"
          className={`imb-btn${tab === 'scenes' ? ' active' : ''}`}
          role="tab"
          aria-selected={tab === 'scenes'}
          onClick={() => switchTab('scenes')}
        >
          🏙️ 场景
        </button>
        <button
          type="button"
          className={`imb-btn${tab === 'vocab' ? ' active' : ''}`}
          role="tab"
          aria-selected={tab === 'vocab'}
          onClick={() => switchTab('vocab')}
        >
          📚 词汇
        </button>
        <button
          type="button"
          className={`imb-btn${tab === 'speak' ? ' active' : ''}`}
          role="tab"
          aria-selected={tab === 'speak'}
          onClick={() => switchTab('speak')}
        >
          🗣️ 回译
        </button>
        <button
          type="button"
          className={`imb-btn${tab === 'exam' ? ' active' : ''}`}
          role="tab"
          aria-selected={tab === 'exam'}
          onClick={() => switchTab('exam')}
        >
          🎯 提分
        </button>
        <button
          type="button"
          className={`imb-btn${tab === 'srs' ? ' active' : ''}`}
          role="tab"
          aria-selected={tab === 'srs'}
          onClick={() => switchTab('srs')}
        >
          🧠 复习({dueCards.length})
        </button>
        <button
          type="button"
          className={`imb-btn${tab === 'roadmap' ? ' active' : ''}`}
          role="tab"
          aria-selected={tab === 'roadmap'}
          onClick={() => switchTab('roadmap')}
        >
          🗺️ 罗盘
        </button>
        <button
          type="button"
          className={`imb-btn${tab === 'audioblog' ? ' active' : ''}`}
          role="tab"
          aria-selected={tab === 'audioblog'}
          onClick={() => switchTab('audioblog')}
        >
          🎧 听读博客
        </button>
        <button
          type="button"
          className={`imb-btn${tab === 'diary' ? ' active' : ''}`}
          role="tab"
          aria-selected={tab === 'diary'}
          onClick={() => switchTab('diary')}
        >
          ✍️ 日语日记
        </button>
      </div>

      {/* ===================== TAB 0: 48 课四阶段完整主线（N5-N4 → N3 → N2 → N1） ===================== */}
      {tab === 'course' && (
        <div className="panel-card jp-panel">
          <div className="jp-course-top">
            <div>
              <h2>🧭 48 课进阶主线（五十音 → N4 → N3 → N2 → N1）</h2>
              <p>
                每课 4 步闭环：<b>1 分钟积木 → 6 个本课词 → 逐词拆解对话 → 3 题验收</b>。
                {curStageMeta.desc}
              </p>
            </div>
            <div className="jp-course-top-meta">
              <span className="jp-course-progress-pill">
                📍 总进度 <b>{completedLessons.length}</b> / {JP_ALL_LESSONS.length} 课
              </span>
            </div>
          </div>

          {/* 三阶段切换（卡片内部，绝不让顶部主导航跳动） */}
          <div className="jp-stage-grid" role="tablist" aria-label="主线课程阶段">
            {COURSE_STAGES.map((st) => {
              const stLessons = JP_ALL_LESSONS.filter((l) => getLessonStage(l) === st.id);
              const stDone = stLessons.filter((l) => completedSet.has(l.id)).length;
              return (
                <button
                  key={st.id}
                  type="button"
                  role="tab"
                  aria-selected={courseStage === st.id}
                  className={`jp-stage-tab${courseStage === st.id ? ' on' : ''}`}
                  onClick={() => selectCourseStage(st.id)}
                >
                  <span className="jp-st-title">
                    {st.emoji} {st.label}
                  </span>
                  <span className="jp-st-meta">
                    {st.range} · 已通关 {stDone}/{stLessons.length}
                  </span>
                </button>
              );
            })}
          </div>

          {/* 当前阶段 12 课直达胶囊 */}
          <div className="jp-course-strip" role="navigation" aria-label="当前阶段课程目录">
            {stageLessons.map(({ lesson: ls, globalIdx }) => {
              const done = completedSet.has(ls.id);
              const active = globalIdx === courseIdx;
              return (
                <button
                  key={ls.id}
                  type="button"
                  className={`jp-lesson-pill${active ? ' on' : ''}${done ? ' done' : ''}`}
                  onClick={() => selectLesson(globalIdx)}
                >
                  <span className="jp-lp-num">
                    {done ? '✅' : ls.emoji} 第{ls.num}课
                  </span>
                </button>
              );
            })}
          </div>

          {/* 当前课程标题卡 + 4 步导航 */}
          <div className="jp-course-stage">
            <div className="jp-course-hero">
              <div className="jp-course-hero-badge">
                {curLesson.emoji} 第 {curLesson.num} 课 / 共 {JP_ALL_LESSONS.length} 课 ·{' '}
                {curStageMeta.label}
                {isLessonDone && <span className="jp-done-tag">✅ 已通关</span>}
              </div>
              <h3 className="jp-course-hero-title">{curLesson.title}</h3>
              <div className="jp-course-hero-sub">{curLesson.subtitle}</div>
            </div>

            <div className="jp-step-nav" role="tablist" aria-label="本课四步学习法">
              {(
                [
                  [1, '1️⃣ 语法积木'],
                  [2, '2️⃣ 本课 6 词'],
                  [3, '3️⃣ 拆解对话'],
                  [4, '4️⃣ 4 题验收'],
                ] as [CourseStep, string][]
              ).map(([s, label]) => (
                <button
                  key={s}
                  type="button"
                  className={`jp-step-btn${courseStep === s ? ' on' : ''}`}
                  role="tab"
                  aria-selected={courseStep === s}
                  onClick={() => {
                    stopAllSpeech();
                    setCoursePlayingIdx(-1);
                    setJlptPlayingIdx(-1);
                    setCourseStep(s);
                  }}
                >
                  {label}
                </button>
              ))}
            </div>

            {/* -------- Step 1: 1 分钟核心语法积木 -------- */}
            {courseStep === 1 && (
              <div className="jp-step-body">
                <div className="jp-formula-box">
                  <div className="jp-formula-label">🧩 本课唯一句型公式</div>
                  <div className="jp-formula-main">{curLesson.formula}</div>
                </div>

                <div className="jp-course-explain">{curLesson.grammarExplain}</div>

                {curLesson.usageNotes && curLesson.usageNotes.length > 0 && (
                  <div className="jp-enrich-box jp-enrich-usage">
                    <div className="jp-enrich-title">📌 接续规则与场景要点</div>
                    <ul className="jp-enrich-list">
                      {curLesson.usageNotes.map((note, idx) => (
                        <li key={idx}>{note}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {curLesson.commonMistakes && curLesson.commonMistakes.length > 0 && (
                  <div className="jp-enrich-box jp-enrich-mistake">
                    <div className="jp-enrich-title">⚠️ 高频易错对比（避坑指南）</div>
                    <ul className="jp-enrich-list">
                      {curLesson.commonMistakes.map((item, idx) => (
                        <li key={idx}>{item}</li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="jp-mini-ex-list">
                  <div className="jp-mini-ex-title">
                    🔊 {curLesson.miniExamples.length} 句核心例句（覆盖肯定/否定/变形，点一下听东京发音）：
                  </div>
                  {curLesson.miniExamples.map((ex, i) => (
                    <button
                      key={i}
                      type="button"
                      className="jp-mini-ex-btn"
                      onClick={() => sayJa(ex.jpRuby)}
                    >
                      <div className="jp-mini-ex-jp">
                        🔊 <RubyText text={ex.jpRuby} showFurigana={courseShowKana} />
                        {ex.tag && <span className="jp-ex-tag">{ex.tag}</span>}
                      </div>
                      <div className="jp-mini-ex-zh">{ex.zh}</div>
                    </button>
                  ))}
                </div>

                {curJlptPack && (
                  <div className="jp-jlpt-ex-box">
                    <div className="jp-jlpt-ex-head">
                      <span className="jp-jlpt-ex-title">
                        📝 {curJlptPack.jlptTag} 考场原貌例句（本课 {curJlptPack.examples.length} 句）
                      </span>
                      <div className="jp-line-tools">
                        {jlptPlayingIdx >= 0 ? (
                          <button
                            type="button"
                            className="jp-scaf-btn"
                            onClick={() => {
                              stopAllSpeech();
                              setJlptPlayingIdx(-1);
                            }}
                          >
                            ⏹️ 停止连播
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="jp-scaf-btn"
                            onClick={playAllJlptExamples}
                          >
                            🔊 连播全部 {curJlptPack.examples.length} 句
                          </button>
                        )}
                        <button
                          type="button"
                          className={`jp-scaf-btn${courseShowKana ? ' on' : ''}`}
                          onClick={() => setCourseShowKana((v) => !v)}
                        >
                          {courseShowKana ? '🅰️ 注音：开' : '漢 无注音'}
                        </button>
                      </div>
                    </div>
                    <div className="jp-jlpt-ex-list">
                      {(courseJlptExpanded
                        ? curJlptPack.examples
                        : curJlptPack.examples.slice(0, 3)
                      ).map((ex, i) => {
                        const jCardId = `course-jlpt-${curLesson.id}-${i}`;
                        const saved = srsIdSet.has(jCardId);
                        return (
                          <div
                            key={i}
                            className={`jp-jlpt-ex-card${jlptPlayingIdx === i ? ' playing' : ''}`}
                          >
                            <div className="jp-jlpt-ex-top">
                              <div className="jp-jlpt-tag-group">
                                <span className="jp-jlpt-tag">
                                  {curJlptPack.jlptTag} 例句 {i + 1}
                                </span>
                                <span
                                  className={`jp-jlpt-tier-pill ${ex.tier === 'basic' ? 'basic' : 'exam'}`}
                                >
                                  {ex.tier === 'basic' ? '🌱 入门巩固' : '🎯 考级进阶'}
                                </span>
                              </div>
                              <div className="jp-line-tools">
                                <button
                                  type="button"
                                  className="jp-tool-btn"
                                  onClick={() => sayJa(ex.jpRuby)}
                                >
                                  🔊 朗读
                                </button>
                                <button
                                  type="button"
                                  className={`jp-tool-btn save${saved ? ' saved' : ''}`}
                                  onClick={() =>
                                    toggleSaveSrs({
                                      id: jCardId,
                                      level: curLessonSrsLevel,
                                      kind: 'grammar',
                                      jpRuby: ex.jpRuby,
                                      zh: ex.zh,
                                      note: `${curJlptPack.jlptTag} 考点：${ex.point}`,
                                    })
                                  }
                                >
                                  {saved ? '✅ 已入复习' : '⭐ 收入复习'}
                                </button>
                              </div>
                            </div>
                            <button
                              type="button"
                              className="jp-jlpt-ex-jp"
                              onClick={() => sayJa(ex.jpRuby)}
                            >
                              <RubyText text={ex.jpRuby} showFurigana={courseShowKana} />
                            </button>
                            <div className="jp-mini-ex-zh">{ex.zh}</div>
                            {ex.vocab && ex.vocab.length > 0 && (
                              <div className="jp-jlpt-gloss-row">
                                <span className="jp-jlpt-gloss-lab">🔍 句中词：</span>
                                {ex.vocab.map((gv, gi) => {
                                  const gCardId = `jlpt-gv-${gv.jp}`;
                                  const gSaved = srsIdSet.has(gCardId);
                                  return (
                                    <span key={`${gv.jp}-${gi}`} className="jp-jlpt-gloss-chip">
                                      <button
                                        type="button"
                                        className="jp-gloss-say"
                                        onClick={() => sayJa(gv.jp)}
                                      >
                                        🔊 <b>{gv.jp}</b>
                                        {gv.kana !== gv.jp && <small>（{gv.kana}）</small>}
                                        <span>{gv.zh}</span>
                                      </button>
                                      <button
                                        type="button"
                                        className={`jp-gloss-add${gSaved ? ' on' : ''}`}
                                        title={gSaved ? '已加入复习本' : '加入 🧠 复习本'}
                                        onClick={() =>
                                          toggleSaveSrs({
                                            id: gCardId,
                                            level: curLessonSrsLevel,
                                            kind: 'kanji',
                                            jpRuby:
                                              gv.kana !== gv.jp ? `{${gv.jp}|${gv.kana}}` : gv.jp,
                                            zh: `${gv.zh}（${curJlptPack.jlptTag} 主线拓展词）`,
                                            note: `出自第 ${curLesson.num} 课例句：${stripRuby(ex.jpRuby)}`,
                                          })
                                        }
                                      >
                                        {gSaved ? '✓' : '+🧠'}
                                      </button>
                                    </span>
                                  );
                                })}
                              </div>
                            )}
                            <div className="jp-jlpt-point">🎯 考点：{ex.point}</div>
                          </div>
                        );
                      })}
                    </div>
                    {curJlptPack.examples.length > 3 && (
                      <button
                        type="button"
                        className="jp-jlpt-expand-btn"
                        onClick={() => setCourseJlptExpanded((v) => !v)}
                      >
                        {courseJlptExpanded
                          ? '▲ 收起至前 3 句'
                          : `📖 展开更多 ${curJlptPack.examples.length - 3} 句 JLPT 考场例句（共 ${curJlptPack.examples.length} 句）`}
                      </button>
                    )}
                  </div>
                )}

                <div className="jp-step-footer">
                  <button
                    type="button"
                    className="btn primary"
                    onClick={() => setCourseStep(2)}
                  >
                    懂了！去记本课 6 个词 ▶
                  </button>
                </div>
              </div>
            )}

            {/* -------- Step 2: 本课核心词 + 配套 JLPT 扩充词 + 词汇互动考 -------- */}
            {courseStep === 2 && (
              <div className="jp-step-body">
                {courseWordDrillOpen ? (
                  <JpVocabDrill
                    title={`第 ${curLesson.num} 课词汇互动考（核心 ${curLesson.words.length} 词 + ${coursePairedMeta.tier} 配套词）`}
                    words={courseDrillWords}
                    distractorPool={coursePairedDistractors}
                    sayJa={sayJa}
                    onWordResult={handleDrillWordResult}
                    onExit={() => setCourseWordDrillOpen(false)}
                    exitLabel="← 返回本课词汇"
                  />
                ) : (
                  <>
                    <div className="jp-step-tip">
                      💡 <b>主线 36 课打语法骨架 + 6,361 考级大词库补词汇量</b>：先点熟下面 6 个本课必会词，再刷配套的{' '}
                      <b>{coursePairedMeta.tier} 20 词单元</b> 与互动小考，考 JLPT 更有底气！
                    </div>

                    <div className="jp-cw-drill-banner">
                      <div>
                        <div className="jp-cw-drill-t">🎯 词语互动考试（日→中 / 中→日 / 读音 / 听音盲选）</div>
                        <div className="jp-cw-drill-s">
                          用本课 {curLesson.words.length} 个核心词 + {coursePairedWords.length} 个 {coursePairedMeta.tier} 配套词反复刷题，错题自动云端入复习本
                        </div>
                      </div>
                      <button
                        type="button"
                        className="btn primary sm"
                        onClick={() => setCourseWordDrillOpen(true)}
                      >
                        🎯 马上刷词考
                      </button>
                    </div>

                    <div className="jp-course-words">
                      {curLesson.words.map((w, i) => (
                        <button
                          key={i}
                          type="button"
                          className="jp-cw-card"
                          onClick={() => sayJa(cleanSpeechWord(w.kana || w.jp))}
                        >
                          <div className="jp-cw-top">
                            <span className="jp-cw-jp">{w.jp}</span>
                            <span className="jp-cw-spk">🔊</span>
                          </div>
                          {w.kana !== w.jp && <div className="jp-cw-kana">{w.kana}</div>}
                          <div className="jp-cw-zh">{w.zh}</div>
                          {w.hint && <div className="jp-cw-hint">{w.hint}</div>}
                        </button>
                      ))}
                    </div>

                    {/* 本课自动挂接的 JLPT 20 词配套单元 */}
                    {coursePairedWords.length > 0 && (
                      <div className="jp-paired-box">
                        <div className="jp-paired-head">
                          <div>
                            <div className="jp-paired-title">
                              📚 本课配套 {coursePairedMeta.tier} 考级扩充词（Unit {coursePairedMeta.unitIdx + 1} · {coursePairedWords.length} 词）
                            </div>
                            <div className="jp-paired-sub">
                              全库共 9,220 词（N5 530 + N4 1,467 + N3 1,980 + N2 2,380 + N1 2,863 · 已累计学 {totalVocabLearned} 词）
                            </div>
                          </div>
                          <div className="jp-line-tools">
                            <button
                              type="button"
                              className="jp-tool-btn"
                              onClick={() => {
                                updateTier(coursePairedMeta.tier);
                                updateUnit(coursePairedMeta.unitIdx);
                                setVocabMode('quiz');
                                switchTab('vocab');
                              }}
                            >
                              📖 去大词库考
                            </button>
                          </div>
                        </div>

                        <div className="jp-paired-grid">
                          {(coursePairedExpanded
                            ? coursePairedWords
                            : coursePairedWords.slice(0, 8)
                          ).map((v) => {
                            const learned = Boolean(vocabProgress.learned[v.id]);
                            const inSrs = srsIdSet.has(v.id);
                            return (
                              <div
                                key={v.id}
                                className={`jp-paired-card${learned ? ' learned' : ''}`}
                              >
                                <button
                                  type="button"
                                  className="jp-paired-say"
                                  onClick={() => {
                                    sayJa(cleanSpeechWord(v.reading || v.word));
                                    setVocabProgress((prev) => recordWordStudy(prev, v, 'good'));
                                  }}
                                >
                                  <div className="jp-paired-w">
                                    <b>{v.word}</b>
                                    <span>🔊</span>
                                  </div>
                                  <div className="jp-paired-r">
                                    {v.reading}
                                    {v.accent ? ` ${v.accent}` : ''}
                                  </div>
                                  <div className="jp-paired-z">{v.zh}</div>
                                </button>
                                <button
                                  type="button"
                                  className={`jp-paired-srs${inSrs ? ' on' : ''}`}
                                  onClick={() => toggleSaveSrs(vocabToSrsInput(v))}
                                >
                                  {inSrs ? '✅ 已入复习' : '+🧠 复习'}
                                </button>
                              </div>
                            );
                          })}
                        </div>

                        {coursePairedWords.length > 8 && (
                          <button
                            type="button"
                            className="jp-jlpt-expand-btn"
                            onClick={() => setCoursePairedExpanded((v) => !v)}
                          >
                            {coursePairedExpanded
                              ? '▲ 收起配套词'
                              : `📖 展开全部 ${coursePairedWords.length} 个本课配套 ${coursePairedMeta.tier} 词`}
                          </button>
                        )}
                      </div>
                    )}

                    <div className="jp-step-footer">
                      <button
                        type="button"
                        className="btn ghost"
                        onClick={() => setCourseStep(1)}
                      >
                        ◀ 回看积木
                      </button>
                      <button
                        type="button"
                        className="btn primary"
                        onClick={() => setCourseStep(3)}
                      >
                        混熟了！看逐词拆解对话 ▶
                      </button>
                    </div>
                  </>
                )}
              </div>
            )}

            {/* -------- Step 3: 逐词彩色拆解对话 -------- */}
            {courseStep === 3 && (
              <div className="jp-step-body">
                <div className="jp-chunk-toolbar">
                  <div className="jp-chunk-toolbar-left">
                    {coursePlayingIdx >= 0 ? (
                      <button
                        type="button"
                        className="btn ghost sm"
                        onClick={() => {
                          stopAllSpeech();
                          setCoursePlayingIdx(-1);
                        }}
                      >
                        ⏹️ 停止连播
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="btn primary sm"
                        onClick={playCourseDialogue}
                      >
                        🔊 整段听一遍
                      </button>
                    )}
                    <button
                      type="button"
                      className={`jp-scaf-btn${courseShowKana ? ' on' : ''}`}
                      onClick={() => setCourseShowKana((v) => !v)}
                    >
                      {courseShowKana ? '🅰️ 显示假名：开' : '漢 隐藏假名'}
                    </button>
                    <button
                      type="button"
                      className={`jp-scaf-btn${courseRoleplay ? ' on' : ''}`}
                      onClick={() => {
                        setCourseRoleplay((v) => !v);
                        setRoleplayRevealed({});
                      }}
                    >
                      {courseRoleplay ? '🎭 角色扮演：遮盖我方台词' : '🎭 角色扮演：关'}
                    </button>
                  </div>
                </div>

                {/* 词性配色图例 */}
                <div className="jp-role-legend" aria-label="词性色块说明">
                  {CHUNK_ROLE_ORDER.map((r) => (
                    <span key={r} className={`jp-legend-dot role-${r}`}>
                      {CHUNK_ROLE_LABEL[r]}
                    </span>
                  ))}
                </div>

                <div className="jp-course-dialogue">
                  {curLesson.dialogue.map((sent, sIdx) => {
                    const cardId = `course-${curLesson.id}-${sIdx}`;
                    const saved = srsIdSet.has(cardId);
                    return (
                      <div
                        key={sIdx}
                        className={`jp-cd-card${coursePlayingIdx === sIdx ? ' playing' : ''}`}
                      >
                        <div className="jp-line-head">
                          <span className="jp-speaker">{sent.speaker}</span>
                          <div className="jp-line-tools">
                            <button
                              type="button"
                              className="jp-tool-btn"
                              onClick={() => sayJa(sent.jpPlain)}
                            >
                              🔊 听整句
                            </button>
                            <button
                              type="button"
                              className={`jp-tool-btn save${saved ? ' saved' : ''}`}
                              onClick={() =>
                                toggleSaveSrs({
                                  id: cardId,
                                  level: curLessonSrsLevel,
                                  kind: 'sentence',
                                  jpRuby: sent.jpRuby,
                                  zh: sent.zh,
                                  note: `主线第 ${curLesson.num} 课：${curLesson.formula}`,
                                })
                              }
                            >
                              {saved ? '✅ 已入复习' : '⭐ 收入复习'}
                            </button>
                          </div>
                        </div>

                        {courseRoleplay && sent.speaker === '我' && !roleplayRevealed[cardId] ? (
                          <div className="jp-roleplay-cover">
                            <div className="jp-cd-zh">🗣️ 轮到你开口说：{sent.zh}</div>
                            <button
                              type="button"
                              className="btn primary sm"
                              onClick={() => {
                                setRoleplayRevealed((prev) => ({ ...prev, [cardId]: true }));
                                sayJa(sent.jpPlain);
                              }}
                            >
                              👀 揭晓我的台词 & 听原声
                            </button>
                          </div>
                        ) : (
                          <>
                            <div className="jp-chunk-list">
                              {sent.chunks.map((ch, cIdx) => (
                                <button
                                  key={cIdx}
                                  type="button"
                                  className={`jp-chunk role-${ch.role}`}
                                  onClick={() => sayJa(ch.jp)}
                                  title={`点击听「${ch.jp}」发音（${CHUNK_ROLE_LABEL[ch.role]}）`}
                                >
                                  {courseShowKana && ch.kana && (
                                    <span className="jp-chunk-kana">{ch.kana}</span>
                                  )}
                                  <span className="jp-chunk-jp">{ch.jp}</span>
                                  <span className="jp-chunk-zh">{ch.zh}</span>
                                </button>
                              ))}
                            </div>

                            <div className="jp-cd-zh">💬 {sent.zh}</div>
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>

                <div className="jp-chunk-hint">
                  👆 点击任意彩色小块听单词读音，再点「🔊 听整句」把它们串起来跟读 2 遍！
                </div>

                <div className="jp-step-footer">
                  <button
                    type="button"
                    className="btn ghost"
                    onClick={() => setCourseStep(2)}
                  >
                    ◀ 回看 6 词
                  </button>
                  <button
                    type="button"
                    className="btn primary"
                    onClick={() => setCourseStep(4)}
                  >
                    读顺了！去做 {curLessonChecks.length} 题通关验收 ▶
                  </button>
                </div>
              </div>
            )}

            {/* -------- Step 4: 3 基础题 + 1 道 JLPT 仿真压轴题 -------- */}
            {courseStep === 4 && (
              <div className="jp-step-body">
                <div className="jp-step-tip">
                  ✅ 回答完下面 {curLessonChecks.length} 题（含 1 道 <b>{curJlptPack?.jlptTag || 'JLPT'} 仿真压轴题</b>，答对 {passNeedCount} 题及以上）即通关第 {curLesson.num} 课！
                </div>

                <div className="jp-checks-list">
                  {curLessonChecks.map((ck, qIdx) => {
                    const picked = courseAnswers[qIdx];
                    const opts = lessonCheckOptions[qIdx] || ck.options;
                    const isJlptQ = Boolean(ck.jlptKind);
                    return (
                      <div
                        key={qIdx}
                        className={`jp-check-card${isJlptQ ? ' is-jlpt' : ''}`}
                      >
                        <div className="jp-check-q">
                          <span className={`jp-check-num${isJlptQ ? ' jlpt' : ''}`}>
                            {isJlptQ ? `🏆 ${ck.jlptKind}` : `Q${qIdx + 1}`}
                          </span>
                          <span>
                            <RubyText text={ck.prompt} showFurigana={courseShowKana} />
                          </span>
                        </div>
                        {ck.zhHint && <div className="jp-check-zh-hint">💡 {ck.zhHint}</div>}
                        {ck.audioJa && (
                          <button
                            type="button"
                            className="btn ghost sm jp-check-audio"
                            onClick={() => sayJa(ck.audioJa || '')}
                          >
                            🔊 播放这句日语听力
                          </button>
                        )}
                        <div className="jp-check-opts">
                          {opts.map((opt) => {
                            let cls = 'jp-check-opt';
                            if (picked !== undefined) {
                              if (opt === ck.ans) cls += ' ok';
                              else if (opt === picked) cls += ' bad';
                            }
                            return (
                              <button
                                key={opt}
                                type="button"
                                className={cls}
                                onClick={() => handleChooseCourseCheck(qIdx, opt)}
                              >
                                {opt}
                              </button>
                            );
                          })}
                        </div>
                        {picked !== undefined && (
                          <div className={`jp-check-fb${picked === ck.ans ? ' ok' : ' bad'}`}>
                            <b>
                              {picked === ck.ans
                                ? '✅ 答对了！'
                                : `❌ 正确答案：${ck.ans}${isJlptQ ? '（已自动收入 🧠 复习本）' : ''}`}
                            </b>
                            <span>{ck.explain}</span>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {allChecksAnswered && (
                  <div className="jp-lesson-done-box">
                    <div className="jp-done-emoji">
                      {courseCorrectCount >= passNeedCount ? '🎉' : '💪'}
                    </div>
                    <h4>
                      {courseCorrectCount >= passNeedCount
                        ? `恭喜通关第 ${curLesson.num} 课！（答对 ${courseCorrectCount} / ${curLessonChecks.length} 题）`
                        : `本次答对 ${courseCorrectCount} / ${curLessonChecks.length} 题，答对 ${passNeedCount} 题以上即可通关！`}
                    </h4>
                    <p>{curLesson.nextTip}</p>

                    <div className="jp-done-actions">
                      <button
                        type="button"
                        className="btn ghost sm"
                        onClick={() => handleImportLessonToSrs(curLesson)}
                      >
                        {courseSavedBanner
                          ? '✅ 本课 3 句已收入复习库'
                          : '⭐ 将本课 3 句一键收入 🧠 复习'}
                      </button>

                      {courseCorrectCount < passNeedCount && (
                        <button
                          type="button"
                          className="btn ghost sm"
                          onClick={() => setCourseAnswers({})}
                        >
                          🔄 重做这 {curLessonChecks.length} 题
                        </button>
                      )}

                      {courseIdx < JP_ALL_LESSONS.length - 1 ? (
                        <button
                          type="button"
                          className="btn primary"
                          onClick={() => selectLesson(courseIdx + 1)}
                        >
                          进入第 {curLesson.num + 1} 课：{JP_ALL_LESSONS[courseIdx + 1].emoji} ▶
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="btn primary"
                          onClick={() => {
                            switchLevel('L3');
                            switchTab('exam');
                          }}
                        >
                          👑 48 课全通关（N5→N1）！去 🎯 考级提分实战 ▶
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {!allChecksAnswered && (
                  <div className="jp-step-footer">
                    <button
                      type="button"
                      className="btn ghost"
                      onClick={() => setCourseStep(3)}
                    >
                      ◀ 回看拆解对话
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ===================== TAB 1: 日本真实场景句矿 ===================== */}
      {tab === 'scenes' && (
        <div className="panel-card jp-panel">
          <div className="jp-head">
            <h2>🏙️ 日本生活 & 职场场景句矿</h2>
            <p>
              {level === 'ALL'
                ? '覆盖 N5 起步 → N3 进阶 → N2 冲刺 → N1 巅峰全部 15 个在日高频场景，支持假名开关、双语体对照与盲听。'
                : JP_LEVEL_META[level].desc}
            </p>
          </div>

          {levelFilterStrip}

          <div className="jp-scene-chips">
            {filteredScenes.map((s) => (
              <button
                key={s.id}
                type="button"
                className={`jp-scene-chip${s.id === curScene.id ? ' on' : ''}`}
                onClick={() => {
                  stopAllSpeech();
                  setPlayingLine(-1);
                  setRevealedBlindIdx(-1);
                  setSceneId(s.id);
                }}
              >
                <span>{s.emoji}</span>
                <span>{s.title}</span>
                <span className={`jp-lv-dot ${s.level}`}>{s.level}</span>
              </button>
            ))}
          </div>

          <div className="jp-stage">
            <div className="jp-stage-top">
              <div>
                <div className="jp-stage-title">
                  {curScene.emoji} {curScene.title}
                  <span className={`jp-badge ${curScene.level}`}>{JP_LEVEL_META[curScene.level].short}</span>
                </div>
                <div className="jp-stage-jp">
                  <RubyText text={curScene.jpTitle} showFurigana={scaffold === 'furigana'} />
                </div>
                <div className="jp-stage-desc">{curScene.summary}</div>
              </div>

              <div className="jp-stage-actions">
                {playingLine >= 0 ? (
                  <button
                    type="button"
                    className="btn ghost sm"
                    onClick={() => {
                      stopAllSpeech();
                      setPlayingLine(-1);
                    }}
                  >
                    ⏹️ 停止连播
                  </button>
                ) : (
                  <button type="button" className="btn primary sm" onClick={playFullScene}>
                    🔊 整段连播
                  </button>
                )}
              </div>
            </div>

            <div className="jp-scaffold-row">
              <span className="jp-mini-label">脚手架：</span>
              {(
                [
                  ['furigana', '🅰️ 汉字带假名'],
                  ['plain', '漢 隐藏假名'],
                  ['blind', '🎧 纯盲听练耳'],
                ] as [ScaffoldMode, string][]
              ).map(([m, label]) => (
                <button
                  key={m}
                  type="button"
                  className={`jp-scaf-btn${scaffold === m ? ' on' : ''}`}
                  onClick={() => {
                    setScaffold(m);
                    setRevealedBlindIdx(-1);
                  }}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="jp-tags-row">
              {curScene.tags.map((tg, i) => (
                <span key={i} className="jp-key-tag">
                  📌 <RubyText text={tg} showFurigana={scaffold !== 'plain'} />
                </span>
              ))}
            </div>

            <div className="jp-lines">
              {curScene.lines.map((ln, idx) => {
                const lineCardId = `sc-${curScene.id}-${idx}`;
                const saved = srsIdSet.has(lineCardId);
                const isBlindHidden = scaffold === 'blind' && revealedBlindIdx !== idx;
                return (
                  <div
                    key={idx}
                    className={`jp-line ${ln.side}${playingLine === idx ? ' playing' : ''}`}
                  >
                    <div className="jp-line-head">
                      <span className="jp-speaker">{ln.speaker}</span>
                      <div className="jp-line-tools">
                        <button
                          type="button"
                          className="jp-tool-btn"
                          onClick={() => sayJa(ln.jpRuby)}
                        >
                          🔊 朗读
                        </button>
                        {scaffold === 'blind' && (
                          <button
                            type="button"
                            className="jp-tool-btn"
                            onClick={() =>
                              setRevealedBlindIdx((cur) => (cur === idx ? -1 : idx))
                            }
                          >
                            {isBlindHidden ? '👀 看原文' : '🙈 遮住'}
                          </button>
                        )}
                        <button
                          type="button"
                          className={`jp-tool-btn save${saved ? ' saved' : ''}`}
                          onClick={() =>
                            toggleSaveSrs({
                              id: lineCardId,
                              level: curScene.level,
                              kind: 'sentence',
                              jpRuby: ln.jpRuby,
                              zh: ln.zh,
                              note: ln.tip,
                              altRegister: ln.altRuby,
                            })
                          }
                        >
                          {saved ? '✅ 已入句矿' : '⭐ 收入复习'}
                        </button>
                      </div>
                    </div>

                    {isBlindHidden ? (
                      <button
                        type="button"
                        className="jp-blind-mask"
                        onClick={() => {
                          sayJa(ln.jpRuby);
                        }}
                      >
                        🎧 点击盲听这一句（听完点右上角「👀 看原文」核对）
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          className="jp-line-text"
                          onClick={() => sayJa(ln.jpRuby)}
                        >
                          <RubyText text={ln.jpRuby} showFurigana={scaffold === 'furigana'} />
                        </button>
                        <div className="jp-line-zh">{ln.zh}</div>
                        {ln.altRuby && (
                          <div className="jp-line-alt">
                            <span className="jp-alt-tag">{ln.altLabel || '口语替换'}</span>
                            <button
                              type="button"
                              className="jp-alt-play"
                              onClick={() => sayJa(ln.altRuby!)}
                            >
                              🔊 <RubyText text={ln.altRuby} showFurigana={scaffold === 'furigana'} />
                            </button>
                          </div>
                        )}
                        {ln.tip && <div className="jp-line-tip">💡 {ln.tip}</div>}
                      </>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="jp-nav-row">
              <button
                type="button"
                className="btn ghost"
                onClick={() => {
                  stopAllSpeech();
                  setPlayingLine(-1);
                  const prev = filteredScenes[(curScenePos - 1 + filteredScenes.length) % filteredScenes.length];
                  if (prev) setSceneId(prev.id);
                }}
              >
                ◀ 上一场景
              </button>
              <span className="jp-nav-pos">
                {curScenePos + 1} / {filteredScenes.length}
              </span>
              <button
                type="button"
                className="btn primary"
                onClick={() => {
                  stopAllSpeech();
                  setPlayingLine(-1);
                  const next = filteredScenes[(curScenePos + 1) % filteredScenes.length];
                  if (next) setSceneId(next.id);
                }}
              >
                下一场景 ▶
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===================== TAB 2: JLPT N5-N1 全量分级词库（9,220 词 + 每日背词闭环） ===================== */}
      {tab === 'vocab' && (
        <div className="panel-card jp-panel">
          <div className="jp-head">
            <h2>📚 JLPT N5 → N1 分级核心词库（共 9,220 词）</h2>
            <p>
              内置完整 <b>N5(530) / N4(1,467) / N3(1,980) / N2(2,380) / N1(2,863)</b> 带音调分级词库，按中国人最容易卡壳的动词/副词/外来语优先排序，自动断点记忆并同步到艾宾浩斯复习。
            </p>
          </div>

          {/* 五级 JLPT 真实等级切换 */}
          <div className="jp-tier-grid" role="tablist" aria-label="JLPT 词汇等级">
            {JLPT_TIERS.map((t) => (
              <button
                key={t.tier}
                type="button"
                role="tab"
                aria-selected={activeTier === t.tier}
                className={`jp-tier-btn${activeTier === t.tier ? ' on' : ''}`}
                onClick={() => updateTier(t.tier)}
              >
                <span className="jp-tier-main">
                  {t.emoji} {t.label}
                </span>
                <span className="jp-tier-cnt">{t.approxCount} 词</span>
              </button>
            ))}
          </div>

          {/* 今日背词目标 + 本级进度条 */}
          <div className="jp-vocab-dash">
            <div className="jp-vd-row">
              <span className="jp-vd-title">
                📅 今日新词：<b>{todayNewCount}</b> / {vocabProgress.dailyGoal}
                {todayNewCount >= vocabProgress.dailyGoal && ' 🎉 已达标'}
              </span>
              <div className="jp-vd-goals" role="group" aria-label="每日新词目标">
                {[10, 15, 20, 30].map((g) => (
                  <button
                    key={g}
                    type="button"
                    className={`jp-goal-pill${vocabProgress.dailyGoal === g ? ' on' : ''}`}
                    onClick={() => updateDailyGoal(g)}
                  >
                    {g}词/天
                  </button>
                ))}
              </div>
            </div>
            <div className="jp-vd-bar">
              <div
                className="jp-vd-fill"
                style={{
                  width: `${Math.min(100, Math.round((todayNewCount / Math.max(1, vocabProgress.dailyGoal)) * 100))}%`,
                }}
              />
            </div>
            <div className="jp-vd-sub">
              <span>
                {activeTier} 进度：已学 <b>{tierStats.learned}</b> / {tierStats.total}（已掌握{' '}
                <b>{tierStats.mastered}</b>）
              </span>
              <span>全库累计已学：{totalVocabLearned} 词</span>
            </div>
          </div>

          {/* 5 种背词模式 */}
          <div className="jp-exam-tabs">
            {(
              [
                ['study', '⚡ 每日新词'],
                ['unit', '🧩 单元词表'],
                ['alltable', '📖 全词表总览'],
                ['quiz', '🎯 词汇互动考'],
                ['search', '🔎 全库查词'],
              ] as [VocabMode, string][]
            ).map(([m, label]) => (
              <button
                key={m}
                type="button"
                className={`jp-scaf-btn${vocabMode === m ? ' on' : ''}`}
                onClick={() => {
                  stopAllSpeech();
                  setVocabMode(m);
                  setVocabFlipped(false);
                }}
              >
                {label}
              </button>
            ))}
          </div>

          {/* 词类筛选 + 单元直达（查词/全词表模式外显示） */}
          {vocabMode !== 'search' && vocabMode !== 'alltable' && (
            <>
              <div className="jp-scene-chips">
                {VOCAB_CAT_META.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    className={`jp-scene-chip${vocabCat === c.id ? ' on' : ''}`}
                    onClick={() => {
                      setVocabCat(c.id);
                      updateUnit(0);
                    }}
                  >
                    {c.label}
                  </button>
                ))}
              </div>

              <div className="jp-unit-bar">
                <button
                  type="button"
                  className="jp-tool-btn"
                  disabled={safeUnit <= 0}
                  onClick={() => updateUnit(safeUnit - 1)}
                >
                  ◀ 上一单元
                </button>
                <select
                  className="jp-unit-select"
                  aria-label="选择学习单元"
                  value={safeUnit}
                  onChange={(e) => updateUnit(Number(e.target.value))}
                >
                  {Array.from({ length: totalUnits }, (_, idx) => {
                    const start = idx * UNIT_SIZE + 1;
                    const end = Math.min(vocabFilteredByCat.length, (idx + 1) * UNIT_SIZE);
                    const slice = vocabFilteredByCat.slice(idx * UNIT_SIZE, (idx + 1) * UNIT_SIZE);
                    const doneCnt = slice.filter((w) => vocabProgress.learned[w.id]).length;
                    return (
                      <option key={idx} value={idx}>
                        Unit {idx + 1}（第 {start}–{end} 词 · 已学 {doneCnt}/{slice.length}）
                      </option>
                    );
                  })}
                </select>
                <button
                  type="button"
                  className="jp-tool-btn"
                  disabled={safeUnit >= totalUnits - 1}
                  onClick={() => updateUnit(safeUnit + 1)}
                >
                  下一单元 ▶
                </button>
              </div>
            </>
          )}

          {vocabLoading && (
            <div className="jp-vocab-loading">⏳ 正在加载 {activeTier} 分级词库…</div>
          )}
          {vocabError && <div className="jp-vocab-loading">⚠️ {vocabError}</div>}

          {/* 2A: 每日新词背诵（断点接续 + SM-2 同步） */}
          {!vocabLoading && !vocabError && vocabMode === 'study' && curVocab && (
            <>
              <div className="jp-speak-meta">
                <span className="jp-badge-soft">
                  {curVocab.jlpt} · Unit {safeUnit + 1} · {curVocab.pos}
                  {curVocab.accent ? ` ${curVocab.accent}` : ''}
                </span>
                <button
                  type="button"
                  className="jp-scaf-btn"
                  onClick={() => setVocabShowFrontKana((v) => !v)}
                >
                  {vocabShowFrontKana ? '🅰️ 正面显示读音' : '漢 正面隐藏读音'}
                </button>
                <span className="jp-count-txt">
                  本批待背 {studyQueue.length} 词
                </span>
              </div>

              <div className="jp-flashcard">
                <div className="jp-vocab-hero">
                  <button
                    type="button"
                    className="jp-vocab-word-btn"
                    onClick={() => sayJa(cleanSpeechWord(curVocab.reading || curVocab.word))}
                  >
                    <span className="jp-vocab-word">
                      {curVocab.word}
                      {curVocab.accent && <span className="jp-accent-tag">{curVocab.accent}</span>}
                    </span>
                    {vocabShowFrontKana && curVocab.word !== curVocab.reading && (
                      <span className="jp-vocab-kana">{curVocab.reading}</span>
                    )}
                    <span className="jp-vocab-audio-hint">🔊 点击听东京发音</span>
                  </button>
                </div>

                {!vocabFlipped ? (
                  <div className="jp-fc-cover">
                    <p>先回想读音、中文意思和词性，再翻面核对！</p>
                    <button
                      type="button"
                      className="btn primary"
                      onClick={() => {
                        setVocabFlipped(true);
                        const wordSpoken = cleanSpeechWord(curVocab.reading || curVocab.word);
                        const speakTarget = curVocab.exampleRuby
                          ? `${wordSpoken}。${stripRuby(curVocab.exampleRuby)}`
                          : wordSpoken;
                        sayJa(speakTarget);
                      }}
                    >
                      👀 翻面看释义{curVocab.exampleRuby ? ' & 听例句' : ''}
                    </button>
                  </div>
                ) : (
                  <div className="jp-fc-answer">
                    <div className="jp-vocab-zh-big">
                      {curVocab.zh}
                      {curVocab.word !== curVocab.reading && (
                        <span className="jp-vocab-kana-inline">（{curVocab.reading}）</span>
                      )}
                    </div>
                    {curVocab.tip && <div className="jp-line-tip">💡 {curVocab.tip}</div>}
                    {curVocab.exampleRuby && (
                      <button
                        type="button"
                        className="jp-explain-ex"
                        onClick={() => sayJa(curVocab.exampleRuby!)}
                      >
                        🔊 <RubyText text={curVocab.exampleRuby} showFurigana />
                        {curVocab.exampleZh && <span>{curVocab.exampleZh}</span>}
                      </button>
                    )}

                    <div className="jp-rate-prompt">
                      点选掌握度（自动记入今日打卡 + 🧠 艾宾浩斯复习队列）
                    </div>
                    <div className="jp-rate-row">
                      <button
                        type="button"
                        className="jp-rate-btn again"
                        onClick={() => handleRateVocab('again')}
                      >
                        😵 忘了
                        <small>今天再刷</small>
                      </button>
                      <button
                        type="button"
                        className="jp-rate-btn hard"
                        onClick={() => handleRateVocab('hard')}
                      >
                        🤔 模糊
                        <small>1～2天</small>
                      </button>
                      <button
                        type="button"
                        className="jp-rate-btn good"
                        onClick={() => handleRateVocab('good')}
                      >
                        😎 秒懂
                        <small>3～7天</small>
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <div className="jp-nav-row">
                <button
                  type="button"
                  className="btn ghost"
                  onClick={() => {
                    stopAllSpeech();
                    setVocabFlipped(false);
                    setVocabCardOffset((i) => (i - 1 + studyQueue.length) % studyQueue.length);
                  }}
                >
                  ◀ 上一词
                </button>
                <button
                  type="button"
                  className="btn ghost"
                  onClick={() => {
                    stopAllSpeech();
                    setVocabFlipped(false);
                    setVocabCardOffset((i) => (i + 1) % studyQueue.length);
                  }}
                >
                  跳过下一词 ▶
                </button>
              </div>
            </>
          )}

          {/* 2B: 单元词表速览（每页 20 词，带掌握状态） */}
          {!vocabLoading && !vocabError && vocabMode === 'unit' && (
            <div className="jp-vocab-list">
              <div className="jp-unit-summary">
                <span>
                  本单元共 <b>{currentUnitWords.length}</b> 词，点击任意词听东京读音
                </span>
                <button
                  type="button"
                  className="btn primary sm"
                  onClick={() => {
                    setVocabCardOffset(0);
                    setVocabFlipped(false);
                    setVocabMode('study');
                  }}
                >
                  ⚡ 背本单元闪卡
                </button>
              </div>
              {currentUnitWords.map((v) => {
                const saved = srsIdSet.has(v.id);
                const statusRec = vocabProgress.learned[v.id];
                return (
                  <div key={v.id} className="jp-vocab-row">
                    <div className="jp-vocab-row-head">
                      <button
                        type="button"
                        className="jp-vocab-row-word"
                        onClick={() => sayJa(cleanSpeechWord(v.reading || v.word))}
                      >
                        🔊 <strong>{v.word}</strong>
                        {v.accent && <span className="jp-vr-acc">{v.accent}</span>}
                        {v.word !== v.reading && <span className="jp-vr-kana">（{v.reading}）</span>}
                        <span className={`jp-badge ${jlptToJpLevel(v.jlpt)}`}>{v.pos}</span>
                      </button>
                      <div className="jp-line-tools">
                        {statusRec && (
                          <span className={`jp-status-dot ${statusRec.status}`}>
                            {statusRec.status === 'mastered' ? '✅ 已掌' : '📝 在学'}
                          </span>
                        )}
                        <button
                          type="button"
                          className={`jp-tool-btn save${saved ? ' saved' : ''}`}
                          onClick={() => toggleSaveSrs(vocabToSrsInput(v))}
                        >
                          {saved ? '✅ 已入复习' : '⭐ 复习'}
                        </button>
                      </div>
                    </div>
                    <div className="jp-vr-zh">{v.zh}</div>
                    {v.tip && <div className="jp-vr-tip">💡 {v.tip}</div>}
                    {v.exampleRuby && (
                      <button
                        type="button"
                        className="jp-vr-ex"
                        onClick={() => sayJa(v.exampleRuby!)}
                      >
                        🔊 <RubyText text={v.exampleRuby} showFurigana /> · {v.exampleZh}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* 2B-2: 全词表总览（一次看清 N5 / N4 / N5+N4 全部词语） */}
          {vocabMode === 'alltable' && (
            <div className="jp-alltable-wrap">
              <div className="jp-alltable-bar">
                <div className="jp-alltable-scopes">
                  {(
                    [
                      ['N5', '全部 N5'],
                      ['N4', '全部 N4'],
                      ['N3', '全部 N3'],
                      ['N2', '全部 N2'],
                      ['N1', '全部 N1'],
                      ['N5N4', 'N5 + N4'],
                      ['ALL', '全词库(N5–N1)'],
                    ] as Array<['N5' | 'N4' | 'N3' | 'N2' | 'N1' | 'N5N4' | 'ALL', string]>
                  ).map(([sc, lbl]) => (
                    <button
                      key={sc}
                      type="button"
                      className={`jp-scaf-btn${allTableScope === sc ? ' on' : ''}`}
                      onClick={() => {
                        setAllTableScope(sc);
                        setAllTablePage(0);
                      }}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
                <div className="jp-alltable-scopes">
                  {(
                    [
                      ['all', '全部状态'],
                      ['unseen', '未学'],
                      ['learning', '学习中'],
                      ['mastered', '已掌握'],
                    ] as Array<['all' | 'unseen' | 'learning' | 'mastered', string]>
                  ).map(([st, lbl]) => (
                    <button
                      key={st}
                      type="button"
                      className={`jp-goal-pill${allTableStatus === st ? ' on' : ''}`}
                      onClick={() => {
                        setAllTableStatus(st);
                        setAllTablePage(0);
                      }}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
                <input
                  type="search"
                  className="jp-input"
                  placeholder="在当前词表内筛选（汉字 / 假名 / 中文）"
                  value={allTableFilter}
                  onChange={(e) => {
                    setAllTableFilter(e.target.value);
                    setAllTablePage(0);
                  }}
                />
              </div>

              {searchLoading && !allVocabPool ? (
                <div className="jp-vocab-loading">⏳ 正在载入全量词表…</div>
              ) : (
                <>
                  {(() => {
                    const pageSize = 60;
                    const totalPages = Math.max(1, Math.ceil(allTableWords.length / pageSize));
                    const safePage = Math.min(allTablePage, totalPages - 1);
                    const slice = allTableWords.slice(safePage * pageSize, (safePage + 1) * pageSize);
                    return (
                      <>
                        <div className="jp-alltable-meta">
                          <span>
                            共 <b>{allTableWords.length}</b> 词 · 第 {safePage + 1} / {totalPages} 页
                          </span>
                          <div className="jp-alltable-pager">
                            <button
                              type="button"
                              className="jp-scaf-btn"
                              disabled={safePage <= 0}
                              onClick={() => setAllTablePage((p) => Math.max(0, p - 1))}
                            >
                              ‹ 上一页
                            </button>
                            <button
                              type="button"
                              className="jp-scaf-btn"
                              disabled={safePage >= totalPages - 1}
                              onClick={() => setAllTablePage((p) => Math.min(totalPages - 1, p + 1))}
                            >
                              下一页 ›
                            </button>
                          </div>
                        </div>

                        <div className="jp-alltable-list">
                          {slice.map((v) => {
                            const rec = vocabProgress.learned[v.id];
                            const saved = srsIdSet.has(v.id);
                            return (
                              <div key={v.id} className="jp-alltable-row">
                                <button
                                  type="button"
                                  className="jp-alltable-word"
                                  onClick={() => sayJa(v.reading || v.word)}
                                  title="点击听发音"
                                >
                                  <span className="jp-at-jp">🔊 {v.word}</span>
                                  {v.reading && v.reading !== v.word && (
                                    <span className="jp-at-kana">{v.reading}</span>
                                  )}
                                </button>
                                <div className="jp-at-zh">{v.zh}</div>
                                <div className="jp-at-meta">
                                  <span className="jp-at-tier">{v.jlpt}</span>
                                  <span
                                    className={`jp-at-st${rec?.status === 'mastered' ? ' is-ok' : rec ? ' is-ing' : ''}`}
                                  >
                                    {rec?.status === 'mastered' ? '已掌握' : rec ? '学习中' : '未学'}
                                  </span>
                                  <button
                                    type="button"
                                    className={`jp-mini-srs${saved ? ' on' : ''}`}
                                    onClick={() =>
                                      toggleSaveSrs({
                                        id: v.id,
                                        level: jlptToJpLevel(v.jlpt),
                                        kind: 'kanji',
                                        jpRuby:
                                          v.reading && v.reading !== v.word
                                            ? `{${v.word}|${v.reading}}`
                                            : v.word,
                                        zh: v.zh,
                                        note: v.tip || `${v.jlpt} 核心词`,
                                      })
                                    }
                                  >
                                    {saved ? '已入复习' : '+复习'}
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </>
                    );
                  })()}
                </>
              )}
            </div>
          )}

          {/* 2C: 词汇互动特训考（支持本单元 / 全部 N5 / 全部 N4 / N5+N4 / 全词库跨级抽考） */}
          {!vocabLoading && !vocabError && vocabMode === 'quiz' && (
            <>
              <div className="jp-quiz-scope-bar">
                <span className="jp-qsb-label">🎯 抽考范围：</span>
                {(
                  [
                    ['unit', `当前单元(${currentUnitWords.length}词)`],
                    ['N5', '全部 N5'],
                    ['N4', '全部 N4'],
                    ['N3', '全部 N3'],
                    ['N2', '全部 N2'],
                    ['N1', '全部 N1'],
                    ['N5N4', 'N5 + N4'],
                    ['ALL', '全词库(N5–N1)'],
                  ] as Array<
                    ['unit' | 'N5' | 'N4' | 'N3' | 'N2' | 'N1' | 'N5N4' | 'ALL', string]
                  >
                ).map(([sc, lbl]) => (
                  <button
                    key={sc}
                    type="button"
                    className={`jp-scaf-btn${quizScope === sc ? ' on' : ''}`}
                    onClick={() => setQuizScope(sc)}
                  >
                    {lbl}
                  </button>
                ))}
                <button
                  type="button"
                  className={`jp-goal-pill${quizOnlyUnmastered ? ' on' : ''}`}
                  onClick={() => setQuizOnlyUnmastered((v) => !v)}
                >
                  {quizOnlyUnmastered ? '✅ 仅考未掌握' : '○ 仅考未掌握'}
                </button>
              </div>
              {searchLoading && quizScope !== 'unit' && !allVocabPool ? (
                <div className="jp-vocab-loading">⏳ 正在载入跨级词库…</div>
              ) : quizPoolData.words.length > 0 ? (
                <JpVocabDrill
                  key={`${quizScope}-${quizOnlyUnmastered ? 'u' : 'a'}-${activeTier}-${safeUnit}`}
                  title={quizPoolData.title}
                  words={quizPoolData.words}
                  distractorPool={quizPoolData.distractorPool}
                  allowFullTierScope={quizScope === 'unit'}
                  fullTierLabel={`${activeTier} 全级(${vocabTierList.length}词)随机抽考`}
                  sayJa={sayJa}
                  onWordResult={handleDrillWordResult}
                />
              ) : null}
            </>
          )}

          {/* 2D: 跨 N5-N1 全库 9,220 词秒查 */}
          {vocabMode === 'search' && (
            <div className="jp-search-box">
              <input
                type="search"
                className="jp-input"
                placeholder="输入日语汉字、假名或中文查词（例如：届ける / 踏まえる / 习惯）"
                value={vocabQuery}
                onChange={(e) => setVocabQuery(e.target.value)}
              />
              {searchLoading && <div className="jp-vocab-loading">⏳ 正在载入 N5–N1 全量 9,220 词索引…</div>}
              {!searchLoading && vocabQuery.trim() && searchResults.length === 0 && (
                <div className="jp-vocab-loading">未找到包含「{vocabQuery}」的词条，试试换个关键词。</div>
              )}
              {!vocabQuery.trim() && (
                <div className="jp-step-tip">
                  💡 在日本街头、超市或公司看到生词？直接输入汉字/假名/中文，秒查全部 <b>9,220 个 N5–N1 核心词</b>，并可一键收进 🧠 复习！
                </div>
              )}
              {searchResults.length > 0 && (
                <div className="jp-vocab-list">
                  {searchResults.map((v) => {
                    const saved = srsIdSet.has(v.id);
                    return (
                      <div key={v.id} className="jp-vocab-row">
                        <div className="jp-vocab-row-head">
                          <button
                            type="button"
                            className="jp-vocab-row-word"
                            onClick={() => sayJa(cleanSpeechWord(v.reading || v.word))}
                          >
                            🔊 <strong>{v.word}</strong>
                            {v.accent && <span className="jp-vr-acc">{v.accent}</span>}
                            {v.word !== v.reading && <span className="jp-vr-kana">（{v.reading}）</span>}
                            <span className={`jp-badge ${jlptToJpLevel(v.jlpt)}`}>
                              {v.jlpt} · {v.pos}
                            </span>
                          </button>
                          <button
                            type="button"
                            className={`jp-tool-btn save${saved ? ' saved' : ''}`}
                            onClick={() => toggleSaveSrs(vocabToSrsInput(v))}
                          >
                            {saved ? '✅ 已入复习' : '⭐ 复习'}
                          </button>
                        </div>
                        <div className="jp-vr-zh">{v.zh}</div>
                        {v.tip && <div className="jp-vr-tip">💡 {v.tip}</div>}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ===================== TAB 3: 开口回译 & 影子跟读 ===================== */}
      {tab === 'speak' && curSpeak && (
        <div className="panel-card jp-panel">
          <div className="jp-head">
            <h2>🗣️ 开口回译 · 中译日主动输出</h2>
            <p>先看中文自己张嘴组织日语 → 翻卡对照地道表达并跟读，专治“看得懂、说不出”。</p>
          </div>

          {levelFilterStrip}

          <div className="jp-speak-meta">
            <span className="jp-badge-soft">
              {curSpeak.sceneTag} · {JP_LEVEL_META[curSpeak.level].short}
            </span>
            <button
              type="button"
              className="jp-scaf-btn"
              onClick={() => setSpeakShowRuby((v) => !v)}
            >
              {speakShowRuby ? '🅰️ 假名已开启' : '漢 已隐藏假名'}
            </button>
            <span className="jp-count-txt">
              {(speakIdx % filteredSpeak.length) + 1} / {filteredSpeak.length}
            </span>
          </div>

          <div className="jp-flashcard">
            <div className="jp-fc-label">💬 在日本遇到这个场景，用日语怎么说？</div>
            <div className="jp-fc-prompt">{curSpeak.zhPrompt}</div>

            {!speakFlipped ? (
              <div className="jp-fc-cover">
                <p>先在心里或小声开口说一遍，再点下面揭晓地道日语！</p>
                <button
                  type="button"
                  className="btn primary"
                  onClick={() => {
                    setSpeakFlipped(true);
                    sayJa(curSpeak.jpRuby);
                  }}
                >
                  👀 亮出地道日语 & 听原声
                </button>
              </div>
            ) : (
              <div className="jp-fc-answer">
                <button
                  type="button"
                  className="jp-fc-jp"
                  onClick={() => sayJa(curSpeak.jpRuby)}
                >
                  <RubyText text={curSpeak.jpRuby} showFurigana={speakShowRuby} />
                </button>
                <div className="jp-fc-btns">
                  <button type="button" className="btn ghost sm" onClick={() => sayJa(curSpeak.jpRuby)}>
                    🔊 常速跟读
                  </button>
                  <button
                    type="button"
                    className="btn ghost sm"
                    onClick={() => speakJa(stripRuby(curSpeak.jpRuby), 0.78)}
                  >
                    🐢 0.8x 慢速跟读
                  </button>
                  <button
                    type="button"
                    className={`btn sm ${asrListening ? 'primary' : 'ghost'}`}
                    disabled={asrListening}
                    onClick={() => startJaAsr(curSpeak.jpRuby)}
                  >
                    {asrListening ? '🎙️ 聆听中…' : '🎙️ 开口语音自检'}
                  </button>
                  {curSpeak.casualRuby && (
                    <button
                      type="button"
                      className="btn ghost sm"
                      onClick={() => sayJa(curSpeak.casualRuby!)}
                    >
                      🗣️ 听口语版
                    </button>
                  )}
                </div>
                {(asrText || asrFeedback) && (
                  <div className="jp-asr-box">
                    {asrText && (
                      <div className="jp-asr-heard">
                        你刚才说：<b>{asrText}</b>
                      </div>
                    )}
                    {asrFeedback && <div className="jp-asr-fb">{asrFeedback}</div>}
                  </div>
                )}
                {curSpeak.casualRuby && (
                  <div className="jp-line-alt">
                    <span className="jp-alt-tag">口语简化</span>
                    <span>
                      <RubyText text={curSpeak.casualRuby} showFurigana={speakShowRuby} />
                    </span>
                  </div>
                )}
                <div className="jp-line-tip">💡 {curSpeak.tip}</div>

                <div className="jp-rate-prompt">刚才这句说出来了吗？（评价后自动加入科学间隔复习）</div>
                <div className="jp-rate-row">
                  <button
                    type="button"
                    className="jp-rate-btn again"
                    onClick={() => handleRateSpeak('again')}
                  >
                    😵 没说出来
                    <small>今天再练</small>
                  </button>
                  <button
                    type="button"
                    className="jp-rate-btn hard"
                    onClick={() => handleRateSpeak('hard')}
                  >
                    🤔 有点卡壳
                    <small>1～2天复习</small>
                  </button>
                  <button
                    type="button"
                    className="jp-rate-btn good"
                    onClick={() => handleRateSpeak('good')}
                  >
                    😎 脱口而出
                    <small>3～7天复习</small>
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="jp-nav-row">
            <button
              type="button"
              className="btn ghost"
              onClick={() => {
                stopAllSpeech();
                setSpeakFlipped(false);
                setSpeakIdx((i) => (i - 1 + filteredSpeak.length) % filteredSpeak.length);
              }}
            >
              ◀ 上一句
            </button>
            <button
              type="button"
              className="btn ghost"
              onClick={() => {
                stopAllSpeech();
                setSpeakFlipped(false);
                setSpeakIdx((i) => (i + 1) % filteredSpeak.length);
              }}
            >
              跳过下一句 ▶
            </button>
          </div>
        </div>
      )}

      {/* ===================== TAB 3: N2 阶梯提分 ===================== */}
      {tab === 'exam' && (
        <div className="panel-card jp-panel">
          <div className="jp-head">
            <h2>🎯 JLPT 考级提分 · 专项快刷 + 迷你模考</h2>
            <p>涵盖汉字读音、语法对比、听力应答、动词 6 形变形与 N5~N1 12 分钟限时模考，错题自动云端同步复习本。</p>
          </div>

          {examSub !== 'verb' && examSub !== 'mock' && examSub !== 'date' && levelFilterStrip}

          <div className="jp-exam-tabs">
            <button
              type="button"
              className={`jp-scaf-btn${examSub === 'mock' ? ' on' : ''}`}
              onClick={() => {
                stopAllSpeech();
                setExamSub('mock');
              }}
            >
              📝 JLPT 迷你模考
            </button>
            <button
              type="button"
              className={`jp-scaf-btn${examSub === 'verb' ? ' on' : ''}`}
              onClick={() => {
                stopAllSpeech();
                setExamSub('verb');
              }}
            >
              ⚡ 动词变形快刷
            </button>
            <button
              type="button"
              className={`jp-scaf-btn${examSub === 'date' ? ' on' : ''}`}
              onClick={() => {
                stopAllSpeech();
                setExamSub('date');
              }}
            >
              📅 日期与数量
            </button>
            <button
              type="button"
              className={`jp-scaf-btn${examSub === 'kanji' ? ' on' : ''}`}
              onClick={() => {
                stopAllSpeech();
                setExamSub('kanji');
              }}
            >
              漢 汉字读音防雷（{filteredKanji.length}）
            </button>
            <button
              type="button"
              className={`jp-scaf-btn${examSub === 'grammar' ? ' on' : ''}`}
              onClick={() => {
                stopAllSpeech();
                setExamSub('grammar');
              }}
            >
              🧩 语法对比闯关（{filteredGrammar.length}）
            </button>
            <button
              type="button"
              className={`jp-scaf-btn${examSub === 'listen' ? ' on' : ''}`}
              onClick={() => {
                stopAllSpeech();
                setExamSub('listen');
              }}
            >
              🎧 听力即时应答（{filteredListen.length}）
            </button>
          </div>

          {/* 3A: 汉字读音防雷 */}
          {examSub === 'kanji' && curKanji && (
            <div className="jp-quiz-box">
              <div className="dt-meta-bar">
                <span className="q-badge">
                  {JP_LEVEL_META[curKanji.level].short} · 读音防雷 {(kanjiIdx % filteredKanji.length) + 1} /{' '}
                  {filteredKanji.length}
                </span>
                <button
                  type="button"
                  className="jp-tool-btn"
                  onClick={() => sayJa(curKanji.reading)}
                >
                  🔊 听读音提示
                </button>
              </div>

              <div className="jp-kanji-hero">
                <div className="jp-kanji-word">{curKanji.word}</div>
                <div className="jp-kanji-zh">中文意思：{curKanji.zh}</div>
              </div>

              <div className="jp-opt-grid">
                {kanjiOptions.map((opt) => {
                  const isRight = opt === curKanji.reading;
                  const cls =
                    kanjiPicked === null
                      ? ''
                      : isRight
                        ? ' ok'
                        : opt === kanjiPicked
                          ? ' bad'
                          : '';
                  return (
                    <button
                      key={opt}
                      type="button"
                      className={`jp-opt-btn${cls}`}
                      onClick={() => handleChooseKanji(opt)}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>

              {kanjiPicked !== null && (
                <div className="jp-explain-card">
                  <div className="jp-explain-head">
                    {kanjiPicked === curKanji.reading ? '✅ 读对了！' : `❌ 正确读音：${curKanji.reading}（已自动加入复习本）`}
                  </div>
                  <div className="jp-explain-tip">💡 {curKanji.trapTip}</div>
                  <button
                    type="button"
                    className="jp-explain-ex"
                    onClick={() => sayJa(kanjiExampleToSpeech(curKanji.exampleRuby, curKanji.word, curKanji.reading))}
                  >
                    🔊 <RubyText text={curKanji.exampleRuby} showFurigana />
                    <span>{curKanji.exampleZh}</span>
                  </button>
                  <div className="btn-row">
                    <button
                      type="button"
                      className="btn primary"
                      onClick={() => {
                        setKanjiPicked(null);
                        setKanjiIdx((i) => (i + 1) % filteredKanji.length);
                      }}
                    >
                      下一题 ▶
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 3B: 语法对比 & 四选一 */}
          {examSub === 'grammar' && curGrammar && (
            <div className="jp-quiz-box">
              <div className="jp-grammar-switch">
                <button
                  type="button"
                  className={`hz-chip${grammarMode === 'study' ? ' on' : ''}`}
                  onClick={() => setGrammarMode('study')}
                >
                  📖 语法对比速览
                </button>
                <button
                  type="button"
                  className={`hz-chip${grammarMode === 'quiz' ? ' on' : ''}`}
                  onClick={() => {
                    setGrammarMode('quiz');
                    setGrammarPicked(null);
                  }}
                >
                  ⚡ 真题风四选一
                </button>
              </div>

              {grammarMode === 'study' ? (
                <div className="jp-grammar-list">
                  {filteredGrammar.map((g) => {
                    const saved = srsIdSet.has(g.id);
                    return (
                      <div key={g.id} className="jp-grammar-card">
                        <div className="jp-gr-top">
                          <div>
                            <span className={`jp-badge ${g.level}`}>{g.jlpt}</span>
                            <strong className="jp-gr-title">{g.title}</strong>
                          </div>
                          <button
                            type="button"
                            className={`jp-tool-btn save${saved ? ' saved' : ''}`}
                            onClick={() =>
                              toggleSaveSrs({
                                id: g.id,
                                level: g.level,
                                kind: 'grammar',
                                jpRuby: g.exampleRuby,
                                zh: `【${g.title}】${g.exampleZh}`,
                                note: g.compareTip,
                              })
                            }
                          >
                            {saved ? '✅ 已收藏' : '⭐ 收藏'}
                          </button>
                        </div>
                        <div className="jp-gr-mean">含义：{g.meaning}</div>
                        <div className="jp-gr-tip">💡 {g.compareTip}</div>
                        <button
                          type="button"
                          className="jp-explain-ex"
                          onClick={() => sayJa(g.exampleRuby)}
                        >
                          🔊 <RubyText text={g.exampleRuby} showFurigana />
                          <span>{g.exampleZh}</span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div>
                  <div className="dt-meta-bar">
                    <span className="q-badge">
                      {curGrammar.jlpt} · 语法题 {(grammarIdx % filteredGrammar.length) + 1} /{' '}
                      {filteredGrammar.length}
                    </span>
                    <span className="q-score">{curGrammar.meaning}</span>
                  </div>

                  <div className="jp-q-prompt">
                    <div className="jp-q-sent">
                      <RubyText text={curGrammar.quizSentenceRuby} showFurigana />
                    </div>
                    <div className="jp-q-zh">{curGrammar.quizZh}</div>
                  </div>

                  <div className="jp-opt-grid">
                    {grammarOptions.map((opt) => {
                      const isRight = opt === curGrammar.ans;
                      const cls =
                        grammarPicked === null
                          ? ''
                          : isRight
                            ? ' ok'
                            : opt === grammarPicked
                              ? ' bad'
                              : '';
                      return (
                        <button
                          key={opt}
                          type="button"
                          className={`jp-opt-btn${cls}`}
                          onClick={() => handleChooseGrammar(opt)}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>

                  {grammarPicked !== null && (
                    <div className="jp-explain-card">
                      <div className="jp-explain-head">
                        {grammarPicked === curGrammar.ans
                          ? `✅ 答对了！考点：${curGrammar.title}`
                          : `❌ 正确答案：${curGrammar.ans}（已自动收入复习本）`}
                      </div>
                      <div className="jp-explain-tip">💡 {curGrammar.explain}</div>
                      <div className="jp-explain-tip">📌 辨析：{curGrammar.compareTip}</div>
                      <div className="btn-row">
                        <button
                          type="button"
                          className="btn primary"
                          onClick={() => {
                            setGrammarPicked(null);
                            setGrammarIdx((i) => (i + 1) % filteredGrammar.length);
                          }}
                        >
                          下一题 ▶
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* 3C: 听力即时应答 */}
          {examSub === 'listen' && curListen && (
            <div className="jp-quiz-box">
              <div className="dt-meta-bar">
                <span className="q-badge">
                  {curListen.tag} · 第 {(listenIdx % filteredListen.length) + 1} / {filteredListen.length} 题
                </span>
                <button
                  type="button"
                  className="jp-tool-btn"
                  onClick={() => setListenPeek((v) => !v)}
                >
                  {listenPeek ? '🙈 隐藏提问' : '👀 看提问原文'}
                </button>
              </div>

              <div className="jp-listen-stage">
                <button
                  type="button"
                  className="btn primary jp-listen-play"
                  onClick={() => sayJa(curListen.promptRuby)}
                >
                  🎧 点击听对方提问（盲听选最自然回应）
                </button>
                {(listenPeek || listenPicked !== null) && (
                  <div className="jp-listen-reveal">
                    <div className="jp-listen-jp">
                      <RubyText text={curListen.promptRuby} showFurigana />
                    </div>
                    <div className="jp-listen-zh">{curListen.promptZh}</div>
                  </div>
                )}
              </div>

              <div className="jp-opt-col">
                {listenShuffled.map((item, i) => {
                  const cls =
                    listenPicked === null
                      ? ''
                      : item.isAns
                        ? ' ok'
                        : i === listenPicked
                          ? ' bad'
                          : '';
                  return (
                    <button
                      key={i}
                      type="button"
                      className={`jp-opt-btn wide${cls}`}
                      onClick={() => handleChooseListen(i)}
                    >
                      <span className="jp-opt-num">{i + 1}.</span>
                      <span>{item.text}</span>
                    </button>
                  );
                })}
              </div>

              {listenPicked !== null && (
                <div className="jp-explain-card">
                  <div className="jp-explain-head">
                    {listenShuffled[listenPicked]?.isAns
                      ? '✅ 反应非常地道！'
                      : `❌ 最自然回应：${curListen.options[curListen.ansIdx]}（已收入复习本）`}
                  </div>
                  <div className="jp-explain-tip">💡 {curListen.explain}</div>
                  <div className="btn-row">
                    <button
                      type="button"
                      className="btn primary"
                      onClick={() => {
                        setListenPicked(null);
                        setListenPeek(false);
                        const nextIdx = (listenIdx + 1) % filteredListen.length;
                        setListenIdx(nextIdx);
                        sayJa(filteredListen[nextIdx].promptRuby);
                      }}
                    >
                      下一题 & 自动播音 ▶
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 3D: 动词变形快刷 */}
          {examSub === 'verb' && (
            <JpVerbTrainer
              onSpeak={(txt) => sayJa(txt)}
              onAddSrsWrong={(item) => {
                setSrsCards((prev) =>
                  upsertSrsCard(prev, {
                    id: item.id,
                    level: item.level,
                    kind: 'grammar',
                    jpRuby: item.jpRuby,
                    zh: item.zh,
                    note: item.note,
                  }),
                );
              }}
            />
          )}

          {/* 3E: JLPT 迷你模考（15题 / 100分 / 12分钟） */}
          {examSub === 'mock' && (
            <JpMiniMock
              onSpeak={(txt) => sayJa(txt)}
              onStopSpeech={stopAllSpeech}
              onAddSrsBatch={(items) => {
                setSrsCards((prev) => {
                  let next = prev;
                  for (const it of items) {
                    next = upsertSrsCard(next, it);
                  }
                  return next;
                });
              }}
            />
          )}

          {/* 3F: 日期（月/日/星期）与数量/助数词音变专训 */}
          {examSub === 'date' && (
            <JpDateCounterTrainer
              onSpeak={(txt) => sayJa(txt)}
              onStopSpeech={stopAllSpeech}
              srsIdSet={srsIdSet}
              onAddSrs={(item) => {
                setSrsCards((prev) => upsertSrsCard(prev, item));
              }}
            />
          )}
        </div>
      )}

      {/* ===================== TAB 4: SM-2 间隔复习 & 个人句矿 ===================== */}
      {tab === 'srs' && (
        <div className="panel-card jp-panel">
          <div className="jp-head">
            <h2>🧠 科学间隔复习（SM-2）& 个人句矿本</h2>
            <p>所有收藏的场景句、开口卡、做错的读音/语法都在这里，按遗忘曲线自动排期复习。</p>
          </div>

          <div className="jp-srs-stats">
            <div className="jp-stat-box">
              <b>{dueCards.length}</b>
              <span>今日待复习</span>
            </div>
            <div className="jp-stat-box">
              <b>{srsCards.length}</b>
              <span>句矿总卡片</span>
            </div>
            <div className="jp-stat-box">
              <b>{masteredCount}</b>
              <span>已熟练(≥7天)</span>
            </div>
          </div>

          {curDue ? (
            <div className="jp-flashcard">
              <div className="jp-speak-meta">
                <span className={`jp-badge ${curDue.level}`}>{JP_LEVEL_META[curDue.level].short}</span>
                <button
                  type="button"
                  className="jp-scaf-btn"
                  onClick={() => setSrsShowRuby((v) => !v)}
                >
                  {srsShowRuby ? '🅰️ 显示假名' : '漢 隐藏假名'}
                </button>
                <button
                  type="button"
                  className="jp-tool-btn"
                  onClick={() => sayJa(curDue.jpPlain)}
                >
                  🔊 听发音提示
                </button>
              </div>

              <div className="jp-fc-prompt">{curDue.zh}</div>

              {!srsRevealed ? (
                <div className="jp-fc-cover">
                  <p>先回想对应的日语表达和读音，再翻卡核对！</p>
                  <button
                    type="button"
                    className="btn primary"
                    onClick={() => {
                      setSrsRevealed(true);
                      sayJa(curDue.jpPlain);
                    }}
                  >
                    👀 翻转看答案 & 朗读
                  </button>
                </div>
              ) : (
                <div className="jp-fc-answer">
                  <button
                    type="button"
                    className="jp-fc-jp"
                    onClick={() => sayJa(curDue.jpPlain)}
                  >
                    <RubyText text={curDue.jpRuby} showFurigana={srsShowRuby} />
                  </button>
                  {curDue.altRegister && (
                    <div className="jp-line-alt">
                      <span className="jp-alt-tag">替换表达</span>
                      <button
                        type="button"
                        className="jp-alt-play"
                        onClick={() => sayJa(curDue.altRegister!)}
                      >
                        🔊 <RubyText text={curDue.altRegister} showFurigana={srsShowRuby} />
                      </button>
                    </div>
                  )}
                  {curDue.note && <div className="jp-line-tip">💡 {curDue.note}</div>}

                  <div className="jp-rate-row">
                    <button
                      type="button"
                      className="jp-rate-btn again"
                      onClick={() => {
                        setSrsCards((prev) => reviewSrsCard(prev, curDue.id, 'again'));
                        setSrsRevealed(false);
                      }}
                    >
                      😵 忘了
                      <small>今天重来</small>
                    </button>
                    <button
                      type="button"
                      className="jp-rate-btn hard"
                      onClick={() => {
                        setSrsCards((prev) => reviewSrsCard(prev, curDue.id, 'hard'));
                        setSrsRevealed(false);
                      }}
                    >
                      🤔 有点模糊
                      <small>1～2天</small>
                    </button>
                    <button
                      type="button"
                      className="jp-rate-btn good"
                      onClick={() => {
                        setSrsCards((prev) => reviewSrsCard(prev, curDue.id, 'good'));
                        beep('ok');
                        setSrsRevealed(false);
                      }}
                    >
                      😎 秒懂
                      <small>拉长间隔</small>
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="jp-srs-done">
              <div className="jp-srs-done-ico">🎉</div>
              <h3>{srsCards.length ? '今天的复习任务全部清空啦！' : '你的个人句矿本还是空的'}</h3>
              <p>
                {srsCards.length
                  ? '系统已按遗忘曲线为你排好下次复习时间。继续去「场景句矿」或「N2阶梯」采新句子吧！'
                  : '在任意场景点「⭐ 收入复习」或直接在下方录入你在日本遇到的好句子，也可以先一键导入 6 句在日每天必用的 L1 起步句试试看！'}
              </p>
              {!srsCards.length && (
                <button type="button" className="btn primary" onClick={handleSeedStarterSrs}>
                  ✨ 一键导入 6 句 L1 必用起步句
                </button>
              )}
            </div>
          )}

          {/* 随手记一句（自定义句矿） */}
          <div className="jp-custom-box">
            <h3>✍️ 随手记一句（把日本生活中看到的好句子收进句矿）</h3>
            <p>支持直接贴纯日文，也可以用 <code>{'{漢字|かな}'}</code> 手动标假名，保存后立刻配东京语音！</p>
            <input
              type="text"
              className="jp-input"
              value={customJp}
              onChange={(e) => setCustomJp(e.target.value)}
              placeholder="日文句子（例：お手数ですが、ご確認いただけますでしょうか。）"
            />
            <input
              type="text"
              className="jp-input"
              value={customZh}
              onChange={(e) => setCustomZh(e.target.value)}
              placeholder="中文意思（例：麻烦您抽空确认一下可以吗？）"
            />
            <input
              type="text"
              className="jp-input"
              value={customNote}
              onChange={(e) => setCustomNote(e.target.value)}
              placeholder="备忘笔记（可选，例：公司 Slack 常用礼貌句）"
            />
            <div className="btn-row">
              <button
                type="button"
                className="btn primary"
                disabled={!customJp.trim()}
                onClick={handleAddCustomCard}
              >
                ➕ 加入复习句矿并试听
              </button>
            </div>
          </div>

          {/* 全部已收藏卡片管理 */}
          {srsCards.length > 0 && (
            <div className="jp-vault-wrap">
              <button
                type="button"
                className="jp-vault-toggle"
                onClick={() => setShowAllVault((v) => !v)}
              >
                {showAllVault ? '▲ 收起全部句矿' : `▼ 查看全部已存句矿（${srsCards.length} 条）`}
              </button>
              {showAllVault && (
                <div className="jp-vault-list">
                  {srsCards.map((c) => (
                    <div key={c.id} className="jp-vault-item">
                      <div className="jp-vault-body">
                        <div className="jp-vault-jp">
                          <RubyText text={c.jpRuby} showFurigana />
                        </div>
                        <div className="jp-vault-zh">{c.zh}</div>
                        <div className="jp-vault-meta">
                          {JP_LEVEL_META[c.level].short} · {formatNextDue(c)} · 已复习 {c.reps} 次
                        </div>
                      </div>
                      <div className="jp-vault-ops">
                        <button
                          type="button"
                          className="jp-tool-btn"
                          onClick={() => sayJa(c.jpPlain)}
                        >
                          🔊
                        </button>
                        <button
                          type="button"
                          className="jp-tool-btn"
                          onClick={() => handleRemoveSrsCard(c.id)}
                        >
                          🗑️
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ===================== TAB 6: 学习罗盘 / 知识地图 (N5 → N2/N1 Roadmap) ===================== */}
      {tab === 'roadmap' && (
        <JpRoadmapPanel
          onJumpTab={(next) => switchTab(next)}
          completedLessonIds={completedLessons}
          onJumpLesson={(lessonId) => {
            const idx = JP_ALL_LESSONS.findIndex((l) => l.id === lessonId);
            if (idx >= 0) {
              selectLesson(idx);
              switchTab('course');
            }
          }}
        />
      )}

      {/* ===================== TAB 7: 听读博客 (Audio Blog / 磨耳阅读) ===================== */}
      {tab === 'audioblog' && <JpAudioBlog />}

      {/* ===================== TAB 8: 日语日记 (随想记录 / AI 语法纠错 / 朗读) ===================== */}
      {tab === 'diary' && <JpDiary />}
    </div>
  );
}
