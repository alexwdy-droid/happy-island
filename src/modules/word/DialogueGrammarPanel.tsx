import { useEffect, useMemo, useRef, useState } from 'react';
import { shuffle } from '../../core/dom';
import { beep, confetti } from '../../core/sfx';
import { speakSeq, speakZh, stopAllSpeech } from '../../core/speech';
import { addStars } from '../../core/stars';
import { recordEvent, recordWrong } from '../../core/telemetry';
import {
  DIALOGUE_CATEGORIES,
  DIALOGUE_SCENES,
  GRAMMAR_QUIZ_BANK,
  GRAMMAR_RULES,
  type DialogueCategory,
  type DialogueScene,
  type GrammarQuizItem,
} from './dialogueGrammarData';

type SubMode = 'dialogue' | 'grammar';

interface QuizQ {
  item: GrammarQuizItem;
  options: string[];
}

const QUIZ_LEN = 6;

export function DialogueGrammarPanel() {
  const [sub, setSub] = useState<SubMode>('dialogue');
  const [catFilter, setCatFilter] = useState<'all' | DialogueCategory>('all');
  const [sceneId, setSceneId] = useState<string>(DIALOGUE_SCENES[0].id);
  const [hideZh, setHideZh] = useState<boolean>(false);
  const [playingLineIdx, setPlayingLineIdx] = useState<number>(-1);

  const [quizActive, setQuizActive] = useState<boolean>(false);
  const [quizList, setQuizList] = useState<QuizQ[]>([]);
  const [quizIdx, setQuizIdx] = useState<number>(0);
  const [quizScore, setQuizScore] = useState<number>(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [quizDone, setQuizDone] = useState<boolean>(false);

  const seqTimerRef = useRef<number | null>(null);
  const quizTimerRef = useRef<number | null>(null);
  const playGenRef = useRef<number>(0);

  const visibleScenes = useMemo(
    () =>
      catFilter === 'all'
        ? DIALOGUE_SCENES
        : DIALOGUE_SCENES.filter((s) => s.cat === catFilter),
    [catFilter],
  );

  const scene: DialogueScene =
    visibleScenes.find((s) => s.id === sceneId) || visibleScenes[0] || DIALOGUE_SCENES[0];
  const scenePos = Math.max(0, visibleScenes.findIndex((s) => s.id === scene.id));

  const clearSeq = () => {
    playGenRef.current += 1;
    if (seqTimerRef.current !== null) {
      window.clearTimeout(seqTimerRef.current);
      seqTimerRef.current = null;
    }
    setPlayingLineIdx(-1);
  };

  useEffect(() => {
    return () => {
      clearSeq();
      if (quizTimerRef.current !== null) window.clearTimeout(quizTimerRef.current);
      stopAllSpeech();
    };
  }, []);

  const playSingleLine = (idx: number) => {
    clearSeq();
    const line = scene.lines[idx];
    if (!line) return;
    setPlayingLineIdx(idx);
    speakSeq([{ text: line.en, rate: 0.88 }]);
    const estMs = Math.max(1800, line.en.length * 80);
    const g = playGenRef.current;
    seqTimerRef.current = window.setTimeout(() => {
      if (playGenRef.current === g) setPlayingLineIdx(-1);
    }, estMs);
  };

  const playFullDialogue = () => {
    clearSeq();
    stopAllSpeech();
    const g = playGenRef.current;
    let i = 0;
    const step = () => {
      if (playGenRef.current !== g) return;
      if (i >= scene.lines.length) {
        setPlayingLineIdx(-1);
        return;
      }
      const line = scene.lines[i];
      setPlayingLineIdx(i);
      speakSeq([{ text: line.en, rate: 0.88 }]);
      const waitMs = Math.max(2400, line.en.length * 85 + 900);
      i += 1;
      seqTimerRef.current = window.setTimeout(step, waitMs);
    };
    step();
  };

  const startQuiz = () => {
    clearSeq();
    if (quizTimerRef.current !== null) window.clearTimeout(quizTimerRef.current);
    stopAllSpeech();
    const pickedItems = shuffle(GRAMMAR_QUIZ_BANK).slice(0, QUIZ_LEN);
    const qs: QuizQ[] = pickedItems.map((item) => ({
      item,
      options: shuffle(item.options),
    }));
    setQuizList(qs);
    setQuizIdx(0);
    setQuizScore(0);
    setPicked(null);
    setQuizDone(false);
    setQuizActive(true);
  };

  const handleChoose = (opt: string) => {
    if (picked !== null) return;
    const q = quizList[quizIdx];
    if (!q) return;
    setPicked(opt);
    const ok = opt === q.item.ans;
    const nextScore = ok ? quizScore + 1 : quizScore;
    const fullSentence = q.item.sentence.replace('___', q.item.ans);

    if (ok) {
      setQuizScore(nextScore);
      beep('ok');
      speakSeq([{ text: fullSentence.replace(/—/g, ''), rate: 0.9 }]);
    } else {
      beep('no');
      speakZh(`正确答案是 ${q.item.ans}。${q.item.explain}`, 0.94);
      recordWrong({
        module: 'word',
        category: `英语语法 · ${q.item.tag}`,
        question: `${q.item.sentence}（${q.item.zh}）`,
        correctAnswer: q.item.ans,
        userAnswer: opt,
      });
    }

    quizTimerRef.current = window.setTimeout(() => {
      if (quizIdx + 1 >= quizList.length) {
        setQuizDone(true);
        const stars = nextScore === QUIZ_LEN ? 5 : nextScore >= 5 ? 3 : nextScore >= 3 ? 2 : 1;
        addStars(stars);
        recordEvent({
          module: 'word',
          action: 'grammar-quiz-finish',
          title: '英语 · 基础语法小闯关',
          score: nextScore,
          total: QUIZ_LEN,
          stars,
          detail: `答对 ${nextScore} / ${QUIZ_LEN} 题`,
        });
        if (nextScore >= 5) confetti(42);
      } else {
        setQuizIdx(quizIdx + 1);
        setPicked(null);
      }
    }, 2000);
  };

  const curQ = quizList[quizIdx];

  return (
    <div className="panel-card">
      <div className="mod-head">
        <h2>💬 日常情景对话 & 基础语法</h2>
        <p>边听地道美式情景对话，边学小学必考 be 动词、a/an、名词复数口诀并闯关赢星星</p>
      </div>

      <div className="dg-subtabs" role="tablist">
        <button
          type="button"
          className={`hz-chip${sub === 'dialogue' ? ' on' : ''}`}
          role="tab"
          aria-selected={sub === 'dialogue'}
          onClick={() => {
            clearSeq();
            stopAllSpeech();
            setSub('dialogue');
          }}
        >
          🗣️ 情景对话（{DIALOGUE_SCENES.length} 个场景）
        </button>
        <button
          type="button"
          className={`hz-chip${sub === 'grammar' ? ' on' : ''}`}
          role="tab"
          aria-selected={sub === 'grammar'}
          onClick={() => {
            clearSeq();
            stopAllSpeech();
            setSub('grammar');
          }}
        >
          ✏️ 基础语法课堂 & 闯关
        </button>
      </div>

      {sub === 'dialogue' && (
        <div className="dg-wrap">
          <div className="dg-cats" role="tablist" aria-label="对话主题分类">
            <button
              type="button"
              className={`dg-cat-chip${catFilter === 'all' ? ' on' : ''}`}
              onClick={() => {
                clearSeq();
                stopAllSpeech();
                setCatFilter('all');
              }}
            >
              ✨ 全部（{DIALOGUE_SCENES.length}）
            </button>
            {DIALOGUE_CATEGORIES.map((c) => {
              const cnt = DIALOGUE_SCENES.filter((s) => s.cat === c.id).length;
              return (
                <button
                  key={c.id}
                  type="button"
                  className={`dg-cat-chip${catFilter === c.id ? ' on' : ''}`}
                  onClick={() => {
                    clearSeq();
                    stopAllSpeech();
                    setCatFilter(c.id);
                    const first = DIALOGUE_SCENES.find((s) => s.cat === c.id);
                    if (first) setSceneId(first.id);
                  }}
                >
                  {c.emoji} {c.label}（{cnt}）
                </button>
              );
            })}
          </div>

          <div className="dg-scenes">
            {visibleScenes.map((s) => (
              <button
                key={s.id}
                type="button"
                className={`dg-scene-chip${s.id === scene.id ? ' on' : ''}`}
                onClick={() => {
                  clearSeq();
                  stopAllSpeech();
                  setSceneId(s.id);
                }}
              >
                <span>{s.emoji}</span>
                <span>{s.zhTitle}</span>
              </button>
            ))}
          </div>

          <div className="dg-stage">
            <div className="dg-stage-head">
              <div>
                <div className="dg-stage-title">
                  {scene.emoji} {scene.title}
                </div>
                <div className="dg-stage-sub">
                  {scene.zhTitle}（第 {scenePos + 1} / {visibleScenes.length} 个）· 点任意气泡跟读单句
                </div>
              </div>
              <div className="dg-head-btns">
                {playingLineIdx >= 0 ? (
                  <button
                    type="button"
                    className="btn ghost dg-play-all"
                    onClick={() => {
                      clearSeq();
                      stopAllSpeech();
                    }}
                  >
                    ⏹️ 停止播放
                  </button>
                ) : (
                  <button type="button" className="btn primary dg-play-all" onClick={playFullDialogue}>
                    🔊 听整段对话
                  </button>
                )}
                <button
                  type="button"
                  className="dg-zh-toggle"
                  onClick={() => setHideZh((v) => !v)}
                >
                  {hideZh ? '👀 显示中文' : '🙈 隐藏中文练听力'}
                </button>
              </div>
            </div>

            <div className="dg-bubbles">
              {scene.lines.map((line, i) => (
                <button
                  key={i}
                  type="button"
                  className={`dg-bubble ${line.side}${playingLineIdx === i ? ' playing' : ''}`}
                  onClick={() => playSingleLine(i)}
                >
                  <span className="dg-avatar" aria-hidden="true">
                    {line.avatar}
                  </span>
                  <div className="dg-b-body">
                    <div className="dg-b-speaker">{line.speaker} · 🔊</div>
                    <div className="dg-b-en">{line.en}</div>
                    {!hideZh && <div className="dg-b-zh">{line.zh}</div>}
                  </div>
                </button>
              ))}
            </div>

            <div className="dg-tip">
              <span>💡 重点句型：</span>
              <span>{scene.keyTip}</span>
            </div>

            <div className="dg-nav-row">
              <button
                type="button"
                className="btn ghost"
                onClick={() => {
                  clearSeq();
                  stopAllSpeech();
                  const prev = visibleScenes[(scenePos - 1 + visibleScenes.length) % visibleScenes.length];
                  if (prev) setSceneId(prev.id);
                }}
              >
                ◀ 上一个场景
              </button>
              <button
                type="button"
                className="btn primary"
                onClick={() => {
                  clearSeq();
                  stopAllSpeech();
                  const next = visibleScenes[(scenePos + 1) % visibleScenes.length];
                  if (next) setSceneId(next.id);
                }}
              >
                下一个场景 ▶
              </button>
            </div>
          </div>
        </div>
      )}

      {sub === 'grammar' && !quizActive && (
        <div className="dg-grammar">
          <div className="dg-rules-grid">
            {GRAMMAR_RULES.map((r) => (
              <div key={r.id} className="dg-rule-card">
                <div className="dg-rule-top">
                  <b>
                    {r.emoji} {r.title}
                  </b>
                  <button
                    type="button"
                    className="dg-rule-say"
                    onClick={() => speakZh(r.sayZh, 0.94)}
                  >
                    🔊 听老师讲
                  </button>
                </div>
                <div className="dg-rule-formula">{r.formula}</div>
                <div className="dg-rule-ex">{r.examples}</div>
              </div>
            ))}
          </div>

          <div className="dg-quiz-launch">
            <div className="math-intro-emoji">✏️⭐</div>
            <div className="math-intro-title">基础语法小闯关（每次 {QUIZ_LEN} 题）</div>
            <div className="math-intro-desc">
              学完上面的 4 个魔法口诀，来挑战一下 be 动词、a/an、名词复数和日常情景应答吧！
            </div>
            <div className="btn-row">
              <button type="button" className="btn primary" onClick={startQuiz}>
                🚀 开始语法闯关
              </button>
            </div>
          </div>
        </div>
      )}

      {sub === 'grammar' && quizActive && !quizDone && curQ && (
        <div>
          <div className="dt-meta-bar">
            <span className="q-badge">
              第 {quizIdx + 1} / {QUIZ_LEN} 题 · {curQ.item.tag}
            </span>
            <span className="q-score">答对 {quizScore} 题</span>
          </div>
          <div className="quiz-bar">
            <i style={{ width: `${(quizIdx / QUIZ_LEN) * 100}%` }} />
          </div>

          <div className="dg-q-box">
            <div className="dg-q-sent">
              {picked !== null ? curQ.item.sentence.replace('___', curQ.item.ans) : curQ.item.sentence}
            </div>
            <div className="dg-q-zh">{curQ.item.zh}</div>
            <button
              type="button"
              className="dg-rule-say"
              style={{ marginTop: 8 }}
              onClick={() =>
                speakSeq([
                  {
                    text: curQ.item.sentence.replace('___', 'blank').replace(/—/g, ''),
                    rate: 0.88,
                  },
                ])
              }
            >
              🔊 听英文句子
            </button>
          </div>

          <div className="options">
            {curQ.options.map((opt) => {
              let cls = 'option dg-q-opt';
              if (picked !== null) {
                if (opt === curQ.item.ans) cls += ' right';
                else if (opt === picked) cls += ' wrong';
              }
              return (
                <button
                  key={opt}
                  type="button"
                  className={cls}
                  disabled={picked !== null}
                  onClick={() => handleChoose(opt)}
                >
                  {opt}
                </button>
              );
            })}
          </div>

          {picked !== null && (
            <div className="dg-q-fb">
              {picked === curQ.item.ans ? '🎉 答对啦！' : `💡 正确答案是「${curQ.item.ans}」。`}
              {curQ.item.explain}
            </div>
          )}
        </div>
      )}

      {sub === 'grammar' && quizActive && quizDone && (
        <div className="dt-done">
          <div className="math-intro-emoji">{quizScore === QUIZ_LEN ? '🏆' : '🎉'}</div>
          <div className="math-intro-title">
            语法闯关答对 {quizScore} / {QUIZ_LEN} 题
          </div>
          <div className="result-stars">
            {'⭐'.repeat(quizScore === QUIZ_LEN ? 5 : quizScore >= 5 ? 3 : quizScore >= 3 ? 2 : 1)}
          </div>
          <div className="result-msg">
            {quizScore === QUIZ_LEN
              ? '全对！英语小语法全被你拿下啦！'
              : '表现很棒，再看一眼上面的语法口诀就能满分咯！'}
          </div>
          <div className="btn-row">
            <button type="button" className="btn primary" onClick={startQuiz}>
              🔁 再练一轮
            </button>
            <button type="button" className="btn ghost" onClick={() => setQuizActive(false)}>
              📘 回语法口诀卡
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
