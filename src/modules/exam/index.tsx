import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { loadGradeHanzi, type HanziItem } from '../../core/hanziData';
import { beep, confetti } from '../../core/sfx';
import { speakSeq, speakZh, stopAllSpeech } from '../../core/speech';
import { addStars } from '../../core/stars';
import { recordEvent, recordWrong } from '../../core/telemetry';
import { generateExamPaper } from './examGenerator';
import {
  clearExamWrongs,
  getTodayDateKey,
  isDailyDoneToday,
  loadDailyState,
  loadExamHistory,
  loadExamPrefs,
  loadExamWrongs,
  markDailyCompleted,
  recordExamWrongs,
  removeExamWrongBySigs,
  saveExamPrefs,
  saveExamRecord,
  syncExamStateWithCloud,
} from './examStore';
import {
  calcGradeLetter,
  GRADE_LABELS,
  MODE_META,
  SUBJECT_META,
  type ExamDailyState,
  type ExamGrade,
  type ExamGradeLetter,
  type ExamMode,
  type ExamPaper,
  type ExamQuestion,
  type ExamRecord,
  type ExamSubject,
  type ExamTerm,
  type ExamWrongItem,
} from './examTypes';
import './exam.css';

type ViewMode = 'lobby' | 'taking' | 'result' | 'history';
type HistoryTab = 'records' | 'wrongs';

interface GradedResult {
  paper: ExamPaper;
  answers: Record<string, string>;
  score: number;
  totalPoints: number;
  correctCount: number;
  wrongItems: Array<{ question: ExamQuestion; userAnswer: string }>;
  conqueredCount: number;
  gradeLetter: ExamGradeLetter;
  durationSec: number;
  starsEarned: number;
  autoSubmitted: boolean;
}

const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;
const GRADES: ExamGrade[] = [1, 2, 3, 4, 5, 6];
const SUBJECTS: ExamSubject[] = ['mixed', 'chinese', 'math', 'english'];

function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

