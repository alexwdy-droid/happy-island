import type {
  ExamDailyState,
  ExamGrade,
  ExamPrefs,
  ExamQuestion,
  ExamRecord,
  ExamSubject,
  ExamTerm,
  ExamWrongItem,
} from './examTypes';

const PREFS_KEY = 'hi_exam_prefs_v1';
const HISTORY_KEY = 'hi_exam_history_v1';
const WRONG_KEY = 'hi_exam_wrong_v1';
const DAILY_KEY = 'hi_exam_daily_v1';

const MAX_HISTORY = 30;
const MAX_WRONGS = 80;

const DEFAULT_PREFS: ExamPrefs = {
  grade: 2,
  term: '上',
  subject: 'mixed',
};

function safeRead<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWrite(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage quota errors
  }
}

/** 本地 YYYY-MM-DD（随设备时区） */
export function getTodayDateKey(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getYesterdayDateKey(now = new Date()): string {
  const prev = new Date(now.getTime() - 86400000);
  return getTodayDateKey(prev);
}

export function loadExamPrefs(): ExamPrefs {
  const p = safeRead<Partial<ExamPrefs>>(PREFS_KEY, {});
  const grade = (
    p.grade && p.grade >= 1 && p.grade <= 6 ? p.grade : DEFAULT_PREFS.grade
  ) as ExamGrade;
  const term: ExamTerm = p.term === '下' ? '下' : '上';
  const validSubjects: ExamSubject[] = ['mixed', 'chinese', 'math', 'english'];
  const subject: ExamSubject =
    p.subject && validSubjects.includes(p.subject) ? p.subject : DEFAULT_PREFS.subject;
  return { grade, term, subject };
}

export function saveExamPrefs(prefs: ExamPrefs): void {
  safeWrite(PREFS_KEY, prefs);
}

export function loadExamHistory(): ExamRecord[] {
  const list = safeRead<unknown>(HISTORY_KEY, []);
  return Array.isArray(list) ? (list as ExamRecord[]) : [];
}

export function saveExamRecord(record: ExamRecord): ExamRecord[] {
  const prev = loadExamHistory();
  const next = [record, ...prev].slice(0, MAX_HISTORY);
  safeWrite(HISTORY_KEY, next);
  return next;
}

export function loadExamWrongs(): ExamWrongItem[] {
  const list = safeRead<unknown>(WRONG_KEY, []);
  return Array.isArray(list) ? (list as ExamWrongItem[]) : [];
}

export function recordExamWrongs(
  entries: Array<{ question: ExamQuestion; userAnswer: string }>,
  grade: ExamGrade,
  term: ExamTerm,
): ExamWrongItem[] {
  if (!entries.length) return loadExamWrongs();
  const nowIso = new Date().toISOString();
  const map = new Map<string, ExamWrongItem>();
  for (const item of loadExamWrongs()) {
    map.set(item.sig, item);
  }
  for (const { question, userAnswer } of entries) {
    const existing = map.get(question.sig);
    if (existing) {
      map.set(question.sig, {
        ...existing,
        question,
        wrongCount: existing.wrongCount + 1,
        lastWrongAt: nowIso,
        lastUserAnswer: userAnswer || '未作答',
      });
    } else {
      map.set(question.sig, {
        sig: question.sig,
        question,
        grade,
        term,
        wrongCount: 1,
        lastWrongAt: nowIso,
        lastUserAnswer: userAnswer || '未作答',
      });
    }
  }
  const next = Array.from(map.values())
    .sort((a, b) => b.lastWrongAt.localeCompare(a.lastWrongAt))
    .slice(0, MAX_WRONGS);
  safeWrite(WRONG_KEY, next);
  return next;
}

export function removeExamWrongBySigs(sigs: string[]): ExamWrongItem[] {
  if (!sigs.length) return loadExamWrongs();
  const drop = new Set(sigs);
  const next = loadExamWrongs().filter((item) => !drop.has(item.sig));
  safeWrite(WRONG_KEY, next);
  return next;
}

export function clearExamWrongs(): ExamWrongItem[] {
  safeWrite(WRONG_KEY, []);
  return [];
}

export function loadDailyState(): ExamDailyState {
  const raw = safeRead<Partial<ExamDailyState>>(DAILY_KEY, {});
  const doneDates = Array.isArray(raw.doneDates) ? raw.doneDates.slice(-60) : [];
  const lastDate = typeof raw.lastDate === 'string' ? raw.lastDate : '';
  const today = getTodayDateKey();
  const yesterday = getYesterdayDateKey();
  const rawStreak = typeof raw.streakDays === 'number' && raw.streakDays > 0 ? raw.streakDays : 0;
  const streakDays =
    lastDate === today || lastDate === yesterday ? rawStreak : 0;
  return { streakDays, lastDate, doneDates };
}

export function markDailyCompleted(): ExamDailyState {
  const cur = loadDailyState();
  const today = getTodayDateKey();
  const yesterday = getYesterdayDateKey();
  if (cur.doneDates.includes(today)) {
    return cur;
  }
  const streakDays =
    cur.lastDate === yesterday ? cur.streakDays + 1 : cur.lastDate === today ? cur.streakDays : 1;
  const next: ExamDailyState = {
    streakDays,
    lastDate: today,
    doneDates: [...cur.doneDates, today].slice(-60),
  };
  safeWrite(DAILY_KEY, next);
  return next;
}

export function isDailyDoneToday(state: ExamDailyState): boolean {
  return state.doneDates.includes(getTodayDateKey());
}
