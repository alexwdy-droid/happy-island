import type { SrsQuality } from './jpSrs';

export type JlptTier = 'N5' | 'N4' | 'N3' | 'N2' | 'N1';
export type VocabCategory = 'verb' | 'adj' | 'adverb' | 'katakana' | 'trap' | 'life' | 'noun';

export interface JpVocabEntry {
  id: string;
  jlpt: JlptTier;
  cat: VocabCategory;
  word: string;
  reading: string;
  ruby?: string;
  accent?: string;
  pos: string;
  zh: string;
  tip?: string;
  exampleRuby?: string;
  exampleZh?: string;
  featured?: boolean;
}

export interface VocabProgressRecord {
  status: 'learning' | 'mastered';
  jlpt: JlptTier;
  updatedAt: string;
}

export interface VocabProgressState {
  learned: Record<string, VocabProgressRecord>;
  dailyGoal: number;
  todayDate: string;
  todayNewIds: string[];
  streakDays: number;
  lastStudyDate: string;
  activeTier: JlptTier;
  activeUnitByTier: Record<JlptTier, number>;
}

export const JLPT_TIERS: Array<{
  tier: JlptTier;
  emoji: string;
  label: string;
  approxCount: number;
  desc: string;
}> = [
  { tier: 'N5', emoji: '🌱', label: 'N5 基础', approxCount: 530, desc: '五十音后起步必备 · 生活核心词' },
  { tier: 'N4', emoji: '🚶', label: 'N4 进阶', approxCount: 1467, desc: '日常完整对话 · 动词形容词主力' },
  { tier: 'N3', emoji: '💼', label: 'N3 职场', approxCount: 1980, desc: '日本工作生活自如 · 中级高频词' },
  { tier: 'N2', emoji: '🏆', label: 'N2 冲刺', approxCount: 2380, desc: '考过 JLPT N2 核心词库 · 含音调' },
  { tier: 'N1', emoji: '👑', label: 'N1 巅峰', approxCount: 2863, desc: 'JLPT N1 书面/新闻/商务高阶词库 · 含音调' },
];

export const VOCAB_CAT_META: Array<{ id: 'all' | 'featured' | VocabCategory; label: string }> = [
  { id: 'all', label: '🌐 全部' },
  { id: 'featured', label: '🔥 精选带例句' },
  { id: 'verb', label: '🏃 动词' },
  { id: 'adj', label: '🎨 形容词' },
  { id: 'adverb', label: '⚡ 副词/接续' },
  { id: 'katakana', label: '☕ 外来语' },
  { id: 'trap', label: '⚠️ 中日陷阱' },
  { id: 'noun', label: '📦 名词' },
];

export const UNIT_SIZE = 20;
const PROGRESS_KEY = 'hi_jp_vocab_progress_v1';

export function getTodayStr(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getYesterdayStr(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function defaultProgress(): VocabProgressState {
  return {
    learned: {},
    dailyGoal: 15,
    todayDate: getTodayStr(),
    todayNewIds: [],
    streakDays: 0,
    lastStudyDate: '',
    activeTier: 'N5',
    activeUnitByTier: { N5: 0, N4: 0, N3: 0, N2: 0, N1: 0 },
  };
}

export function loadVocabProgress(): VocabProgressState {
  const base = defaultProgress();
  try {
    const raw = window.localStorage.getItem(PROGRESS_KEY);
    if (!raw) return base;
    const p = JSON.parse(raw) as Partial<VocabProgressState>;
    const today = getTodayStr();
    const isSameDay = p.todayDate === today;
    return {
      learned: p.learned && typeof p.learned === 'object' ? p.learned : {},
      dailyGoal: typeof p.dailyGoal === 'number' && p.dailyGoal >= 5 ? p.dailyGoal : 15,
      todayDate: today,
      todayNewIds: isSameDay && Array.isArray(p.todayNewIds) ? p.todayNewIds : [],
      streakDays: typeof p.streakDays === 'number' ? p.streakDays : 0,
      lastStudyDate: typeof p.lastStudyDate === 'string' ? p.lastStudyDate : '',
      activeTier:
        p.activeTier === 'N5' ||
        p.activeTier === 'N4' ||
        p.activeTier === 'N3' ||
        p.activeTier === 'N2' ||
        p.activeTier === 'N1'
          ? p.activeTier
          : 'N5',
      activeUnitByTier: {
        N5: p.activeUnitByTier?.N5 ?? 0,
        N4: p.activeUnitByTier?.N4 ?? 0,
        N3: p.activeUnitByTier?.N3 ?? 0,
        N2: p.activeUnitByTier?.N2 ?? 0,
        N1: p.activeUnitByTier?.N1 ?? 0,
      },
    };
  } catch {
    return base;
  }
}

export function saveVocabProgress(state: VocabProgressState): void {
  try {
    window.localStorage.setItem(PROGRESS_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}

export function recordWordStudy(
  prev: VocabProgressState,
  word: JpVocabEntry,
  quality: SrsQuality,
): VocabProgressState {
  const today = getTodayStr();
  const yesterday = getYesterdayStr();
  const prevTodayIds = prev.todayDate === today ? prev.todayNewIds : [];
  const alreadyLearnedBefore = Boolean(prev.learned[word.id]);
  const nextTodayIds =
    !alreadyLearnedBefore && !prevTodayIds.includes(word.id)
      ? [...prevTodayIds, word.id]
      : prevTodayIds.includes(word.id)
        ? prevTodayIds
        : [...prevTodayIds, word.id];

  let nextStreak = prev.streakDays;
  if (prev.lastStudyDate !== today) {
    nextStreak = prev.lastStudyDate === yesterday ? prev.streakDays + 1 : 1;
  }

  const next: VocabProgressState = {
    ...prev,
    todayDate: today,
    todayNewIds: nextTodayIds,
    streakDays: nextStreak,
    lastStudyDate: today,
    learned: {
      ...prev.learned,
      [word.id]: {
        status: quality === 'good' ? 'mastered' : 'learning',
        jlpt: word.jlpt,
        updatedAt: today,
      },
    },
  };
  saveVocabProgress(next);
  return next;
}

export function jlptToJpLevel(tier: JlptTier): 'L1' | 'L2' | 'L3' {
  if (tier === 'N5' || tier === 'N4') return 'L1';
  if (tier === 'N3') return 'L2';
  return 'L3';
}

/* ---------- 静态分级 JSON 词库按需加载与内存缓存 ---------- */
const tierCache: Partial<Record<JlptTier, JpVocabEntry[]>> = {};
const inflight: Partial<Record<JlptTier, Promise<JpVocabEntry[]>>> = {};

export async function loadVocabTier(tier: JlptTier): Promise<JpVocabEntry[]> {
  const cached = tierCache[tier];
  if (cached) return cached;
  const pending = inflight[tier];
  if (pending) return pending;

  const p = fetch(`/data/jp-vocab-${tier.toLowerCase()}.json`, { credentials: 'same-origin' })
    .then(async (res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as JpVocabEntry[];
      tierCache[tier] = data;
      return data;
    })
    .finally(() => {
      delete inflight[tier];
    });

  inflight[tier] = p;
  return p;
}

export async function loadAllVocabTiers(): Promise<JpVocabEntry[]> {
  const lists = await Promise.all(
    (['N5', 'N4', 'N3', 'N2', 'N1'] as JlptTier[]).map((t) => loadVocabTier(t)),
  );
  return lists.flat();
}
