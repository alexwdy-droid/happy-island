import { useCallback, useEffect, useMemo, useState } from 'react';
import { prefetchAiAudio } from '../../core/aiTts';
import { shuffle } from '../../core/dom';
import { beep, confetti } from '../../core/sfx';
import { speakSeq, stopAllSpeech } from '../../core/speech';
import { addStars } from '../../core/stars';
import { recordEvent, recordWrong } from '../../core/telemetry';
import { W_LEVELS, WORD_DATA } from './controller';

export interface WordEntry {
  w: string;
  zh: string;
  e: string;
  lv: number;
  s: string;
  z: string;
}

type QuizMode = 'en2zh' | 'zh2en' | 'listen';

interface QuizOption {
  label: string;
  isAns: boolean;
}

interface QuizQuestion {
  entry: WordEntry;
  options: QuizOption[];
}

const MODE_META: Array<{ id: QuizMode; icon: string; label: string; desc: string }> = [
  { id: 'en2zh', icon: '🔤', label: '看英文选中文', desc: '看单词并听读音，选出正确中文意思（默认）' },
  { id: 'zh2en', icon: '🇨🇳', label: '看中文选英文', desc: '看中文意思与图示，选出对应英文单词' },
  { id: 'listen', icon: '👂', label: '听音选意思', desc: '只听美式发音不看拼写，选出中文意思' },
];

const ALL_WORDS = WORD_DATA as WordEntry[];

function buildQuizQuestions(
  targets: WordEntry[],
  distractorPool: WordEntry[],
  mode: QuizMode,
): QuizQuestion[] {
  const fallbackPool = distractorPool.length >= 6 ? distractorPool : ALL_WORDS;
  return targets.map((entry) => {
    const isEnOpt = mode === 'zh2en';
    const ansLabel = isEnOpt ? entry.w : entry.zh;
    const seen = new Set<string>([ansLabel.toLowerCase()]);
    const distractors: QuizOption[] = [];

    for (const cand of shuffle(fallbackPool)) {
      if (cand.w === entry.w) continue;
      const lbl = isEnOpt ? cand.w : cand.zh;
      const sig = lbl.toLowerCase();
      if (!lbl || seen.has(sig)) continue;
      seen.add(sig);
      distractors.push({ label: lbl, isAns: false });
      if (distractors.length >= 3) break;
    }

    return {
      entry,
      options: shuffle([{ label: ansLabel, isAns: true }, ...distractors]),
    };
  });
}

