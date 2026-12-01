import { useEffect, useMemo, useRef, useState } from 'react';
import { ZhVoiceBar } from '../../components/ZhVoiceBar';
import { speakRichZh } from '../../core/aiTts';
import { scrollCardIntoView, shuffle } from '../../core/dom';
import { beep, confetti } from '../../core/sfx';
import { stopAllSpeech } from '../../core/speech';
import { addStars } from '../../core/stars';
import { recordEvent, recordWrong } from '../../core/telemetry';
import { POEMS, type PoemItem, type PoemLine } from './poetryData';
import './poetry.css';

type GradeFilter = '2' | '1' | '3' | 'all';
type Mode = 'read' | 'quiz';

interface QuizQuestion {
  poem: PoemItem;
  options: string[];
}

const QUIZ_LEN = 5;

function renderRubyLine(line: PoemLine, showPinyin: boolean) {
  const chars = Array.from(line.text);
  let pyIdx = 0;
  return chars.map((ch, i) => {
    const isPunc = /[，。！？、；：（）“”《》\s]/.test(ch);
    if (isPunc) {
      return <span key={i}>{ch}</span>;
    }
    const py = line.pyList[pyIdx++] || '';
    if (!showPinyin || !py) {
      return <span key={i}>{ch}</span>;
    }
    return (
      <ruby key={i}>
        {ch}
        <rt>{py}</rt>
      </ruby>
    );
  });
}