function formatDurationZh(sec: number): string {
  const s = Math.max(1, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  if (m <= 0) return `${r} 秒`;
  return r > 0 ? `${m} 分 ${r} 秒` : `${m} 分钟`;
}

function formatShortDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${m}-${day} ${hh}:${mm}`;
}

function gradeBadgeLabel(letter: ExamGradeLetter): { text: string; cls: string } {
  if (letter === 'A+') return { text: 'A+ 优秀', cls: 'ex-grade-aplus' };
  if (letter === 'A') return { text: 'A 良好', cls: 'ex-grade-a' };
  if (letter === 'B') return { text: 'B 合格', cls: 'ex-grade-b' };
  return { text: '继续加油', cls: 'ex-grade-c' };
}

function calcStars(mode: ExamMode, percent: number, conqueredCount: number): number {
  if (mode === 'wrong') {
    return Math.min(12, Math.max(2, conqueredCount * 2));
  }
  if (mode === 'daily') {
    if (percent >= 90) return 6;
    if (percent >= 80) return 5;
    if (percent >= 60) return 4;
    return 3;
  }
  if (mode === 'midterm') {
    if (percent >= 90) return 12;
    if (percent >= 80) return 9;
    if (percent >= 60) return 7;
    return 5;
  }
  // final
  if (percent >= 90) return 15;
  if (percent >= 80) return 12;
  if (percent >= 60) return 9;
  return 6;
}

function speakQuestionPrompt(q: ExamQuestion): void {
  if (q.audioLang === 'en' && q.audioText) {
    speakSeq([{ text: q.audioText }]);
    return;
  }
  const raw = q.audioText || q.prompt;
  const cleaned = raw
    .replace(/（\s*）/g, '，括号，')
    .replace(/\(\s*\)/g, '，括号，')
    .replace(/_{2,}/g, '，填空，')
    .replace(/×/g, '乘以')
    .replace(/÷/g, '除以')
    .replace(/……/g, '余');
  speakZh(cleaned);
}

export default function ExamIsland() {
  const initialPrefs = useMemo(() => loadExamPrefs(), []);
  const [grade, setGrade] = useState<ExamGrade>(initialPrefs.grade);
  const [term, setTerm] = useState<ExamTerm>(initialPrefs.term);
  const [subject, setSubject] = useState<ExamSubject>(initialPrefs.subject);

  const [view, setView] = useState<ViewMode>('lobby');
  const [historyTab, setHistoryTab] = useState<HistoryTab>('records');
  const [loadingPaper, setLoadingPaper] = useState(false);

  const [dailyState, setDailyState] = useState<ExamDailyState>(() => loadDailyState());
  const [history, setHistory] = useState<ExamRecord[]>(() => loadExamHistory());
  const [wrongs, setWrongs] = useState<ExamWrongItem[]>(() => loadExamWrongs());
  const [cloudSynced, setCloudSynced] = useState(false);

  const runCloudSync = useCallback(async () => {
    const synced = await syncExamStateWithCloud();
    if (synced) {
      setHistory(synced.history);
      setWrongs(synced.wrongs);
      setDailyState(synced.dailyState);
      setCloudSynced(true);
    }
  }, []);

  useEffect(() => {
    void runCloudSync();
    const onOnline = () => void runCloudSync();
    const onVis = () => {
      if (document.visibilityState === 'visible') void runCloudSync();
    };
    window.addEventListener('online', onOnline);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.removeEventListener('online', onOnline);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [runCloudSync]);

  // 考场状态
  const [paper, setPaper] = useState<ExamPaper | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [curIndex, setCurIndex] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [showSubmitConfirm, setShowSubmitConfirm] = useState(false);
  const [showExitConfirm, setShowExitConfirm] = useState(false);

  // 批改结果状态
  const [result, setResult] = useState<GradedResult | null>(null);
  const [reviewFilter, setReviewFilter] = useState<'all' | 'wrong'>('all');

  const hanziCacheRef = useRef<Map<ExamGrade, HanziItem[]>>(new Map());
  const submittedRef = useRef(false);
  const answersRef = useRef(answers);
  answersRef.current = answers;
  const elapsedRef = useRef(elapsedSec);
  elapsedRef.current = elapsedSec;

  // 保存偏好
  useEffect(() => {
    saveExamPrefs({ grade, term, subject });
  }, [grade, term, subject]);

  // 离开模块时停止语音
  useEffect(() => {
    return () => {
      stopAllSpeech();
    };
  }, []);

  // 切题或切视图时停止上一条语音
  useEffect(() => {
    stopAllSpeech();
  }, [curIndex, view]);

  const ensureHanziPool = useCallback(async (g: ExamGrade): Promise<HanziItem[]> => {
    const cached = hanziCacheRef.current.get(g);
    if (cached) return cached;
    try {
      const list = await loadGradeHanzi(g);
      hanziCacheRef.current.set(g, list);
      return list;
    } catch {
      return [];
    }
  }, []);

  // 后台预热当前年级人教版字库
  useEffect(() => {
    void ensureHanziPool(grade);
  }, [grade, ensureHanziPool]);

  const gradePaper = useCallback(
    (targetPaper: ExamPaper, userAnswers: Record<string, string>, durationSec: number, autoSubmitted: boolean) => {
      if (submittedRef.current) return;
      submittedRef.current = true;
      stopAllSpeech();

      let score = 0;
      let correctCount = 0;
      const wrongList: Array<{ question: ExamQuestion; userAnswer: string }> = [];
      const correctSigs: string[] = [];

      for (const q of targetPaper.questions) {
        const ua = userAnswers[q.id] || '';
        if (ua === q.answer) {
          score += q.points;
          correctCount += 1;
          correctSigs.push(q.sig);
        } else {
          wrongList.push({ question: q, userAnswer: ua });
        }
      }

      const percent =
        targetPaper.totalPoints > 0 ? Math.round((score / targetPaper.totalPoints) * 100) : 0;
      const gradeLetter = calcGradeLetter(percent);

      // 错题本联动
      let nextWrongs = loadExamWrongs();
      let conqueredCount = 0;
      if (targetPaper.mode === 'wrong') {
        const before = nextWrongs.length;
        nextWrongs = removeExamWrongBySigs(correctSigs);
        conqueredCount = Math.max(0, before - nextWrongs.length);
      }
      if (wrongList.length > 0) {
        nextWrongs = recordExamWrongs(wrongList, targetPaper.grade, targetPaper.term);
      }
      setWrongs(nextWrongs);

      // 每日一练打卡
      if (targetPaper.mode === 'daily') {
        setDailyState(markDailyCompleted());
      }

      const starsEarned = calcStars(targetPaper.mode, percent, conqueredCount);
      addStars(starsEarned);

      if (percent >= 80) {
        beep('ok');
        confetti(percent >= 90 ? 44 : 26);
      } else {
        beep('ok');
      }

      const rec: ExamRecord = {
        id: `rec-${Date.now()}`,
        title: targetPaper.title,
        mode: targetPaper.mode,
        subject: targetPaper.subject,
        grade: targetPaper.grade,
        term: targetPaper.term,
        score,
        totalPoints: targetPaper.totalPoints,
        correctCount,
        totalQuestions: targetPaper.questions.length,
        gradeLetter,
        durationSec: Math.max(1, durationSec),
        starsEarned,
        finishedAt: new Date().toISOString(),
      };
      setHistory(saveExamRecord(rec));
      void runCloudSync();

      // 无感上报家长看板
      recordEvent({
        module: 'exam',
        action: 'exam-finish',
        title: targetPaper.title,
        score,
        total: targetPaper.totalPoints,
        stars: starsEarned,
        detail: `${gradeLetter} · 答对 ${correctCount}/${targetPaper.questions.length} · 用时 ${formatDurationZh(durationSec)}`,
      });
      wrongList.slice(0, 10).forEach(({ question, userAnswer }) => {
        recordWrong({
          module: 'exam',
          category: `${GRADE_LABELS[targetPaper.grade]}${targetPaper.term} · ${question.section}`,
          question: question.prompt,
          correctAnswer: question.answer,
          userAnswer: userAnswer || '未作答',
        });
      });

      setResult({
        paper: targetPaper,
        answers: { ...userAnswers },
        score,
        totalPoints: targetPaper.totalPoints,
        correctCount,
        wrongItems: wrongList,
        conqueredCount,
        gradeLetter,
        durationSec: Math.max(1, durationSec),
        starsEarned,
        autoSubmitted,
      });
      setReviewFilter(wrongList.length > 0 ? 'wrong' : 'all');
      setShowSubmitConfirm(false);
      setShowExitConfirm(false);
      setView('result');
    },
    [runCloudSync],
  );

  // 考试计时器（计时 / 倒计时自动交卷）
  useEffect(() => {
    if (view !== 'taking' || !paper) return;
    const limit = paper.durationLimitSec;
    const timer = window.setInterval(() => {
      setElapsedSec((prev) => {
        const next = prev + 1;
        if (limit > 0 && next >= limit) {
          window.clearInterval(timer);
          gradePaper(paper, answersRef.current, limit, true);
        }
        return next;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [view, paper, gradePaper]);

  const startExam = useCallback(
    async (
      mode: ExamMode,
      opts?: { freshSeed?: boolean; overrideSubject?: ExamSubject; customWrongs?: ExamWrongItem[] },
    ) => {
      setLoadingPaper(true);
      stopAllSpeech();
      try {
        const targetSubj = opts?.overrideSubject ?? subject;
        const needHanzi = mode !== 'wrong' && (targetSubj === 'chinese' || targetSubj === 'mixed');
        const hanziPool = needHanzi ? await ensureHanziPool(grade) : [];

        const seed =
          mode === 'daily' && !opts?.freshSeed
            ? `daily-${getTodayDateKey()}-g${grade}-${term}-${targetSubj}`
            : `${mode}-${Date.now()}-${Math.random()}`;

        const nextPaper = generateExamPaper({
          mode,
          subject: targetSubj,
          grade,
          term,
          hanziPool,
          seed,
          wrongItems: mode === 'wrong' ? (opts?.customWrongs ?? loadExamWrongs()) : undefined,
        });

        if (!nextPaper.questions.length) {
          return;
        }
        submittedRef.current = false;
        setPaper(nextPaper);
        setAnswers({});
        setCurIndex(0);
        setElapsedSec(0);
        setShowSubmitConfirm(false);
        setShowExitConfirm(false);
        setResult(null);
        setView('taking');
      } finally {
        setLoadingPaper(false);
      }
    },
    [grade, term, subject, ensureHanziPool],
  );

  const handleChooseOption = (qId: string, option: string) => {
    setAnswers((prev) => ({ ...prev, [qId]: option }));
    setShowSubmitConfirm(false);
  };

  const handleRequestSubmit = () => {
    if (!paper) return;
    const unanswered = paper.questions.filter((q) => !answers[q.id]);
    if (unanswered.length > 0 && !showSubmitConfirm) {
      setShowSubmitConfirm(true);
      return;
    }
    gradePaper(paper, answers, elapsedRef.current, false);
  };

  const dailyDoneToday = isDailyDoneToday(dailyState);
  const currentQ = paper ? paper.questions[curIndex] : null;
  const answeredCount = paper ? paper.questions.filter((q) => Boolean(answers[q.id])).length : 0;
  const unansweredIndices = useMemo(() => {
    if (!paper) return [];
    return paper.questions
      .map((q, idx) => (!answers[q.id] ? idx : -1))
      .filter((idx) => idx >= 0);
  }, [paper, answers]);

  const sectionBreakdown = useMemo(() => {
    if (!result) return [];
    const map = new Map<string, { section: string; ok: number; total: number }>();
    for (const q of result.paper.questions) {
      const entry = map.get(q.section) || { section: q.section, ok: 0, total: 0 };
      entry.total += 1;
      if (result.answers[q.id] === q.answer) entry.ok += 1;
      map.set(q.section, entry);
    }
    return Array.from(map.values());
  }, [result]);

  const historyStats = useMemo(() => {
    if (!history.length) return { count: 0, avg: 0, best: 0 };
    const percents = history.map((h) =>
      h.totalPoints > 0 ? Math.round((h.score / h.totalPoints) * 100) : 0,
    );
    const sum = percents.reduce((a, b) => a + b, 0);
    return {
      count: history.length,
      avg: Math.round(sum / history.length),
      best: Math.max(...percents),
    };
  }, [history]);

  /* ==================== 视图 1：考试大厅 ==================== */
  if (view === 'lobby') {
    return (
      <div className="ex-root">
        {/* 顶部打卡与错题状态栏（与 .panel-card 严格同宽） */}
        <div className="ex-top-strip">
          <div className="ex-top-left">
            <span className={`ex-streak-pill ${dailyDoneToday ? 'done' : ''}`}>
              {dailyDoneToday ? '✅ 今日已打卡' : '📅 今日待打卡'} · 🔥 连续 {dailyState.streakDays} 天
              {cloudSynced ? ' · ☁️已同步' : ''}
            </span>
          </div>
          <div className="ex-top-actions">
            <button
              type="button"
              className={`ex-mini-btn ${wrongs.length > 0 ? 'has-wrong' : ''}`}
              onClick={() => {
                setHistoryTab('wrongs');
                setView('history');
              }}
            >
              📕 错题本 {wrongs.length > 0 ? `(${wrongs.length})` : ''}
            </button>
            <button
              type="button"
              className="ex-mini-btn"
              onClick={() => {
                setHistoryTab('records');
                setView('history');
              }}
            >
              📈 成绩单 {history.length > 0 ? `(${history.length})` : ''}
            </button>
          </div>
        </div>

        <div className="panel-card ex-lobby-card">
          <div className="ex-hero">
            <div className="ex-hero-title">📝 小学考试天地</div>
            <div className="ex-hero-sub">
              同步人教版字词 · 数学动态出题 · 英语听读语法 · 交卷即批改讲解析
            </div>
          </div>

          {/* 年级与学期选择 */}
          <div className="ex-filter-group">
            <div className="ex-filter-label">1. 选择年级与学期</div>
            <div className="ex-grade-row">
              {GRADES.map((g) => (
                <button
                  key={g}
                  type="button"
                  className={`ex-chip ${grade === g ? 'on' : ''}`}
                  onClick={() => setGrade(g)}
                >
                  {GRADE_LABELS[g]}
                </button>
              ))}
            </div>
            <div className="ex-term-row">
              {(['上', '下'] as ExamTerm[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  className={`ex-chip ex-chip-term ${term === t ? 'on' : ''}`}
                  onClick={() => setTerm(t)}
                >
                  {GRADE_LABELS[grade]}
                  {t}册
                </button>
              ))}
            </div>
          </div>

          {/* 科目选择 */}
          <div className="ex-filter-group">
            <div className="ex-filter-label">2. 选择考试科目</div>
            <div className="ex-subject-grid">
              {SUBJECTS.map((s) => {
                const m = SUBJECT_META[s];
                return (
                  <button
                    key={s}
                    type="button"
                    className={`ex-subj-btn ${subject === s ? 'on' : ''}`}
                    onClick={() => setSubject(s)}
                  >
                    <span className="ex-subj-ico">{m.icon}</span>
                    <span className="ex-subj-name">{m.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 三大考试模式卡片 */}
          <div className="ex-filter-group">
            <div className="ex-filter-label">
              3. 开始测试（当前：{GRADE_LABELS[grade]}
              {term}册 · {SUBJECT_META[subject].label}）
            </div>
            <div className="ex-mode-grid">
              {(['daily', 'midterm', 'final'] as const).map((m) => {
                const info = MODE_META[m];
                return (
                  <div key={m} className={`ex-mode-card ex-mode-${m}`}>
                    <div className="ex-mode-head">
                      <span className="ex-mode-ico">{info.icon}</span>
                      <div>
                        <div className="ex-mode-title">{info.label}</div>
                        <div className="ex-mode-badge">{info.badge}</div>
                      </div>
                    </div>
                    <p className="ex-mode-desc">{info.desc}</p>
                    <div className="ex-mode-foot">
                      <button
                        type="button"
                        className="ex-start-btn"
                        disabled={loadingPaper}
                        onClick={() => void startExam(m)}
                      >
                        {loadingPaper
                          ? '正在组卷…'
                          : m === 'daily' && dailyDoneToday
                            ? '再练今日卷'
                            : `开始${info.label}`}
                      </button>
                      {m === 'daily' && (
                        <button
                          type="button"
                          className="ex-fresh-btn"
                          disabled={loadingPaper}
                          onClick={() => void startExam('daily', { freshSeed: true })}
                        >
                          换一套新卷
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 错题攻坚快捷入口 */}
          {wrongs.length > 0 && (
            <div className="ex-wrong-banner">
              <div>
                <div className="ex-wrong-banner-t">
                  📕 错题本里有 <strong>{wrongs.length}</strong> 道待攻克错题
                </div>
                <div className="ex-wrong-banner-s">
                  一键重新组卷，答对后自动移出错题本，还能赚额外星星！
                </div>
              </div>
              <button
                type="button"
                className="ex-wrong-go"
                disabled={loadingPaper}
                onClick={() => void startExam('wrong')}
              >
                立刻错题重考
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  /* ==================== 视图 2：考场答题 ==================== */
  if (view === 'taking' && paper && currentQ) {
    const isTimed = paper.durationLimitSec > 0;
    const remainSec = isTimed ? Math.max(0, paper.durationLimitSec - elapsedSec) : 0;
    const lowTime = isTimed && remainSec <= 120;
    const selectedOpt = answers[currentQ.id] || '';

    return (
      <div className="ex-root">
        {/* 顶部文字状态栏：严格使用 .dt-meta-bar（非 .quiz-bar） */}
        <div className="dt-meta-bar ex-exam-bar">
          <div className="ex-exam-bar-left">
            <span className="ex-bar-title">{paper.title}</span>
            <span className="ex-bar-prog">
              已答 <b>{answeredCount}</b> / {paper.questions.length}
            </span>
          </div>
          <div className="ex-exam-bar-right">
            <span className={`ex-timer-pill ${lowTime ? 'warn' : ''}`}>
              ⏱ {isTimed ? `剩 ${formatClock(remainSec)}` : formatClock(elapsedSec)}
            </span>
            <button type="button" className="ex-submit-top" onClick={handleRequestSubmit}>
              交卷批改
            </button>
          </div>
        </div>

        {/* 答题卡导航条 */}
        <div className="ex-sheet-wrap" aria-label="答题卡">
          {paper.questions.map((q, idx) => {
            const done = Boolean(answers[q.id]);
            const active = idx === curIndex;
            return (
              <button
                key={q.id}
                type="button"
                className={`ex-sheet-dot ${done ? 'done' : ''} ${active ? 'active' : ''}`}
                onClick={() => {
                  setCurIndex(idx);
                  setShowSubmitConfirm(false);
                }}
              >
                {idx + 1}
              </button>
            );
          })}
        </div>

        {/* 未答提醒确认条（柔和内联，不弹窗打断） */}
        {showSubmitConfirm && (
          <div className="ex-confirm-bar">
            <div className="ex-confirm-text">
              还有 <b>{unansweredIndices.length}</b> 道题没填（第{' '}
              {unansweredIndices.slice(0, 6).map((i) => (
                <button
                  key={i}
                  type="button"
                  className="ex-jump-link"
                  onClick={() => {
                    setCurIndex(i);
                    setShowSubmitConfirm(false);
                  }}
                >
                  {i + 1}
                </button>
              ))}
              {unansweredIndices.length > 6 ? ' 等' : ''} 题），确定直接交卷吗？
            </div>
            <div className="ex-confirm-btns">
              <button
                type="button"
                className="ex-btn-ghost"
                onClick={() => {
                  if (unansweredIndices.length) setCurIndex(unansweredIndices[0]);
                  setShowSubmitConfirm(false);
                }}
              >
                去补答
              </button>
              <button
                type="button"
                className="ex-btn-primary"
                onClick={() => gradePaper(paper, answers, elapsedRef.current, false)}
              >
                直接交卷
              </button>
            </div>
          </div>
        )}

        {showExitConfirm && (
          <div className="ex-confirm-bar warn">
            <div className="ex-confirm-text">确定退出当前试卷吗？已选答案将不会保存。</div>
            <div className="ex-confirm-btns">
              <button
                type="button"
                className="ex-btn-ghost"
                onClick={() => setShowExitConfirm(false)}
              >
                继续答题
              </button>
              <button
                type="button"
                className="ex-btn-danger"
                onClick={() => {
                  stopAllSpeech();
                  setShowExitConfirm(false);
                  setView('lobby');
                }}
              >
                退出考场
              </button>
            </div>
          </div>
        )}

        {/* 主题目卡片 */}
        <div className="panel-card ex-q-card">
          <div className="ex-q-meta">
            <span className="ex-q-sec">{currentQ.section}</span>
            <div className="ex-q-meta-r">
              <span className="ex-q-pts">{currentQ.points} 分</span>
              <span className="ex-q-num">
                第 {curIndex + 1} / {paper.questions.length} 题
              </span>
              <button
                type="button"
                className="ex-speak-btn"
                onClick={() => speakQuestionPrompt(currentQ)}
              >
                🔊 {currentQ.audioLang === 'en' ? '听英语' : '读题'}
              </button>
            </div>
          </div>

          {/* 阅读理解短文卡片 */}
          {currentQ.passage && (
            <div className="ex-passage-box">
              <div className="ex-passage-head">
                <span>📖 阅读短文：{currentQ.passage.title}</span>
                <button
                  type="button"
                  className="ex-passage-read"
                  onClick={() =>
                    speakZh(`${currentQ.passage!.title}。${currentQ.passage!.body}`)
                  }
                >
                  🔊 朗读短文
                </button>
              </div>
              <p className="ex-passage-body">{currentQ.passage.body}</p>
            </div>
          )}

          {/* 题干 */}
          <div className="ex-q-prompt">{currentQ.prompt}</div>

          {/* 四个大按钮选项 */}
          <div className="ex-opts-grid">
            {currentQ.options.map((opt, idx) => {
              const chosen = selectedOpt === opt;
              return (
                <button
                  key={`${currentQ.id}-opt-${idx}`}
                  type="button"
                  className={`ex-opt-btn ${chosen ? 'chosen' : ''}`}
                  onClick={() => handleChooseOption(currentQ.id, opt)}
                >
                  <span className="ex-opt-letter">{OPTION_LETTERS[idx]}</span>
                  <span className="ex-opt-text">{opt}</span>
                </button>
              );
            })}
          </div>

          {/* 底部翻题控制 */}
          <div className="ex-q-nav">
            <button
              type="button"
              className="ex-nav-btn"
              disabled={curIndex === 0}
              onClick={() => setCurIndex((i) => Math.max(0, i - 1))}
            >
              ← 上一题
            </button>

            <button
              type="button"
              className="ex-exit-link"
              onClick={() => setShowExitConfirm(true)}
            >
              退出考场
            </button>

            {curIndex < paper.questions.length - 1 ? (
              <button
                type="button"
                className="ex-nav-btn primary"
                onClick={() => setCurIndex((i) => Math.min(paper.questions.length - 1, i + 1))}
              >
                下一题 →
              </button>
            ) : (
              <button
                type="button"
                className="ex-nav-btn finish"
                onClick={handleRequestSubmit}
              >
                ✅ 交卷批改
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  /* ==================== 视图 3：成绩单与逐题解析 ==================== */
  if (view === 'result' && result) {
    const percent =
      result.totalPoints > 0 ? Math.round((result.score / result.totalPoints) * 100) : 0;
    const badge = gradeBadgeLabel(result.gradeLetter);
    const reviewQuestions =
      reviewFilter === 'wrong'
        ? result.paper.questions.filter((q) => result.answers[q.id] !== q.answer)
        : result.paper.questions;

    return (
      <div className="ex-root">
        <div className="panel-card ex-res-card">
          {result.autoSubmitted && (
            <div className="ex-auto-tip">⏰ 考试时间到，系统已自动为你交卷批改！</div>
          )}

          <div className="ex-res-top">
            <div className="ex-score-ring">
              <div className="ex-score-val">{result.score}</div>
              <div className="ex-score-max">/ {result.totalPoints} 分</div>
            </div>
            <div className="ex-res-info">
              <div className="ex-res-title">{result.paper.title}</div>
              <div className="ex-res-badges">
                <span className={`ex-grade-pill ${badge.cls}`}>{badge.text}</span>
                <span className="ex-star-pill">+{result.starsEarned} ⭐</span>
                <span className="ex-meta-pill">
                  答对 {result.correctCount} / {result.paper.questions.length} 题
                </span>
                <span className="ex-meta-pill">⏱ {formatDurationZh(result.durationSec)}</span>
              </div>
              <div className="ex-res-praise">
                {percent >= 90
                  ? '太棒了！考场小冠军，基础扎实又细心！'
                  : percent >= 80
                    ? '成绩很不错！再看看错题解析就能冲满分啦！'
                    : percent >= 60
                      ? '顺利过关！把错题再重做一遍会进步飞快！'
                      : '勇敢完成整套试卷就是进步，听一听解析再挑战一次吧！'}
              </div>
              {result.paper.mode === 'wrong' && result.conqueredCount > 0 && (
                <div className="ex-conquer-tip">
                  🎉 太厉害了！本次攻克并移除了 <b>{result.conqueredCount}</b> 道错题！
                </div>
              )}
            </div>
          </div>

          {/* 分板块得分统计 */}
          <div className="ex-sec-stats">
            {sectionBreakdown.map((sb) => (
              <div key={sb.section} className="ex-sec-chip">
                <span className="ex-sec-name">{sb.section}</span>
                <span className={`ex-sec-val ${sb.ok === sb.total ? 'all-ok' : ''}`}>
                  {sb.ok}/{sb.total}
                </span>
              </div>
            ))}
          </div>

          {/* 操作按钮 */}
          <div className="ex-res-actions">
            {result.wrongItems.length > 0 && (
              <button
                type="button"
                className="ex-act-btn wrong"
                onClick={() =>
                  void startExam('wrong', {
                    customWrongs: result.wrongItems.map((w) => ({
                      sig: w.question.sig,
                      question: w.question,
                      grade: result.paper.grade,
                      term: result.paper.term,
                      wrongCount: 1,
                      lastWrongAt: new Date().toISOString(),
                      lastUserAnswer: w.userAnswer || '未作答',
                    })),
                  })
                }
              >
                📕 立刻重做这 {result.wrongItems.length} 道错题
              </button>
            )}
            {result.paper.mode !== 'wrong' && (
              <button
                type="button"
                className="ex-act-btn primary"
                onClick={() =>
                  void startExam(result.paper.mode, {
                    freshSeed: true,
                    overrideSubject: result.paper.subject,
                  })
                }
              >
                🔄 再考一套新卷
              </button>
            )}
            <button
              type="button"
              className="ex-act-btn ghost"
              onClick={() => {
                stopAllSpeech();
                setView('lobby');
              }}
            >
              🏠 返回考试大厅
            </button>
          </div>
        </div>

        {/* 逐题解析列表 */}
        <div className="panel-card ex-review-card">
          <div className="ex-review-head">
            <div className="ex-review-title">📋 逐题批改与解析</div>
            <div className="ex-review-tabs">
              <button
                type="button"
                className={`ex-rtab ${reviewFilter === 'all' ? 'on' : ''}`}
                onClick={() => setReviewFilter('all')}
              >
                全部 ({result.paper.questions.length})
              </button>
              <button
                type="button"
                className={`ex-rtab ${reviewFilter === 'wrong' ? 'on' : ''}`}
                onClick={() => setReviewFilter('wrong')}
              >
                只看错题 ({result.wrongItems.length})
              </button>
            </div>
          </div>

          {reviewQuestions.length === 0 ? (
            <div className="ex-all-correct">🎉 满分全对！一道错题都没有，给你点个大大的赞！</div>
          ) : (
            <div className="ex-review-list">
              {reviewQuestions.map((q) => {
                const origIdx = result.paper.questions.findIndex((x) => x.id === q.id);
                const ua = result.answers[q.id] || '';
                const ok = ua === q.answer;
                return (
                  <div key={q.id} className={`ex-rev-item ${ok ? 'ok' : 'no'}`}>
                    <div className="ex-rev-top">
                      <span className="ex-rev-idx">
                        第 {origIdx + 1} 题 · {q.section}
                      </span>
                      <span className={`ex-rev-flag ${ok ? 'ok' : 'no'}`}>
                        {ok ? `✓ +${q.points}分` : '✗ 答错了'}
                      </span>
                    </div>
                    <div className="ex-rev-prompt">{q.prompt}</div>
                    <div className="ex-rev-ans">
                      <span>
                        你的选择：
                        <b className={ok ? 'ex-c-ok' : 'ex-c-no'}>{ua || '（未作答）'}</b>
                      </span>
                      {!ok && (
                        <span>
                          正确答案：<b className="ex-c-ok">{q.answer}</b>
                        </span>
                      )}
                    </div>
                    <div className="ex-rev-exp">
                      <span>💡 {q.explain}</span>
                      <button
                        type="button"
                        className="ex-exp-speak"
                        onClick={() => speakZh(q.explain)}
                      >
                        🔊 听解析
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    );
  }

  /* ==================== 视图 4：历史成绩单 & 错题本 ==================== */
  return (
    <div className="ex-root">
      <div className="ex-top-strip">
        <div className="ex-top-left">
          <button type="button" className="ex-mini-btn" onClick={() => setView('lobby')}>
            ← 返回考试大厅
          </button>
        </div>
        <div className="ex-top-actions">
          <button
            type="button"
            className={`ex-mini-btn ${historyTab === 'records' ? 'active' : ''}`}
            onClick={() => setHistoryTab('records')}
          >
            📈 成绩单 ({history.length})
          </button>
          <button
            type="button"
            className={`ex-mini-btn ${historyTab === 'wrongs' ? 'active' : ''}`}
            onClick={() => setHistoryTab('wrongs')}
          >
            📕 错题本 ({wrongs.length})
          </button>
        </div>
      </div>

      <div className="panel-card ex-hist-card">
        {historyTab === 'records' ? (
          <>
            <div className="ex-hist-head">
              <div className="ex-hist-title">📈 历次考试成绩档案</div>
              {historyStats.count > 0 && (
                <div className="ex-hist-kpi">
                  <span>共考 {historyStats.count} 次</span>
                  <span>平均 {historyStats.avg} 分</span>
                  <span>最高 {historyStats.best} 分</span>
                </div>
              )}
            </div>
            {history.length === 0 ? (
              <div className="ex-empty">还没有考试记录，快去完成一次每日一练或模拟卷吧！</div>
            ) : (
              <div className="ex-rec-list">
                {history.map((rec) => {
                  const badge = gradeBadgeLabel(rec.gradeLetter);
                  return (
                    <div key={rec.id} className="ex-rec-row">
                      <div className="ex-rec-main">
                        <div className="ex-rec-title">{rec.title}</div>
                        <div className="ex-rec-sub">
                          {formatShortDate(rec.finishedAt)} · 答对 {rec.correctCount}/
                          {rec.totalQuestions} · 用时 {formatDurationZh(rec.durationSec)} · +
                          {rec.starsEarned}⭐
                        </div>
                      </div>
                      <div className="ex-rec-score">
                        <span className="ex-rec-num">{rec.score}分</span>
                        <span className={`ex-grade-pill sm ${badge.cls}`}>{badge.text}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        ) : (
          <>
            <div className="ex-hist-head">
              <div className="ex-hist-title">📕 个人错题本（共 {wrongs.length} 题）</div>
              <div className="ex-wrong-tools">
                {wrongs.length > 0 && (
                  <>
                    <button
                      type="button"
                      className="ex-wrong-go sm"
                      onClick={() => void startExam('wrong')}
                    >
                      📕 一键错题重考
                    </button>
                    <button
                      type="button"
                      className="ex-btn-ghost sm"
                      onClick={() => {
                        setWrongs(clearExamWrongs());
                        void runCloudSync();
                      }}
                    >
                      清空
                    </button>
                  </>
                )}
              </div>
            </div>
            {wrongs.length === 0 ? (
              <div className="ex-empty">错题本空空如也！保持这个好状态继续加油！</div>
            ) : (
              <div className="ex-review-list">
                {wrongs.map((w) => (
                  <div key={w.sig} className="ex-rev-item no">
                    <div className="ex-rev-top">
                      <span className="ex-rev-idx">
                        {GRADE_LABELS[w.grade]}
                        {w.term}册 · {w.question.section} · 错 {w.wrongCount} 次
                      </span>
                      <button
                        type="button"
                        className="ex-drop-btn"
                        onClick={() => {
                          setWrongs(removeExamWrongBySigs([w.sig]));
                          void runCloudSync();
                        }}
                      >
                        ✓ 已掌握
                      </button>
                    </div>
                    <div className="ex-rev-prompt">{w.question.prompt}</div>
                    <div className="ex-rev-ans">
                      <span>
                        上次选：<b className="ex-c-no">{w.lastUserAnswer}</b>
                      </span>
                      <span>
                        正确答案：<b className="ex-c-ok">{w.question.answer}</b>
                      </span>
                    </div>
                    <div className="ex-rev-exp">
                      <span>💡 {w.question.explain}</span>
                      <button
                        type="button"
                        className="ex-exp-speak"
                        onClick={() => speakZh(w.question.explain)}
                      >
                        🔊 听解析
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
