import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { setAiVoiceOverride, type AiVoiceOverride } from '../../core/aiTts';
import { beep, confetti } from '../../core/sfx';
import { speakJa, stopAllSpeech } from '../../core/speech';
import {
  EXAM_MINUTES,
  EXAM_PASS,
  EXAM_SIZE,
  MENKYO_BANK,
  MENKYO_BY_ID,
  buildExamPaper,
  questionsOfCat,
  shuffleArr,
} from './menkyoBank';
import {
  getActiveWrongIds,
  loadMenkyoState,
  recordPracticeAnswer,
  saveMenkyoState,
  syncMenkyoStateWithCloud,
  toggleFlaggedQuestion,
  type MenkyoCloudStatus,
  type MenkyoExamRecord,
  type MenkyoState,
} from './menkyoStore';
import { CN_JP_DIFFS, MENKYO_TRAP_PATTERNS } from './menkyoTraps';
import { MENKYO_CATEGORIES, type MenkyoCatId, type MenkyoQuestion } from './menkyoTypes';
import { MenkyoVisualCard } from './MenkyoVisual';
import './menkyo.css';

type MenkyoTab = 'practice' | 'exam' | 'wrong' | 'traps';

interface VoicePreset {
  id: string;
  label: string;
  rate: number;
  override: AiVoiceOverride;
}

const VOICE_KEY = 'hi_jp_adult_voice_v1';