export function WordMeaningQuiz() {
  const [mode, setMode] = useState<QuizMode>('en2zh');
  const [level, setLevel] = useState<number>(1);
  const [roundSize, setRoundSize] = useState<10 | 20>(10);

  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [isRetryRound, setIsRetryRound] = useState(false);
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [maxStreak, setMaxStreak] = useState(0);
  const [wrongs, setWrongs] = useState<WordEntry[]>([]);
  const [finished, setFinished] = useState(false);
  const [starsEarned, setStarsEarned] = useState(0);

  const levelPool = useMemo(
    () => (level === 0 ? ALL_WORDS : ALL_WORDS.filter((w) => w.lv === level)),
    [level],
  );

  const levelLabel = useMemo(
    () => W_LEVELS.find((l) => l.lv === level)?.short || '全部',
    [level],
  );

  const speakWord = useCallback((word: string) => {
    speakSeq([{ text: word, rate: 0.88 }]);
  }, []);

  const prefetchWord = useCallback((q: QuizQuestion | undefined) => {
    if (!q) return;
    const w = q.entry.w.trim();
    if (w) prefetchAiAudio('en', /[.!?]$/.test(w) ? w : `${w}.`, 0.88);
  }, []);

  const speakSentence = useCallback((sent: string) => {
    speakSeq([{ text: sent, rate: 0.85 }]);
  }, []);

  const cur = questions[idx] || null;

  useEffect(() => {
    return () => stopAllSpeech();
  }, []);

  const startRound = (retryWords?: WordEntry[]) => {
    stopAllSpeech();
    const isRetry = Boolean(retryWords && retryWords.length > 0);
    const source = isRetry
      ? shuffle(retryWords!)
      : shuffle(levelPool).slice(0, Math.min(roundSize, levelPool.length));
    const qs = buildQuizQuestions(source, levelPool, mode);
    if (!qs.length) return;
    setQuestions(qs);
    setIsRetryRound(isRetry);
    setIdx(0);
    setPicked(null);
    setScore(0);
    setStreak(0);
    setMaxStreak(0);
    setWrongs([]);
    setFinished(false);
    setStarsEarned(0);
    if (qs[0] && (mode === 'en2zh' || mode === 'listen')) {
      speakWord(qs[0].entry.w);
    }
    prefetchWord(qs[1]);
  };

  const handleChoose = (optIdx: number) => {
    if (!cur || picked !== null) return;
    setPicked(optIdx);
    const chosen = cur.options[optIdx];
    const ok = Boolean(chosen?.isAns);
    beep(ok ? 'ok' : 'no');
    speakWord(cur.entry.w);

    if (ok) {
      setScore((s) => s + 1);
      setStreak((st) => {
        const nextSt = st + 1;
        setMaxStreak((m) => Math.max(m, nextSt));
        return nextSt;
      });
    } else {
      setStreak(0);
      setWrongs((prev) => (prev.some((w) => w.w === cur.entry.w) ? prev : [...prev, cur.entry]));
      const modeName = MODE_META.find((m) => m.id === mode)?.label || '词义测试';
      recordWrong({
        module: 'word',
        category: `英语${modeName} · ${levelLabel}`,
        question: mode === 'zh2en' ? `${cur.entry.e} ${cur.entry.zh}` : cur.entry.w,
        correctAnswer: mode === 'zh2en' ? cur.entry.w : cur.entry.zh,
        userAnswer: chosen?.label || '',
      });
    }
  };

  const handleNext = () => {
    stopAllSpeech();
    if (idx + 1 < questions.length) {
      const nextIdx = idx + 1;
      const nextQ = questions[nextIdx];
      setIdx(nextIdx);
      setPicked(null);
      if (nextQ && (mode === 'en2zh' || mode === 'listen')) {
        speakWord(nextQ.entry.w);
      }
      prefetchWord(questions[nextIdx + 1]);
      return;
    }
    // 结算
    const total = questions.length;
    const pct = total > 0 ? Math.round((score / total) * 100) : 0;
    const earned = isRetryRound
      ? Math.min(4, Math.max(1, Math.ceil(score / 2)))
      : pct >= 90
        ? 5
        : pct >= 80
          ? 4
          : pct >= 60
            ? 3
            : 2;
    setStarsEarned(earned);
    addStars(earned);
    if (pct >= 80) confetti(pct === 100 ? 40 : 24);
    const modeName = MODE_META.find((m) => m.id === mode)?.label || '词义测试';
    recordEvent({
      module: 'word',
      action: 'meaning-quiz-finish',
      title: `英语${modeName}（${isRetryRound ? '错词重测' : levelLabel}）`,
      score,
      total,
      stars: earned,
      detail: `正确率 ${pct}% · 最高连对 ${maxStreak} 题`,
    });
    setFinished(true);
  };

  /* ---------- 1. 测试配置大厅 ---------- */
  if (questions.length === 0) {
    const activeMode = MODE_META.find((m) => m.id === mode) || MODE_META[0];
    return (
      <div className="panel-card wq-wrap">
        <div className="mod-head">
          <h2>🎯 英文单词词义测试</h2>
          <p>考考你是不是真的记住了每个单词的意思，答错自动收集，一键反复重测直到全记住！</p>
        </div>

        <div className="wq-sec">
          <div className="wq-lab">1. 选择测试方式</div>
          <div className="wq-mode-grid">
            {MODE_META.map((m) => (
              <button
                key={m.id}
                type="button"
                className={`wq-mode-btn${mode === m.id ? ' on' : ''}`}
                onClick={() => setMode(m.id)}
              >
                <span className="wq-m-ico">{m.icon}</span>
                <span className="wq-m-name">{m.label}</span>
              </button>
            ))}
          </div>
          <div className="wq-mode-desc">💡 {activeMode.desc}</div>
        </div>

        <div className="wq-sec">
          <div className="wq-lab">2. 选择年级词库（当前共 {levelPool.length} 词）</div>
          <div className="wq-chips">
            {W_LEVELS.map((l) => (
              <button
                key={l.lv}
                type="button"
                className={`dg-scene-chip${level === l.lv ? ' on' : ''}`}
                onClick={() => setLevel(l.lv)}
              >
                {l.lv === 1 ? `⭐ ${l.short}` : l.short}
              </button>
            ))}
          </div>
        </div>

        <div className="wq-sec">
          <div className="wq-lab">3. 每轮题数</div>
          <div className="wq-chips">
            {([10, 20] as const).map((n) => (
              <button
                key={n}
                type="button"
                className={`dg-scene-chip${roundSize === n ? ' on' : ''}`}
                onClick={() => setRoundSize(n)}
              >
                {n} 题闯关
              </button>
            ))}
          </div>
        </div>

        <div className="wq-start-row">
          <button type="button" className="btn primary dt-start-btn" onClick={() => startRound()}>
            🚀 开始词义测试
          </button>
        </div>
      </div>
    );
  }

  /* ---------- 2. 结算页 ---------- */
  if (finished) {
    const total = questions.length;
    const pct = total > 0 ? Math.round((score / total) * 100) : 0;
    return (
      <div className="panel-card wq-wrap wq-done">
        <div className="result-emoji">{pct === 100 ? '🏆' : pct >= 80 ? '🌟' : '💪'}</div>
        <div className="result-title">
          {pct === 100
            ? '全对通关！词义全记牢啦！'
            : pct >= 80
              ? '非常棒！大部分单词都记得很熟！'
              : '练完一轮啦，把错词再巩固一遍吧！'}
        </div>
        <div className="wq-done-stats">
          <span className="q-badge">
            答对 {score} / {total}（{pct}%）
          </span>
          <span className="q-score">🔥 最高连对 {maxStreak} 题</span>
          <span className="wq-star-pill">+{starsEarned} ⭐</span>
        </div>

        {wrongs.length > 0 && (
          <div className="wq-wrong-box">
            <div className="wq-wrong-head">📝 本轮需要巩固的单词（点喇叭听读音）</div>
            <div className="wq-wrong-list">
              {wrongs.map((w) => (
                <div key={w.w} className="wq-wrong-row">
                  <button
                    type="button"
                    className="wq-say-mini"
                    onClick={() => speakWord(w.w)}
                    aria-label={`朗读 ${w.w}`}
                  >
                    🔊
                  </button>
                  <div className="wq-wrong-main">
                    <b>
                      {w.e} {w.w}
                    </b>
                    <span>{w.zh}</span>
                  </div>
                  <div className="wq-wrong-sent">{w.s}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="btn-row">
          {wrongs.length > 0 && (
            <button type="button" className="btn primary" onClick={() => startRound(wrongs)}>
              🔁 只重测这 {wrongs.length} 个错词
            </button>
          )}
          <button type="button" className="btn mint" onClick={() => startRound()}>
            🚀 再测一轮新词
          </button>
          <button
            type="button"
            className="btn ghost"
            onClick={() => {
              stopAllSpeech();
              setQuestions([]);
            }}
          >
            切换题型 / 年级
          </button>
        </div>
      </div>
    );
  }

  /* ---------- 3. 做题中 ---------- */
  const pctBar = Math.round(((idx + (picked !== null ? 1 : 0)) / questions.length) * 100);
  const pickedOk = picked !== null && Boolean(cur?.options[picked]?.isAns);

  return (
    <div className="panel-card wq-wrap">
      <div className="dt-meta-bar">
        <span className="q-badge">
          {isRetryRound ? '🔁 错词重测' : levelLabel} · 第 {idx + 1} / {questions.length} 题
        </span>
        <span className="q-score">
          答对 {score}
          {streak >= 2 ? ` · 🔥连对${streak}` : ''}
        </span>
      </div>

      <div className="dt-progress">
        <div className="dt-progress-fill" style={{ width: `${pctBar}%` }} />
      </div>

      {cur && (
        <>
          <div className="wq-stage">
            {mode === 'en2zh' && (
              <>
                <div className="wq-hint">这个英文单词是什么意思？</div>
                <div className="wq-big-en">{cur.entry.w}</div>
                <button
                  type="button"
                  className="wq-listen-btn"
                  onClick={() => speakWord(cur.entry.w)}
                >
                  🔊 再听一遍读音
                </button>
              </>
            )}

            {mode === 'zh2en' && (
              <>
                <div className="wq-hint">请选出对应的英文单词</div>
                <div className="wq-big-emoji">{cur.entry.e}</div>
                <div className="wq-big-zh">{cur.entry.zh}</div>
              </>
            )}

            {mode === 'listen' && (
              <>
                <div className="wq-hint">听美式发音，选出正确的中文意思</div>
                <button
                  type="button"
                  className="speaker quiz-speaker"
                  aria-label="播放单词读音"
                  onClick={() => speakWord(cur.entry.w)}
                >
                  🔊
                </button>
                <div className="wq-listen-tip">点喇叭可以反复听读音</div>
              </>
            )}
          </div>

          <div className="wq-opts">
            {cur.options.map((opt, oi) => {
              let cls = `wq-opt${mode === 'zh2en' ? ' is-en' : ''}`;
              if (picked !== null) {
                if (opt.isAns) cls += ' right';
                else if (picked === oi) cls += ' wrong';
              }
              return (
                <button
                  key={`${cur.entry.w}-${oi}`}
                  type="button"
                  className={cls}
                  disabled={picked !== null}
                  onClick={() => handleChoose(oi)}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {picked !== null && (
            <div className={`wq-fb ${pickedOk ? 'ok' : 'no'}`}>
              <div className="wq-fb-top">
                <b>
                  {pickedOk ? '✅ 答对啦！' : '💡 记一下：'}
                  {cur.entry.e} {cur.entry.w} = {cur.entry.zh}
                </b>
                <button
                  type="button"
                  className="dg-rule-say"
                  onClick={() => speakSentence(cur.entry.s)}
                >
                  🔊 读例句
                </button>
              </div>
              <div className="wq-fb-sent">
                {cur.entry.s} <span>（{cur.entry.z}）</span>
              </div>
              <div className="wq-next-row">
                <button
                  type="button"
                  className="btn ghost"
                  onClick={() => {
                    stopAllSpeech();
                    setQuestions([]);
                  }}
                >
                  退出本轮
                </button>
                <button type="button" className="btn primary" onClick={handleNext}>
                  {idx + 1 >= questions.length ? '查看成绩 →' : '下一题 →'}
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
