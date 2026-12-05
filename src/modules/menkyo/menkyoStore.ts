export interface MenkyoWrongRecord {
  wrongCount: number;
  streak: number;
  lastWrongAt: number;
  updatedAt: number;
  cleared?: boolean;
}

export interface MenkyoExamRecord {
  id: string;
  date: string;
  score: number;
  total: number;
  passed: boolean;
  durationSec: number;
  wrongIds: string[];
}

export interface MenkyoStatsRecord {
  answeredIds: string[];
  correctIds: string[];
  totalAnswered: number;
  totalCorrect: number;
  updatedAt: number;
}

export interface MenkyoState {
  stats: MenkyoStatsRecord;
  wrongs: Record<string, MenkyoWrongRecord>;
  flagged: string[];
  exams: MenkyoExamRecord[];
  updatedAt?: string | null;
}

export type MenkyoCloudStatus = 'local' | 'syncing' | 'synced' | 'offline';

const STORAGE_KEY = 'hi_menkyo_state_v1';

export function emptyMenkyoState(): MenkyoState {
  return {
    stats: {
      answeredIds: [],
      correctIds: [],
      totalAnswered: 0,
      totalCorrect: 0,
      updatedAt: 0,
    },
    wrongs: {},
    flagged: [],
    exams: [],
    updatedAt: null,
  };
}

export function loadMenkyoState(): MenkyoState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return emptyMenkyoState();
    const parsed = JSON.parse(raw) as Partial<MenkyoState>;
    const base = emptyMenkyoState();
    return {
      stats: {
        answeredIds: Array.isArray(parsed.stats?.answeredIds) ? parsed.stats!.answeredIds : [],
        correctIds: Array.isArray(parsed.stats?.correctIds) ? parsed.stats!.correctIds : [],
        totalAnswered: Number(parsed.stats?.totalAnswered) || 0,
        totalCorrect: Number(parsed.stats?.totalCorrect) || 0,
        updatedAt: Number(parsed.stats?.updatedAt) || 0,
      },
      wrongs: parsed.wrongs && typeof parsed.wrongs === 'object' ? parsed.wrongs : base.wrongs,
      flagged: Array.isArray(parsed.flagged) ? parsed.flagged : [],
      exams: Array.isArray(parsed.exams) ? parsed.exams : [],
      updatedAt: parsed.updatedAt || null,
    };
  } catch {
    return emptyMenkyoState();
  }
}

export function saveMenkyoState(state: MenkyoState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota
  }
}

export function recordPracticeAnswer(
  prev: MenkyoState,
  questionId: string,
  isCorrect: boolean,
): MenkyoState {
  const now = Date.now();
  const answeredSet = new Set(prev.stats.answeredIds);
  answeredSet.add(questionId);
  const correctSet = new Set(prev.stats.correctIds);
  if (isCorrect) correctSet.add(questionId);

  const nextWrongs = { ...prev.wrongs };
  const existing = nextWrongs[questionId];
  if (!isCorrect) {
    nextWrongs[questionId] = {
      wrongCount: (existing?.wrongCount || 0) + 1,
      streak: 0,
      lastWrongAt: now,
      updatedAt: now,
      cleared: false,
    };
  } else if (existing && !existing.cleared) {
    const nextStreak = existing.streak + 1;
    nextWrongs[questionId] = {
      ...existing,
      streak: nextStreak,
      updatedAt: now,
      cleared: nextStreak >= 2,
    };
  }

  return {
    ...prev,
    stats: {
      answeredIds: Array.from(answeredSet),
      correctIds: Array.from(correctSet),
      totalAnswered: prev.stats.totalAnswered + 1,
      totalCorrect: prev.stats.totalCorrect + (isCorrect ? 1 : 0),
      updatedAt: now,
    },
    wrongs: nextWrongs,
  };
}

export function toggleFlaggedQuestion(prev: MenkyoState, questionId: string): MenkyoState {
  const has = prev.flagged.includes(questionId);
  return {
    ...prev,
    flagged: has ? prev.flagged.filter((id) => id !== questionId) : [...prev.flagged, questionId],
  };
}

export function getActiveWrongIds(wrongs: Record<string, MenkyoWrongRecord>): string[] {
  return Object.entries(wrongs)
    .filter(([, rec]) => !rec.cleared)
    .sort((a, b) => b[1].lastWrongAt - a[1].lastWrongAt)
    .map(([id]) => id);
}

function isLocalDev(): boolean {
  return window.location.hostname === '127.0.0.1' || window.location.hostname === 'localhost';
}

export async function syncMenkyoStateWithCloud(
  local: MenkyoState,
  opts?: { keepalive?: boolean },
): Promise<{ status: MenkyoCloudStatus; state?: MenkyoState }> {
  if (isLocalDev()) return { status: 'local' };
  if (!navigator.onLine) return { status: 'offline' };

  try {
    const res = await fetch('/api/menkyo-sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      cache: 'no-store',
      keepalive: Boolean(opts?.keepalive),
      body: JSON.stringify({
        stats: local.stats,
        wrongs: local.wrongs,
        flagged: local.flagged,
        exams: local.exams,
      }),
    });
    if (!res.ok) return { status: 'offline' };
    const json = (await res.json()) as {
      ok?: boolean;
      configured?: boolean;
      state?: MenkyoState;
    };
    if (!json.ok) return { status: 'offline' };
    if (!json.configured || !json.state) return { status: 'local' };
    return { status: 'synced', state: json.state };
  } catch {
    return { status: 'offline' };
  }
}