export default function PoetryIsland() {
  const [mode, setMode] = useState<Mode>('read');
  const [grade, setGrade] = useState<GradeFilter>('2');
  const [activeId, setActiveId] = useState<string>(POEMS[0].id);
  const [showPinyin, setShowPinyin] = useState<boolean>(true);

  const [quizList, setQuizList] = useState<QuizQuestion[]>([]);
  const [quizIdx, setQuizIdx] = useState<number>(0);
  const [quizScore, setQuizScore] = useState<number>(0);
  const [quizPicked, setQuizPicked] = useState<string | null>(null);
  const [quizDone, setQuizDone] = useState<boolean>(false);

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const nextTimerRef = useRef<number | null>(null);

  const filtered = useMemo(
    () => POEMS.filter((p) => grade === 'all' || String(p.grade) === grade),
    [grade],
  );

  const currentPoem = useMemo(() => {
    return filtered.find((p) => p.id === activeId) || filtered[0] || POEMS[0];
  }, [filtered, activeId]);

  const currentPos = useMemo(
    () => Math.max(0, filtered.findIndex((p) => p.id === currentPoem.id)),
    [filtered, currentPoem],
  );

  useEffect(() => {
    return () => {
      if (nextTimerRef.current !== null) window.clearTimeout(nextTimerRef.current);
      stopAllSpeech();
    };
  }, []);

  const speakFullPoem = (p: PoemItem) => {
    const body = p.lines.map((l) => l.text).join('');
    speakRichZh(`${p.title}。${p.dynasty}代，${p.author}。${body}`, 0.88);
  };

  const speakStory = (p: PoemItem) => {
    speakRichZh(`《${p.title}》讲的是：${p.story}`, 0.94);
  };

  const handleSelectGrade = (next: GradeFilter) => {
    stopAllSpeech();
    setGrade(next);
    const first = POEMS.find((p) => next === 'all' || String(p.grade) === next);
    if (first) setActiveId(first.id);
  };

  const handleStep = (delta: number) => {
    if (!filtered.length) return;
    stopAllSpeech();
    const nextIdx = (currentPos + delta + filtered.length) % filtered.length;
    const nextPoem = filtered[nextIdx];
    setActiveId(nextPoem.id);
    speakFullPoem(nextPoem);
  };

  const handlePickPoem = (p: PoemItem) => {
    stopAllSpeech();
    setActiveId(p.id);
    scrollCardIntoView(scrollRef.current);
    speakFullPoem(p);
  };

  const startQuiz = () => {
    if (nextTimerRef.current !== null) window.clearTimeout(nextTimerRef.current);
    stopAllSpeech();
    const pool = filtered.length >= QUIZ_LEN ? filtered : POEMS;
    const picked = shuffle(pool).slice(0, QUIZ_LEN);
    const qs: QuizQuestion[] = picked.map((poem) => ({
      poem,
      options: shuffle([poem.blank.answer, ...poem.blank.distractors]),
    }));
    setQuizList(qs);
    setQuizIdx(0);
    setQuizScore(0);
    setQuizPicked(null);
    setQuizDone(false);
    setMode('quiz');
    const first = qs[0];
    if (first) {
      window.setTimeout(() => {
        speakRichZh(`《${first.poem.title}》，${first.poem.blank.before}，下一句是什么？`, 0.92);
      }, 280);
    }
  };

  const handleChooseQuiz = (opt: string) => {
    if (quizPicked !== null) return;
    const q = quizList[quizIdx];
    if (!q) return;
    setQuizPicked(opt);
    const ok = opt === q.poem.blank.answer;
    const nextScore = ok ? quizScore + 1 : quizScore;
    if (ok) {
      setQuizScore(nextScore);
      beep('ok');
      speakRichZh(`答对啦！${q.poem.blank.before}${q.poem.blank.answer}。`, 0.92);
    } else {
      beep('no');
      speakRichZh(`正确答案是：${q.poem.blank.answer}。`, 0.92);
      recordWrong({
        module: 'poetry',
        category: `古诗词 · ${q.poem.term}`,
        question: `《${q.poem.title}》「${q.poem.blank.before}____」`,
        correctAnswer: q.poem.blank.answer,
        userAnswer: opt,
      });
    }

    nextTimerRef.current = window.setTimeout(() => {
      if (quizIdx + 1 >= quizList.length) {
        setQuizDone(true);
        const stars = nextScore === QUIZ_LEN ? 5 : nextScore >= 4 ? 3 : nextScore >= 2 ? 2 : 1;
        addStars(stars);
        recordEvent({
          module: 'poetry',
          action: 'quiz-finish',
          title: '古诗词 · 名句接龙闯关',
          score: nextScore,
          total: QUIZ_LEN,
          stars,
          detail: `答对 ${nextScore} / ${QUIZ_LEN} 题`,
        });
        if (nextScore >= 4) confetti(44);
      } else {
        const ni = quizIdx + 1;
        setQuizIdx(ni);
        setQuizPicked(null);
        const nq = quizList[ni];
        if (nq) {
          speakRichZh(`《${nq.poem.title}》，${nq.poem.blank.before}，下一句是什么？`, 0.92);
        }
      }
    }, 1800);
  };

  const currentQuiz = quizList[quizIdx];

  return (
    <>
      <ZhVoiceBar />
      <div className="island-mode-bar" role="tablist" aria-label="古诗词模式切换">
        <button
          type="button"
          className={`imb-btn${mode === 'read' ? ' active' : ''}`}
          role="tab"
          aria-selected={mode === 'read'}
          onClick={() => {
            stopAllSpeech();
            setMode('read');
          }}
        >
          📜 朗诵与故事
        </button>
        <button
          type="button"
          className={`imb-btn${mode === 'quiz' ? ' active' : ''}`}
          role="tab"
          aria-selected={mode === 'quiz'}
          onClick={() => {
            if (!quizList.length || quizDone) startQuiz();
            else setMode('quiz');
          }}
        >
          🎯 名句接龙闯关
        </button>
      </div>

      <div className="panel-card">
        <div className="mod-head">
          <h2>📜 古诗词朗诵馆</h2>
          <p>精选小学 1–3 年级部编版必背古诗，逐字拼音标注 + 真人朗诵 + 听故事轻松背熟</p>
        </div>

        <div className="po-filter" role="tablist" aria-label="按年级筛选古诗">
          <button
            type="button"
            className={`hz-chip${grade === '2' ? ' on' : ''}`}
            onClick={() => handleSelectGrade('2')}
          >
            ⭐ 二年级必背（{POEMS.filter((p) => p.grade === 2).length}）
          </button>
          <button
            type="button"
            className={`hz-chip${grade === '1' ? ' on' : ''}`}
            onClick={() => handleSelectGrade('1')}
          >
            一年级温习（{POEMS.filter((p) => p.grade === 1).length}）
          </button>
          <button
            type="button"
            className={`hz-chip${grade === '3' ? ' on' : ''}`}
            onClick={() => handleSelectGrade('3')}
          >
            三年级预习（{POEMS.filter((p) => p.grade === 3).length}）
          </button>
          <button
            type="button"
            className={`hz-chip${grade === 'all' ? ' on' : ''}`}
            onClick={() => handleSelectGrade('all')}
          >
            全部（{POEMS.length}）
          </button>
        </div>

        {mode === 'read' && (
          <>
            <div
              ref={scrollRef}
              className="po-scroll"
              style={{
                background: `linear-gradient(155deg, ${currentPoem.theme[0]}, #ffffff 62%, ${currentPoem.theme[1]})`,
              }}
            >
              <div className="po-nav">
                <button
                  type="button"
                  className="po-nav-btn"
                  aria-label="上一首"
                  onClick={() => handleStep(-1)}
                >
                  ◀
                </button>
                <div className="po-nav-mid">
                  <span className="po-term-badge">
                    {currentPoem.term} · 第 {currentPos + 1} / {filtered.length} 首
                  </span>
                  <button
                    type="button"
                    className="po-py-toggle"
                    onClick={() => setShowPinyin((v) => !v)}
                  >
                    {showPinyin ? '🙈 隐藏拼音自测' : '👀 显示拼音'}
                  </button>
                </div>
                <button
                  type="button"
                  className="po-nav-btn"
                  aria-label="下一首"
                  onClick={() => handleStep(1)}
                >
                  ▶
                </button>
              </div>

              <div className="po-head">
                <div className="po-emoji">{currentPoem.emoji}</div>
                <h3 className="po-title">{currentPoem.title}</h3>
                {showPinyin && <div className="po-title-py">{currentPoem.titlePy}</div>}
                <div className="po-author">
                  〔{currentPoem.dynasty}〕{currentPoem.author}
                </div>
              </div>

              <div className="po-lines">
                {currentPoem.lines.map((line, i) => (
                  <button
                    key={i}
                    type="button"
                    className="po-line-btn"
                    onClick={() => speakRichZh(line.text, 0.86)}
                    title="点这一句单独听朗诵"
                  >
                    <span className="po-line-ruby">{renderRubyLine(line, showPinyin)}</span>
                  </button>
                ))}
              </div>

              <div className="po-actions">
                <button type="button" className="btn primary" onClick={() => speakFullPoem(currentPoem)}>
                  🔊 整首朗诵
                </button>
                <button type="button" className="btn mint" onClick={() => speakStory(currentPoem)}>
                  💡 听老师讲意思
                </button>
              </div>

              <div className="po-story">
                <div className="po-story-head">
                  <span>📖 诗意小故事（懂意思背得牢）</span>
                </div>
                <p>{currentPoem.story}</p>
              </div>
            </div>

            <div className="po-catalog-label">📚 点任意古诗切换朗诵</div>
            <div className="po-grid">
              {filtered.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className={`po-card${p.id === currentPoem.id ? ' active' : ''}`}
                  onClick={() => handlePickPoem(p)}
                >
                  <div className="po-card-top">
                    <span className="po-card-emoji">{p.emoji}</span>
                    <span className="po-card-term">{p.term}</span>
                  </div>
                  <div className="po-card-title">{p.title}</div>
                  <div className="po-card-author">
                    〔{p.dynasty}〕{p.author}
                  </div>
                </button>
              ))}
            </div>
          </>
        )}

        {mode === 'quiz' && !quizDone && currentQuiz && (
          <div>
            <div className="dt-meta-bar">
              <span className="q-badge">
                第 {quizIdx + 1} / {QUIZ_LEN} 题
              </span>
              <span className="q-score">答对 {quizScore} 题</span>
            </div>
            <div className="quiz-bar">
              <i style={{ width: `${(quizIdx / QUIZ_LEN) * 100}%` }} />
            </div>

            <div className="po-quiz-card">
              <div className="po-quiz-tag">
                {currentQuiz.poem.emoji} 《{currentQuiz.poem.title}》 · 〔{currentQuiz.poem.dynasty}〕
                {currentQuiz.poem.author}
              </div>
              <div className="po-quiz-prompt">
                {currentQuiz.poem.blank.before}
                <span className="po-quiz-blank">
                  {quizPicked !== null ? currentQuiz.poem.blank.answer : '　　　　'}
                </span>
                {currentQuiz.poem.blank.after}
              </div>
              <div style={{ marginTop: 12 }}>
                <button
                  type="button"
                  className="speaker quiz-speaker"
                  aria-label="再听一遍题目"
                  onClick={() =>
                    speakRichZh(
                      `《${currentQuiz.poem.title}》，${currentQuiz.poem.blank.before}，下一句是什么？`,
                      0.92,
                    )
                  }
                >
                  🔊
                </button>
              </div>
            </div>

            <div className="po-quiz-opts">
              {currentQuiz.options.map((opt) => {
                const isAns = opt === currentQuiz.poem.blank.answer;
                let cls = 'po-quiz-opt';
                if (quizPicked !== null) {
                  if (isAns) cls += ' right';
                  else if (opt === quizPicked) cls += ' wrong';
                }
                return (
                  <button
                    key={opt}
                    type="button"
                    className={cls}
                    disabled={quizPicked !== null}
                    onClick={() => handleChooseQuiz(opt)}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {mode === 'quiz' && quizDone && (
          <div className="dt-done">
            <div className="math-intro-emoji">{quizScore === QUIZ_LEN ? '🏆' : '🎉'}</div>
            <div className="math-intro-title">
              古诗接龙答对 {quizScore} / {QUIZ_LEN} 题
            </div>
            <div className="result-stars">
              {'⭐'.repeat(quizScore === QUIZ_LEN ? 5 : quizScore >= 4 ? 3 : quizScore >= 2 ? 2 : 1)}
            </div>
            <div className="result-msg">
              {quizScore === QUIZ_LEN
                ? '全对！出口成章的小诗人就是你！'
                : '表现真棒，回「朗诵与故事」多听两遍很快就能满分啦！'}
            </div>
            <div className="btn-row">
              <button type="button" className="btn primary" onClick={startQuiz}>
                🔁 再闯一关
              </button>
              <button type="button" className="btn ghost" onClick={() => setMode('read')}>
                📜 回古诗朗诵
              </button>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