const VOICE_PRESETS: VoicePreset[] = [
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
    label: '🗼 东京男声 · Puck (Chirp 3 清晰播报)',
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
    id: 'slow-f',
    label: '🐢 慢速清晰女声 (Neural2 · 0.82x)',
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
    label: '🐢 慢速清晰男声 (Neural2 · 0.82x)',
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

function loadSavedVoice(): string {
  try {
    const v = window.localStorage.getItem(VOICE_KEY);
    if (v && VOICE_PRESETS.some((p) => p.id === v)) return v;
  } catch {
    // ignore
  }
  return VOICE_PRESETS[0].id;
}

function renderJaWithTrap(ja: string, trap?: string, reveal?: boolean) {
  if (!reveal || !trap) return ja;
  const idx = ja.indexOf(trap);
  if (idx < 0) return ja;
  return (
    <>
      {ja.slice(0, idx)}
      <span className="mk-trap-hl">{trap}</span>
      {ja.slice(idx + trap.length)}
    </>
  );
}

function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

export default function MenkyoModule() {
  const [tab, setTab] = useState<MenkyoTab>('practice');
  const [voiceId, setVoiceId] = useState<string>(loadSavedVoice);
  const [showZh, setShowZh] = useState<boolean>(true);
  const [showVisual, setShowVisual] = useState<boolean>(true);
  const [examShowVisual, setExamShowVisual] = useState<boolean>(false);
  const [autoRead, setAutoRead] = useState<boolean>(false);

  const [state, setState] = useState<MenkyoState>(loadMenkyoState);
  const [cloudStatus, setCloudStatus] = useState<MenkyoCloudStatus>('local');
  const stateRef = useRef<MenkyoState>(state);
  stateRef.current = state;
  const syncTimerRef = useRef<number | null>(null);

  // 分类练习状态
  const [activeCat, setActiveCat] = useState<MenkyoCatId | 'diff' | null>(null);
  const [practiceList, setPracticeList] = useState<MenkyoQuestion[]>([]);
  const [practiceIdx, setPracticeIdx] = useState<number>(0);
  const [practiceChoice, setPracticeChoice] = useState<boolean | null>(null);

  // 错题本状态
  const [wrongFilter, setWrongFilter] = useState<'wrong' | 'flagged'>('wrong');
  const [wrongList, setWrongList] = useState<MenkyoQuestion[]>([]);
  const [wrongIdx, setWrongIdx] = useState<number>(0);
  const [wrongChoice, setWrongChoice] = useState<boolean | null>(null);

  // 模拟考状态
  const [examPhase, setExamPhase] = useState<'intro' | 'running' | 'result'>('intro');
  const [examPaper, setExamPaper] = useState<MenkyoQuestion[]>([]);
  const [examIdx, setExamIdx] = useState<number>(0);
  const [examAnswers, setExamAnswers] = useState<Record<string, boolean>>({});
  const [examLeftSec, setExamLeftSec] = useState<number>(EXAM_MINUTES * 60);
  const [examStartedAt, setExamStartedAt] = useState<number>(0);
  const [lastExamResult, setLastExamResult] = useState<MenkyoExamRecord | null>(null);
  const [reviewOnlyWrong, setReviewOnlyWrong] = useState<boolean>(true);

  const activeVoicePreset = useMemo(
    () => VOICE_PRESETS.find((p) => p.id === voiceId) || VOICE_PRESETS[0],
    [voiceId],
  );

  useEffect(() => {
    setAiVoiceOverride(activeVoicePreset.override);
  }, [activeVoicePreset]);

  useEffect(() => {
    return () => {
      setAiVoiceOverride(null);
      stopAllSpeech();
      if (syncTimerRef.current) window.clearTimeout(syncTimerRef.current);
    };
  }, []);

  const sayJa = useCallback(
    (text: string) => {
      const clean = text.trim();
      if (!clean) return;
      speakJa(clean, activeVoicePreset.rate);
    },
    [activeVoicePreset.rate],
  );

  const runCloudSync = useCallback(async (opts?: { keepalive?: boolean }) => {
    setCloudStatus('syncing');
    const res = await syncMenkyoStateWithCloud(stateRef.current, opts);
    setCloudStatus(res.status);
    if (res.status === 'synced' && res.state) {
      setState(res.state);
      saveMenkyoState(res.state);
    }
  }, []);

  const scheduleCloudSync = useCallback(() => {
    if (syncTimerRef.current) window.clearTimeout(syncTimerRef.current);
    syncTimerRef.current = window.setTimeout(() => {
      void runCloudSync();
    }, 1500);
  }, [runCloudSync]);

  // 首次挂载拉取/合并云端进度
  useEffect(() => {
    void runCloudSync();
    const onHide = () => {
      if (document.visibilityState === 'hidden') {
        void runCloudSync({ keepalive: true });
      }
    };
    document.addEventListener('visibilitychange', onHide);
    return () => document.removeEventListener('visibilitychange', onHide);
  }, [runCloudSync]);

  const updateState = useCallback(
    (updater: (prev: MenkyoState) => MenkyoState) => {
      setState((prev) => {
        const next = updater(prev);
        saveMenkyoState(next);
        stateRef.current = next;
        return next;
      });
      scheduleCloudSync();
    },
    [scheduleCloudSync],
  );

  // 模拟考倒计时
  const finishExam = useCallback(() => {
    if (examPhase !== 'running') return;
    stopAllSpeech();
    let score = 0;
    const wrongIds: string[] = [];
    for (const q of examPaper) {
      const userAns = examAnswers[q.id];
      if (userAns === q.ans) {
        score += 1;
      } else {
        wrongIds.push(q.id);
      }
    }
    const total = examPaper.length;
    const passed = score >= EXAM_PASS;
    const durationSec = Math.max(1, Math.round((Date.now() - examStartedAt) / 1000));
    const rec: MenkyoExamRecord = {
      id: `exam-${Date.now()}`,
      date: new Date().toISOString().slice(0, 16).replace('T', ' '),
      score,
      total,
      passed,
      durationSec,
      wrongIds,
    };

    updateState((prev) => {
      let next = prev;
      for (const q of examPaper) {
        const ok = examAnswers[q.id] === q.ans;
        next = recordPracticeAnswer(next, q.id, ok);
      }
      return {
        ...next,
        exams: [rec, ...next.exams].slice(0, 60),
      };
    });

    setLastExamResult(rec);
    setExamPhase('result');
    if (passed) confetti();
    else beep('no');
  }, [examAnswers, examPaper, examPhase, examStartedAt, updateState]);

  useEffect(() => {
    if (examPhase !== 'running') return;
    const id = window.setInterval(() => {
      setExamLeftSec((sec) => {
        if (sec <= 1) {
          window.clearInterval(id);
          return 0;
        }
        return sec - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [examPhase]);

  useEffect(() => {
    if (examPhase === 'running' && examLeftSec === 0) {
      finishExam();
    }
  }, [examLeftSec, examPhase, finishExam]);

  const activeWrongIds = useMemo(() => getActiveWrongIds(state.wrongs), [state.wrongs]);
  const diffQuestions = useMemo(() => MENKYO_BANK.filter((q) => q.diff), []);

  const startPractice = (cat: MenkyoCatId | 'diff') => {
    stopAllSpeech();
    const list =
      cat === 'diff' ? shuffleArr(diffQuestions) : shuffleArr(questionsOfCat(cat));
    setActiveCat(cat);
    setPracticeList(list);
    setPracticeIdx(0);
    setPracticeChoice(null);
    if (autoRead && list[0]) sayJa(list[0].ja);
  };

  const handlePracticeAnswer = (choice: boolean) => {
    const q = practiceList[practiceIdx];
    if (!q || practiceChoice !== null) return;
    setPracticeChoice(choice);
    const ok = choice === q.ans;
    beep(ok ? 'ok' : 'no');
    updateState((prev) => recordPracticeAnswer(prev, q.id, ok));
  };

  const nextPractice = () => {
    stopAllSpeech();
    if (practiceIdx + 1 < practiceList.length) {
      const next = practiceIdx + 1;
      setPracticeIdx(next);
      setPracticeChoice(null);
      if (autoRead && practiceList[next]) sayJa(practiceList[next].ja);
    } else {
      setActiveCat(null);
    }
  };

  const openWrongMode = (mode: 'wrong' | 'flagged') => {
    stopAllSpeech();
    setWrongFilter(mode);
    const ids = mode === 'wrong' ? activeWrongIds : state.flagged;
    const list = ids.map((id) => MENKYO_BY_ID[id]).filter(Boolean);
    setWrongList(list);
    setWrongIdx(0);
    setWrongChoice(null);
  };

  const handleWrongAnswer = (choice: boolean) => {
    const q = wrongList[wrongIdx];
    if (!q || wrongChoice !== null) return;
    setWrongChoice(choice);
    const ok = choice === q.ans;
    beep(ok ? 'ok' : 'no');
    updateState((prev) => recordPracticeAnswer(prev, q.id, ok));
  };

  const nextWrong = () => {
    stopAllSpeech();
    if (wrongIdx + 1 < wrongList.length) {
      const next = wrongIdx + 1;
      setWrongIdx(next);
      setWrongChoice(null);
      if (autoRead && wrongList[next]) sayJa(wrongList[next].ja);
    } else {
      openWrongMode(wrongFilter);
    }
  };

  const startExam = () => {
    stopAllSpeech();
    const paper = buildExamPaper(EXAM_SIZE);
    setExamPaper(paper);
    setExamIdx(0);
    setExamAnswers({});
    setExamLeftSec(EXAM_MINUTES * 60);
    setExamStartedAt(Date.now());
    setLastExamResult(null);
    setExamPhase('running');
    if (autoRead && paper[0]) sayJa(paper[0].ja);
  };

  const handleVoiceChange = (nextId: string) => {
    setVoiceId(nextId);
    try {
      window.localStorage.setItem(VOICE_KEY, nextId);
    } catch {
      // ignore
    }
    const preset = VOICE_PRESETS.find((p) => p.id === nextId) || VOICE_PRESETS[0];
    setAiVoiceOverride(preset.override);
    stopAllSpeech();
    speakJa('外免切替の知識確認、50問中45問以上の正解で合格です。', preset.rate);
  };

  const switchTab = (next: MenkyoTab) => {
    stopAllSpeech();
    setTab(next);
    if (next === 'wrong') {
      openWrongMode(wrongFilter);
    }
  };

  const curPractice = practiceList[practiceIdx];
  const curWrong = wrongList[wrongIdx];
  const curExamQ = examPaper[examIdx];
  const examAnsweredCount = Object.keys(examAnswers).length;

  return (
    <div className="mk-root">
      {/* 顶部东京日语语音条 */}
      <div className="mk-voice-bar">
        <span className="mk-voice-badge">🚗 日语朗读</span>
        <select
          className="mk-voice-select"
          aria-label="选择日语朗读音色"
          value={voiceId}
          onChange={(e) => handleVoiceChange(e.target.value)}
        >
          {VOICE_PRESETS.map((p) => (
            <option key={p.id} value={p.id}>
              {p.label}
            </option>
          ))}
        </select>
        <button
          type="button"
          className="mk-voice-btn"
          onClick={() => setAutoRead((v) => !v)}
          title="切题时自动朗读日语题干"
        >
          {autoRead ? '🔊 自动读:开' : '🔇 自动读:关'}
        </button>
      </div>

      {/* 进度与云同步概览条 */}
      <div className="mk-coach">
        <div className="mk-coach-chips">
          <span className="mk-chip">
            📚 题库 <b>{MENKYO_BANK.length}</b> 题
          </span>
          <span className="mk-chip">
            ✅ 已练 <b>{state.stats.answeredIds.length}</b>
          </span>
          <span className="mk-chip">
            ❌ 错题 <b>{activeWrongIds.length}</b>
          </span>
          <button
            type="button"
            className={`mk-sync-pill st-${cloudStatus}`}
            onClick={() => void runCloudSync()}
            title="点击立即与云端同步"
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
        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
          <button
            type="button"
            className={`mk-lang-toggle${(tab === 'exam' ? examShowVisual : showVisual) ? ' on' : ''}`}
            onClick={() => {
              if (tab === 'exam') setExamShowVisual((v) => !v);
              else setShowVisual((v) => !v);
            }}
            title="做题时显示交通标志/标线/场景示意图"
          >
            {(tab === 'exam' ? examShowVisual : showVisual) ? '🖼️ 配图:开' : '🖼️ 配图:关'}
          </button>
          <button
            type="button"
            className={`mk-lang-toggle${showZh ? ' on' : ''}`}
            onClick={() => setShowZh((v) => !v)}
          >
            {showZh ? '日中对照' : '纯日语考场'}
          </button>
        </div>
      </div>

      {/* 4 大模式切换 */}
      <div className="island-mode-bar mk-mode-bar" role="tablist" aria-label="外免切替练习模式">
        <button
          type="button"
          className={`imb-btn${tab === 'practice' ? ' active' : ''}`}
          role="tab"
          aria-selected={tab === 'practice'}
          onClick={() => switchTab('practice')}
        >
          📖 分类练习
        </button>
        <button
          type="button"
          className={`imb-btn${tab === 'exam' ? ' active' : ''}`}
          role="tab"
          aria-selected={tab === 'exam'}
          onClick={() => switchTab('exam')}
        >
          📝 50题模考
        </button>
        <button
          type="button"
          className={`imb-btn${tab === 'wrong' ? ' active' : ''}`}
          role="tab"
          aria-selected={tab === 'wrong'}
          onClick={() => switchTab('wrong')}
        >
          🔁 错题本({activeWrongIds.length})
        </button>
        <button
          type="button"
          className={`imb-btn${tab === 'traps' ? ' active' : ''}`}
          role="tab"
          aria-selected={tab === 'traps'}
          onClick={() => switchTab('traps')}
        >
          ⚡ 陷阱速记
        </button>
      </div>

      {/* ===== 模式 1：分类练习 ===== */}
      {tab === 'practice' && (
        <div className="panel-card">
          {!activeCat || !curPractice ? (
            <>
              <div className="dt-meta-bar">
                <span>外免切替 50题新规 · 按《教則》分类练习</span>
                <span className="q-badge">45/50 (90%) 合格</span>
              </div>
              <button
                type="button"
                className="mk-cat-card"
                style={{ width: '100%', background: '#fff8f2', borderColor: '#f5ccb0' }}
                onClick={() => startPractice('diff')}
              >
                <div className="mk-cat-head">
                  <span className="mk-cat-title">🇨🇳⇄🇯🇵 中日交规差异专项（中国司机高频失分）</span>
                  <span className="mk-cat-count">{diffQuestions.length} 题</span>
                </div>
                <span className="mk-cat-desc">
                  靠左通行、红灯禁转、铁道口一律停车、左方优先、行人绝对优先等最容易凭经验答错的题
                </span>
              </button>
              <div className="mk-cat-grid">
                {MENKYO_CATEGORIES.map((cat) => {
                  const list = questionsOfCat(cat.id);
                  const doneCount = list.filter((q) =>
                    state.stats.answeredIds.includes(q.id),
                  ).length;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      className="mk-cat-card"
                      onClick={() => startPractice(cat.id)}
                    >
                      <div className="mk-cat-head">
                        <span className="mk-cat-title">
                          {cat.icon} {cat.title}
                        </span>
                        <span className="mk-cat-count">
                          {doneCount}/{list.length}
                        </span>
                      </div>
                      <span className="mk-cat-desc">{cat.desc}</span>
                    </button>
                  );
                })}
              </div>
            </>
          ) : (
            <>
              <div className="dt-meta-bar">
                <button
                  type="button"
                  className="mk-secondary-btn"
                  style={{ padding: '5px 12px', fontSize: '13px' }}
                  onClick={() => {
                    stopAllSpeech();
                    setActiveCat(null);
                  }}
                >
                  ← 返回分类
                </button>
                <span className="q-badge">
                  第 {practiceIdx + 1} / {practiceList.length} 题
                </span>
              </div>

              <div className="mk-q-card">
                <div className="mk-q-tags">
                  <span className="mk-tag">{curPractice.id}</span>
                  {curPractice.diff && <span className="mk-tag diff">中日规则不同</span>}
                  {curPractice.ref && <span className="mk-tag ref">{curPractice.ref}</span>}
                </div>
                <p className="mk-q-ja">
                  {renderJaWithTrap(curPractice.ja, curPractice.trap, practiceChoice !== null)}
                </p>
                {(showZh || practiceChoice !== null) && (
                  <p className="mk-q-zh">{curPractice.zh}</p>
                )}
                {showVisual && <MenkyoVisualCard question={curPractice} />}
                <div className="mk-q-actions-row">
                  <button
                    type="button"
                    className="mk-mini-btn"
                    onClick={() => sayJa(curPractice.ja)}
                  >
                    🔊 朗读日语
                  </button>
                  <button
                    type="button"
                    className={`mk-mini-btn${state.flagged.includes(curPractice.id) ? ' flagged' : ''}`}
                    onClick={() =>
                      updateState((prev) => toggleFlaggedQuestion(prev, curPractice.id))
                    }
                  >
                    {state.flagged.includes(curPractice.id) ? '🚩 已标有疑问' : '🏳️ 标记有疑问'}
                  </button>
                </div>
              </div>

              <div className="mk-ox-row">
                <button
                  type="button"
                  className={`mk-ox-btn o${
                    practiceChoice !== null
                      ? curPractice.ans === true
                        ? ' correct'
                        : practiceChoice === true
                          ? ' wrong'
                          : ''
                      : ''
                  }`}
                  disabled={practiceChoice !== null}
                  onClick={() => handlePracticeAnswer(true)}
                >
                  <span>○</span>
                  <span className="mk-ox-sub">正确 / 正しい</span>
                </button>
                <button
                  type="button"
                  className={`mk-ox-btn x${
                    practiceChoice !== null
                      ? curPractice.ans === false
                        ? ' correct'
                        : practiceChoice === false
                          ? ' wrong'
                          : ''
                      : ''
                  }`}
                  disabled={practiceChoice !== null}
                  onClick={() => handlePracticeAnswer(false)}
                >
                  <span>×</span>
                  <span className="mk-ox-sub">错误 / 誤り</span>
                </button>
              </div>

              {practiceChoice !== null && (
                <>
                  <div
                    className={`mk-exp-box ${practiceChoice === curPractice.ans ? 'ok' : 'ng'}`}
                  >
                    <div className="mk-exp-head">
                      {practiceChoice === curPractice.ans ? '✅ 回答正确！' : '❌ 回答错误'}
                      {' · '}正确答案：{curPractice.ans ? '○（正确）' : '×（错误）'}
                    </div>
                    <div>{curPractice.exp}</div>
                  </div>
                  <div className="mk-nav-row">
                    <button type="button" className="mk-secondary-btn" onClick={() => sayJa(curPractice.ja)}>
                      🔊 再听一遍
                    </button>
                    <button type="button" className="mk-primary-btn" onClick={nextPractice}>
                      {practiceIdx + 1 < practiceList.length ? '下一题 →' : '完成本组'}
                    </button>
                  </div>
                </>
              )}
            </>
          )}
        </div>
      )}

      {/* ===== 模式 2：50题模拟考试 ===== */}
      {tab === 'exam' && (
        <div className="panel-card">
          {examPhase === 'intro' && (
            <>
              <div className="dt-meta-bar">
                <span>外免切替「知識確認」全真模拟考</span>
                <span className="q-badge">2025-10 新规标准</span>
              </div>
              <div className="dt-tip-card" style={{ marginBottom: '14px' }}>
                <span>🎯</span>
                <div>
                  共 <b>{EXAM_SIZE} 道</b>纯文字 ○× 判断题，限时 <b>{EXAM_MINUTES} 分钟</b>
                  （平均每题 36 秒），答对 <b>{EXAM_PASS} 题（90%）</b>以上合格，最多错 5 题。
                  交卷后自动计入错题本并同步云端。
                </div>
              </div>
              <div style={{ textAlign: 'center', margin: '14px 0' }}>
                <button type="button" className="mk-primary-btn" onClick={startExam}>
                  🚀 开始 50 题模拟考试
                </button>
              </div>

              {state.exams.length > 0 && (
                <div style={{ marginTop: '16px' }}>
                  <div className="dt-sec-label" style={{ marginBottom: '8px' }}>
                    最近模考成绩（共 {state.exams.length} 次）
                  </div>
                  {state.exams.slice(0, 8).map((ex) => (
                    <div
                      key={ex.id}
                      className="mk-review-item"
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        padding: '9px 12px',
                      }}
                    >
                      <span style={{ fontSize: '13px', color: '#4f5e73' }}>{ex.date}</span>
                      <span style={{ fontWeight: 800, color: ex.passed ? '#146c43' : '#b02a37' }}>
                        {ex.score}/{ex.total} · {ex.passed ? '合格 ✅' : '不合格 ❌'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}

          {examPhase === 'running' && curExamQ && (
            <>
              <div className="dt-meta-bar">
                <span className="q-badge">
                  第 {examIdx + 1} / {examPaper.length} 题（已答 {examAnsweredCount}）
                </span>
                <span className="q-score">⏱️ {formatClock(examLeftSec)}</span>
              </div>

              <div className="mk-q-card">
                <div className="mk-q-tags">
                  <span className="mk-tag">{curExamQ.id}</span>
                  {curExamQ.diff && <span className="mk-tag diff">中日规则不同</span>}
                </div>
                <p className="mk-q-ja">{curExamQ.ja}</p>
                {showZh && <p className="mk-q-zh">{curExamQ.zh}</p>}
                {examShowVisual && <MenkyoVisualCard question={curExamQ} />}
                <div className="mk-q-actions-row">
                  <button
                    type="button"
                    className="mk-mini-btn"
                    onClick={() => sayJa(curExamQ.ja)}
                  >
                    🔊 朗读日语
                  </button>
                </div>
              </div>

              <div className="mk-ox-row">
                <button
                  type="button"
                  className={`mk-ox-btn o${examAnswers[curExamQ.id] === true ? ' selected' : ''}`}
                  onClick={() => {
                    setExamAnswers((prev) => ({ ...prev, [curExamQ.id]: true }));
                    if (examIdx + 1 < examPaper.length) {
                      const next = examIdx + 1;
                      setExamIdx(next);
                      if (autoRead && examPaper[next]) sayJa(examPaper[next].ja);
                    }
                  }}
                >
                  <span>○</span>
                  <span className="mk-ox-sub">正确</span>
                </button>
                <button
                  type="button"
                  className={`mk-ox-btn x${examAnswers[curExamQ.id] === false ? ' selected' : ''}`}
                  onClick={() => {
                    setExamAnswers((prev) => ({ ...prev, [curExamQ.id]: false }));
                    if (examIdx + 1 < examPaper.length) {
                      const next = examIdx + 1;
                      setExamIdx(next);
                      if (autoRead && examPaper[next]) sayJa(examPaper[next].ja);
                    }
                  }}
                >
                  <span>×</span>
                  <span className="mk-ox-sub">错误</span>
                </button>
              </div>

              <div className="mk-nav-row">
                <button
                  type="button"
                  className="mk-secondary-btn"
                  disabled={examIdx === 0}
                  onClick={() => setExamIdx((i) => Math.max(0, i - 1))}
                >
                  ← 上一题
                </button>
                <button type="button" className="mk-primary-btn" onClick={finishExam}>
                  交卷评分 ({examAnsweredCount}/{examPaper.length})
                </button>
                <button
                  type="button"
                  className="mk-secondary-btn"
                  disabled={examIdx + 1 >= examPaper.length}
                  onClick={() => setExamIdx((i) => Math.min(examPaper.length - 1, i + 1))}
                >
                  下一题 →
                </button>
              </div>

              <div className="mk-exam-grid">
                {examPaper.map((q, idx) => (
                  <button
                    key={q.id}
                    type="button"
                    className={`mk-num-btn${
                      idx === examIdx
                        ? ' cur'
                        : examAnswers[q.id] !== undefined
                          ? ' answered'
                          : ''
                    }`}
                    onClick={() => setExamIdx(idx)}
                  >
                    {idx + 1}
                  </button>
                ))}
              </div>
            </>
          )}

          {examPhase === 'result' && lastExamResult && (
            <>
              <div className={`mk-result-hero ${lastExamResult.passed ? 'pass' : 'fail'}`}>
                <div className="mk-result-score">
                  {lastExamResult.score} / {lastExamResult.total}
                </div>
                <div style={{ fontSize: '18px', fontWeight: 900, marginTop: '6px' }}>
                  {lastExamResult.passed ? '🎉 恭喜合格！（达到 90% 合格线）' : '💪 暂未合格（需答对 45 题）'}
                </div>
                <div style={{ fontSize: '13px', marginTop: '4px', opacity: 0.85 }}>
                  用时 {formatClock(lastExamResult.durationSec)} · 错题 {lastExamResult.wrongIds.length} 道（已自动加入错题本）
                </div>
              </div>

              <div className="mk-nav-row" style={{ marginBottom: '12px' }}>
                <button
                  type="button"
                  className="mk-secondary-btn"
                  onClick={() => setReviewOnlyWrong((v) => !v)}
                >
                  {reviewOnlyWrong ? '只看错题（点击看全部）' : '全部 50 题（点击只看错题）'}
                </button>
                <button type="button" className="mk-primary-btn" onClick={startExam}>
                  再考一套
                </button>
              </div>

              {examPaper
                .filter((q) => !reviewOnlyWrong || examAnswers[q.id] !== q.ans)
                .map((q) => {
                  const ua = examAnswers[q.id];
                  const isWrong = ua !== q.ans;
                  return (
                    <div key={q.id} className={`mk-review-item${isWrong ? ' wrong' : ''}`}>
                      <div className="mk-q-tags">
                        <span className="mk-tag">{q.id}</span>
                        <span className="mk-tag">
                          你的答案：{ua === undefined ? '未答' : ua ? '○' : '×'} ｜ 正确：{q.ans ? '○' : '×'}
                        </span>
                        <button
                          type="button"
                          className="mk-mini-btn"
                          style={{ padding: '2px 9px', fontSize: '12px' }}
                          onClick={() => sayJa(q.ja)}
                        >
                          🔊
                        </button>
                      </div>
                      <div style={{ fontWeight: 700, fontSize: '15px', marginBottom: '4px' }}>
                        {renderJaWithTrap(q.ja, q.trap, true)}
                      </div>
                      <div style={{ fontSize: '13px', color: '#4c5c70', marginBottom: '4px' }}>
                        {q.zh}
                      </div>
                      <div style={{ fontSize: '13px', color: '#1b3a4b', lineHeight: 1.55 }}>
                        💡 {q.exp}
                      </div>
                    </div>
                  );
                })}
            </>
          )}
        </div>
      )}

      {/* ===== 模式 3：错题本 / 有疑问 ===== */}
      {tab === 'wrong' && (
        <div className="panel-card">
          <div className="dt-meta-bar">
            <div style={{ display: 'flex', gap: '6px' }}>
              <button
                type="button"
                className={`hz-chip${wrongFilter === 'wrong' ? ' on' : ''}`}
                onClick={() => openWrongMode('wrong')}
              >
                错题本 ({activeWrongIds.length})
              </button>
              <button
                type="button"
                className={`hz-chip${wrongFilter === 'flagged' ? ' on' : ''}`}
                onClick={() => openWrongMode('flagged')}
              >
                🚩 有疑问 ({state.flagged.length})
              </button>
            </div>
            {wrongList.length > 0 && (
              <span className="q-badge">
                {wrongIdx + 1} / {wrongList.length}
              </span>
            )}
          </div>

          {wrongList.length === 0 || !curWrong ? (
            <div className="dt-tip-card">
              <span>🎉</span>
              <div>
                {wrongFilter === 'wrong'
                  ? '目前没有待消灭的错题！连续答对 2 次的错题会自动移出错题本。'
                  : '目前没有标记「有疑问」的题目。'}
              </div>
            </div>
          ) : (
            <>
              <div className="mk-q-card">
                <div className="mk-q-tags">
                  <span className="mk-tag">{curWrong.id}</span>
                  {state.wrongs[curWrong.id] && !state.wrongs[curWrong.id].cleared && (
                    <span className="mk-tag diff">
                      连对 {state.wrongs[curWrong.id].streak}/2 移出
                    </span>
                  )}
                  {curWrong.ref && <span className="mk-tag ref">{curWrong.ref}</span>}
                </div>
                <p className="mk-q-ja">
                  {renderJaWithTrap(curWrong.ja, curWrong.trap, wrongChoice !== null)}
                </p>
                {(showZh || wrongChoice !== null) && <p className="mk-q-zh">{curWrong.zh}</p>}
                {showVisual && <MenkyoVisualCard question={curWrong} />}
                <div className="mk-q-actions-row">
                  <button
                    type="button"
                    className="mk-mini-btn"
                    onClick={() => sayJa(curWrong.ja)}
                  >
                    🔊 朗读日语
                  </button>
                  <button
                    type="button"
                    className={`mk-mini-btn${state.flagged.includes(curWrong.id) ? ' flagged' : ''}`}
                    onClick={() =>
                      updateState((prev) => toggleFlaggedQuestion(prev, curWrong.id))
                    }
                  >
                    {state.flagged.includes(curWrong.id) ? '🚩 取消疑问' : '🏳️ 标记有疑问'}
                  </button>
                </div>
              </div>

              <div className="mk-ox-row">
                <button
                  type="button"
                  className={`mk-ox-btn o${
                    wrongChoice !== null
                      ? curWrong.ans === true
                        ? ' correct'
                        : wrongChoice === true
                          ? ' wrong'
                          : ''
                      : ''
                  }`}
                  disabled={wrongChoice !== null}
                  onClick={() => handleWrongAnswer(true)}
                >
                  <span>○</span>
                  <span className="mk-ox-sub">正确</span>
                </button>
                <button
                  type="button"
                  className={`mk-ox-btn x${
                    wrongChoice !== null
                      ? curWrong.ans === false
                        ? ' correct'
                        : wrongChoice === false
                          ? ' wrong'
                          : ''
                      : ''
                  }`}
                  disabled={wrongChoice !== null}
                  onClick={() => handleWrongAnswer(false)}
                >
                  <span>×</span>
                  <span className="mk-ox-sub">错误</span>
                </button>
              </div>

              {wrongChoice !== null && (
                <>
                  <div className={`mk-exp-box ${wrongChoice === curWrong.ans ? 'ok' : 'ng'}`}>
                    <div className="mk-exp-head">
                      {wrongChoice === curWrong.ans ? '✅ 答对了！' : '❌ 还是错的，再记一次'}
                      {' · '}正确答案：{curWrong.ans ? '○' : '×'}
                    </div>
                    <div>{curWrong.exp}</div>
                  </div>
                  <div className="mk-nav-row">
                    <button type="button" className="mk-secondary-btn" onClick={() => sayJa(curWrong.ja)}>
                      🔊 再听一遍
                    </button>
                    <button type="button" className="mk-primary-btn" onClick={nextWrong}>
                      下一题 →
                    </button>
                  </div>
                </>
              )}
            </>
          )}
        </div>
      )}

      {/* ===== 模式 4：陷阱词速记 & 中日差异 ===== */}
      {tab === 'traps' && (
        <div className="panel-card">
          <div className="dt-meta-bar">
            <span>⚡ 高频陷阱词速记（点击例句可听日语）</span>
          </div>
          {MENKYO_TRAP_PATTERNS.map((t) => (
            <div key={t.ja} className="mk-trap-card">
              <div className="mk-trap-head">
                <span className="mk-trap-ja">{t.ja}</span>
                <span className="mk-trap-badge">{t.tendency}</span>
              </div>
              <div style={{ fontSize: '13.5px', fontWeight: 700, color: '#2b3e54', marginBottom: '4px' }}>
                {t.zh}
              </div>
              <div style={{ fontSize: '13px', color: '#46586e', lineHeight: 1.55, marginBottom: '8px' }}>
                {t.tip}
              </div>
              <button
                type="button"
                className="mk-mini-btn"
                style={{ textAlign: 'left', borderRadius: '12px', padding: '7px 10px', width: '100%' }}
                onClick={() => sayJa(t.exampleJa)}
              >
                🔊 {t.exampleJa}
                <div style={{ fontSize: '12px', fontWeight: 600, color: '#4c5f72', marginTop: '3px' }}>
                  {t.exampleZh}
                </div>
              </button>
            </div>
          ))}

          <div className="dt-meta-bar" style={{ marginTop: '14px' }}>
            <span>🇨🇳⇄🇯🇵 中日交规核心差异速查</span>
          </div>
          <table className="mk-diff-table">
            <thead>
              <tr>
                <th>项目</th>
                <th>中国习惯</th>
                <th>日本交规（考试必背）</th>
              </tr>
            </thead>
            <tbody>
              {CN_JP_DIFFS.map((d) => (
                <tr key={d.topic}>
                  <td><b>{d.topic}</b></td>
                  <td>{d.cn}</td>
                  <td>{d.jp}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
