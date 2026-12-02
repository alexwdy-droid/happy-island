export type ExamGrade = 1 | 2 | 3 | 4 | 5 | 6;
export type ExamTerm = '上' | '下';
export type ExamCoreSubject = 'chinese' | 'math' | 'english';
export type ExamSubject = ExamCoreSubject | 'mixed';
export type ExamMode = 'daily' | 'midterm' | 'final' | 'wrong';

export interface ExamPassage {
  title: string;
  body: string;
}

export interface ExamQuestion {
  id: string;
  /** 稳定签名，用于错题本去重与错题重考消除 */
  sig: string;
  subject: ExamCoreSubject;
  section: string;
  prompt: string;
  passage?: ExamPassage;
  /** 若存在则优先用此文案朗读（如英语听力题或带拼音的题干） */
  audioText?: string;
  audioLang?: 'zh' | 'en';
  options: [string, string, string, string];
  answer: string;
  explain: string;
  points: number;
}

export interface ExamPaper {
  id: string;
  title: string;
  subtitle: string;
  mode: ExamMode;
  subject: ExamSubject;
  grade: ExamGrade;
  term: ExamTerm;
  /** 0 表示不限时，单位秒 */
  durationLimitSec: number;
  totalPoints: number;
  questions: ExamQuestion[];
}

export interface ExamWrongItem {
  sig: string;
  question: ExamQuestion;
  grade: ExamGrade;
  term: ExamTerm;
  wrongCount: number;
  lastWrongAt: string;
  lastUserAnswer: string;
}

export type ExamGradeLetter = 'A+' | 'A' | 'B' | 'C';

export interface ExamRecord {
  id: string;
  title: string;
  mode: ExamMode;
  subject: ExamSubject;
  grade: ExamGrade;
  term: ExamTerm;
  score: number;
  totalPoints: number;
  correctCount: number;
  totalQuestions: number;
  gradeLetter: ExamGradeLetter;
  durationSec: number;
  starsEarned: number;
  finishedAt: string;
}

export interface ExamDailyState {
  streakDays: number;
  lastDate: string;
  doneDates: string[];
}

export interface ExamPrefs {
  grade: ExamGrade;
  term: ExamTerm;
  subject: ExamSubject;
}

export const GRADE_LABELS: Record<ExamGrade, string> = {
  1: '一年级',
  2: '二年级',
  3: '三年级',
  4: '四年级',
  5: '五年级',
  6: '六年级',
};

export const SUBJECT_META: Record<
  ExamSubject,
  { label: string; short: string; icon: string; color: string }
> = {
  mixed: { label: '语数英综合', short: '综合', icon: '🌈', color: '#0284c7' },
  chinese: { label: '语文', short: '语文', icon: '📖', color: '#d97706' },
  math: { label: '数学', short: '数学', icon: '🔢', color: '#16a34a' },
  english: { label: '英语', short: '英语', icon: '🔤', color: '#2563eb' },
};

export const MODE_META: Record<
  ExamMode,
  {
    label: string;
    badge: string;
    icon: string;
    count: number;
    durationMin: number;
    desc: string;
  }
> = {
  daily: {
    label: '每日一练',
    badge: '10题 · 约5分钟',
    icon: '📅',
    count: 10,
    durationMin: 0,
    desc: '每天一套轻量练习，打卡领星星，保持手感不费眼',
  },
  midterm: {
    label: '期中模拟卷',
    badge: '20题 · 100分 · 15分钟',
    icon: '📘',
    count: 20,
    durationMin: 15,
    desc: '还原学校期中测试题型，带答题卡跳转与倒计时交卷批改',
  },
  final: {
    label: '期末冲刺卷',
    badge: '25题 · 100分 · 20分钟',
    icon: '🏆',
    count: 25,
    durationMin: 20,
    desc: '全册综合冲刺，覆盖字词、古诗、阅读、应用题与英语综合',
  },
  wrong: {
    label: '错题重考',
    badge: '专攻薄弱项',
    icon: '📕',
    count: 15,
    durationMin: 0,
    desc: '把做错的题再考一遍，做对后自动移出错题本',
  },
};

export function calcGradeLetter(percent: number): ExamGradeLetter {
  if (percent >= 90) return 'A+';
  if (percent >= 80) return 'A';
  if (percent >= 60) return 'B';
  return 'C';
}
