import { useCallback, useEffect, useMemo, useState } from 'react';
import { shuffle } from '../../core/dom';
import { beep } from '../../core/sfx';

export interface DrillWordItem {
  id: string;
  word: string;
  reading: string;
  zh: string;
  jlpt: 'N5' | 'N4' | 'N3' | 'N2' | 'N1';
  pos?: string;
  accent?: string;
  tip?: string;
  exampleRuby?: string;
  exampleZh?: string;
}

export type DrillMode = 'mix' | 'jp2zh' | 'zh2jp' | 'kanji2kana' | 'listen';
type ConcreteQKind = 'jp2zh' | 'zh2jp' | 'kanji2kana' | 'listen';

interface DrillQuestion {
  item: DrillWordItem;
  kind: ConcreteQKind;
  options: Array<{ key: string; label: string; sub?: string }>;
  answerKey: string;
}

interface JpVocabDrillProps {
  title: string;
  /** 本组优先词池（如本课核心+配套词，或当前单元 20 词） */
  words: DrillWordItem[];
  /** 更大干扰项/抽考池（如整个 N5/N4/N3/N2 词库） */
  distractorPool: DrillWordItem[];
  /** 是否允许在「当前范围 / 本级随机抽考」之间切换 */
  allowFullTierScope?: boolean;
  fullTierLabel?: string;
  sayJa: (text: string) => void;
  onWordResult: (item: DrillWordItem, correct: boolean) => void;
  onExit?: () => void;
  exitLabel?: string;
}

const MODE_OPTIONS: Array<{ id: DrillMode; label: string }> = [
  { id: 'mix', label: '🔀 综合混考' },
  { id: 'jp2zh', label: '日 → 中' },
  { id: 'zh2jp', label: '中 → 日' },
  { id: 'kanji2kana', label: '汉字 → 读音' },
  { id: 'listen', label: '🎧 听音盲选' },
];

const KIND_TAG: Record<ConcreteQKind, string> = {
  jp2zh: '日 → 中 · 看词选义',
  zh2jp: '中 → 日 · 看义选词',
  kanji2kana: 'JLPT 读音 · 汉字选假名',
  listen: '🎧 听音盲选 · 听力辨词',
};

function hasKanji(s: string): boolean {
  return /[\u4e00-\u9faf]/.test(s);
}

function cleanSpeechWord(w: string): string {
  return w.replace(/^[～~]+/, '').replace(/[（(][^）)]*[）)]/g, '').trim() || w;
}

function speechTextForItem(item: { word: string; reading?: string }): string {
  return cleanSpeechWord(item.reading || item.word);
}

function resolveConcreteKind(mode: DrillMode, item: DrillWordItem, idx: number): ConcreteQKind {
  const canReadQuiz = hasKanji(item.word) && Boolean(item.reading) && item.reading !== item.word;
  if (mode === 'kanji2kana') return canReadQuiz ? 'kanji2kana' : 'jp2zh';
  if (mode !== 'mix') return mode;
  const cycle: ConcreteQKind[] = canReadQuiz
    ? ['jp2zh', 'kanji2kana', 'zh2jp', 'listen']
    : ['jp2zh', 'zh2jp', 'listen'];
  return cycle[idx % cycle.length];
}

function buildQuestion(
  item: DrillWordItem,
  kind: ConcreteQKind,
  pool: DrillWordItem[],
): DrillQuestion {
  const others = shuffle(pool.filter((x) => x.id !== item.id && x.word !== item.word));
  const picked: DrillWordItem[] = [];
  const usedLabels = new Set<string>();

  const labelFor = (w: DrillWordItem) => {
    if (kind === 'jp2zh') return w.zh;
    if (kind === 'kanji2kana') return w.reading || w.word;
    if (kind === 'listen') return `${w.word}（${w.zh.split(/[；;]/)[0].slice(0, 12)}）`;
    return w.word;
  };

  const correctLabel = labelFor(item);
  usedLabels.add(correctLabel);

  for (const cand of others) {
    if (picked.length >= 3) break;
    const lbl = labelFor(cand);
    if (!lbl || usedLabels.has(lbl)) continue;
    usedLabels.add(lbl);
    picked.push(cand);
  }

  const allFour = shuffle([item, ...picked]).map((w) => ({
    key: w.id,
    label: labelFor(w),
    sub: kind === 'zh2jp' && hasKanji(w.word) ? w.reading : undefined,
  }));

  return {
    item,
    kind,
    options: allFour,
    answerKey: item.id,
  };
}

export function JpVocabDrill({
  title,
  words,
  distractorPool,
  allowFullTierScope = false,
  fullTierLabel = '本级随机抽考',
  sayJa,
  onWordResult,
  onExit,
  exitLabel = '← 返回词表',
}: JpVocabDrillProps) {
  const [mode, setMode] = useState<DrillMode>('mix');
  const [roundLen, setRoundLen] = useState<number>(10);
  const [scope, setScope] = useState<'unit' | 'tier'>('unit');

  const [questions, setQuestions] = useState<DrillQuestion[]>([]);
  const [idx, setIdx] = useState(0);
  const [pickedKey, setPickedKey] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const [wrongItems, setWrongItems] = useState<DrillWordItem[]>([]);
  const [done, setDone] = useState(false);
  const [isRetryRound, setIsRetryRound] = useState(false);

  const effectiveDistractors = useMemo(
    () => (distractorPool.length >= 8 ? distractorPool : words),
    [distractorPool, words],
  );

  const startRound = useCallback(
    (opts?: {
      customWords?: DrillWordItem[];
      nextMode?: DrillMode;
      nextLen?: number;
      nextScope?: 'unit' | 'tier';
      retry?: boolean;
    }) => {
      const m = opts?.nextMode ?? mode;
      const len = opts?.nextLen ?? roundLen;
      const sc = opts?.nextScope ?? scope;
      const source = opts?.customWords?.length
        ? opts.customWords
        : sc === 'tier' && allowFullTierScope && distractorPool.length > 0
          ? distractorPool
          : words;
      if (!source.length) return;

      const targetCount = opts?.customWords?.length
        ? opts.customWords.length
        : len === 0
          ? source.length
          : Math.min(len, source.length);
      const chosen = shuffle(source).slice(0, targetCount);
      const built = chosen.map((item, i) =>
        buildQuestion(item, resolveConcreteKind(m, item, i), effectiveDistractors),
      );
      setQuestions(built);
      setIdx(0);
      setPickedKey(null);
      setScore(0);
      setWrongItems([]);
      setDone(false);
      setIsRetryRound(Boolean(opts?.retry));
    },
    [mode, roundLen, scope, allowFullTierScope, distractorPool, words, effectiveDistractors],
  );

  // 当词池变化时自动开启一轮
  const poolSig = `${title}-${words.length}-${words[0]?.id || ''}`;
  useEffect(() => {
    startRound();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [poolSig]);

  const curQ = questions[idx] || null;

  // 听音盲选切题时自动播报单词
  useEffect(() => {
    if (!done && curQ && curQ.kind === 'listen' && pickedKey === null) {
      sayJa(speechTextForItem(curQ.item));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idx, done, curQ?.item.id, curQ?.kind]);

  const handleChoose = (optKey: string) => {
    if (!curQ || pickedKey !== null) return;
    setPickedKey(optKey);
    const ok = optKey === curQ.answerKey;
    if (ok) {
      setScore((s) => s + 1);
      beep('ok');
      sayJa(speechTextForItem(curQ.item));
    } else {
      beep('no');
      setWrongItems((prev) =>
        prev.some((w) => w.id === curQ.item.id) ? prev : [...prev, curQ.item],
      );
    }
    onWordResult(curQ.item, ok);
  };

  const handleNext = () => {
    if (idx + 1 >= questions.length) {
      setDone(true);
    } else {
      setIdx((i) => i + 1);
      setPickedKey(null);
    }
  };

  if (!words.length) {
    return <div className="jp-empty-box">暂无可练习词汇，请先加载词库。</div>;
  }

  const accuracy = questions.length ? Math.round((score / questions.length) * 100) : 0;

  return (
    <div className="jp-drill-wrap">
      {/* 顶部模式与题量配置栏 */}
      <div className="jp-drill-config">
        <div className="jp-drill-head">
          <div className="jp-drill-title">
            🎯 {title}
            {isRetryRound && <span className="jp-drill-retry-tag">错题重刷中</span>}
          </div>
          {onExit && (
            <button type="button" className="jp-tool-btn" onClick={onExit}>
              {exitLabel}
            </button>
          )}
        </div>

        <div className="jp-drill-pills" role="group" aria-label="选择题型">
          {MODE_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              className={`jp-drill-pill${mode === opt.id ? ' on' : ''}`}
              onClick={() => {
                setMode(opt.id);
                startRound({ nextMode: opt.id });
              }}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="jp-drill-subbar">
          <div className="jp-drill-pills">
            {([10, 20, 0] as const).map((len) => (
              <button
                key={len}
                type="button"
                className={`jp-drill-mini${roundLen === len ? ' on' : ''}`}
                onClick={() => {
                  setRoundLen(len);
                  startRound({ nextLen: len });
                }}
              >
                {len === 0 ? `全部(${scope === 'tier' ? Math.min(30, distractorPool.length) : words.length})` : `${len} 题`}
              </button>
            ))}
          </div>
          {allowFullTierScope && distractorPool.length > words.length && (
            <div className="jp-drill-pills">
              <button
                type="button"
                className={`jp-drill-mini${scope === 'unit' ? ' on' : ''}`}
                onClick={() => {
                  setScope('unit');
                  startRound({ nextScope: 'unit' });
                }}
              >
                当前单元
              </button>
              <button
                type="button"
                className={`jp-drill-mini${scope === 'tier' ? ' on' : ''}`}
                onClick={() => {
                  setScope('tier');
                  const safeLen = roundLen === 0 ? 20 : roundLen;
                  if (roundLen === 0) setRoundLen(20);
                  startRound({ nextScope: 'tier', nextLen: safeLen });
                }}
              >
                🎲 {fullTierLabel}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* 结算卡片 */}
      {done ? (
        <div className="jp-drill-result">
          <div className="jp-dr-emoji">{accuracy >= 90 ? '🏆' : accuracy >= 70 ? '🎉' : '💪'}</div>
          <div className="jp-dr-score">
            答对 <b>{score}</b> / {questions.length} 题（正确率 {accuracy}%）
          </div>
          <div className="jp-dr-msg">
            {wrongItems.length === 0
              ? '全对通关！这一轮词汇已经稳稳装进脑子里啦！'
              : `本轮有 ${wrongItems.length} 个薄弱词已自动收入 🧠 复习本，建议趁热马上重刷一遍！`}
          </div>

          <div className="jp-dr-actions">
            {wrongItems.length > 0 && (
              <button
                type="button"
                className="btn primary"
                onClick={() => startRound({ customWords: wrongItems, retry: true })}
              >
                🔁 只刷本轮错题（{wrongItems.length} 题）
              </button>
            )}
            <button type="button" className="btn mint" onClick={() => startRound()}>
              🎲 再刷一轮新题
            </button>
            {onExit && (
              <button type="button" className="btn ghost" onClick={onExit}>
                {exitLabel}
              </button>
            )}
          </div>

          {wrongItems.length > 0 && (
            <div className="jp-dr-wronglist">
              <div className="jp-dr-wrong-h">📕 本轮错题速览（点击 🔊 马上跟读）</div>
              {wrongItems.map((w) => (
                <div key={w.id} className="jp-dr-wrong-row">
                  <button
                    type="button"
                    className="jp-mini-say"
                    onClick={() => sayJa(speechTextForItem(w))}
                  >
                    🔊
                  </button>
                  <div className="jp-dr-wrong-main">
                    <b>{w.word}</b>
                    <span>{w.reading}</span>
                    {w.accent && <span className="jp-accent-pill">{w.accent}</span>}
                  </div>
                  <div className="jp-dr-wrong-zh">{w.zh}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : curQ ? (
        <div className="jp-quiz-box">
          <div className="dt-meta-bar">
            <span className="q-badge">
              {KIND_TAG[curQ.kind]} · 第 {idx + 1} / {questions.length} 题
            </span>
            <span className="q-badge">
              当前得分 {score} · 错 {wrongItems.length}
            </span>
          </div>

          {/* 题干区 */}
          <div className="jp-kanji-hero">
            {curQ.kind === 'listen' ? (
              pickedKey === null ? (
                <button
                  type="button"
                  className="btn primary jp-listen-play"
                  onClick={() => sayJa(speechTextForItem(curQ.item))}
                >
                  🎧 点击重听单词发音
                </button>
              ) : (
                <button
                  type="button"
                  className="jp-vocab-word-btn"
                  onClick={() => sayJa(speechTextForItem(curQ.item))}
                >
                  <span className="jp-kanji-word">{curQ.item.word}</span>
                  <span className="jp-vocab-audio-hint">
                    🔊 {curQ.item.reading}
                    {curQ.item.accent ? ` ${curQ.item.accent}` : ''}
                  </span>
                </button>
              )
            ) : curQ.kind === 'zh2jp' ? (
              <button
                type="button"
                className="jp-vocab-word-btn"
                onClick={() => sayJa(speechTextForItem(curQ.item))}
              >
                <span className="jp-drill-zh-main">{curQ.item.zh}</span>
                {curQ.item.pos && (
                  <span className="jp-drill-zh-pos">
                    {curQ.item.pos} · {curQ.item.jlpt}
                  </span>
                )}
                <span className="jp-vocab-audio-hint">
                  {pickedKey === null
                    ? '🔊 听发音提示'
                    : `🔊 ${curQ.item.word}（${curQ.item.reading}）· 点击听发音`}
                </span>
              </button>
            ) : (
              <button
                type="button"
                className="jp-vocab-word-btn"
                onClick={() => sayJa(speechTextForItem(curQ.item))}
              >
                <span className="jp-kanji-word">{curQ.item.word}</span>
                <span className="jp-vocab-audio-hint">
                  {curQ.kind === 'kanji2kana' && pickedKey === null
                    ? '请选择正确假名读音（点此可听发音提示）'
                    : '🔊 点击听发音'}
                </span>
              </button>
            )}
          </div>

          {/* 4 个大选项 */}
          <div className="jp-opt-col">
            {curQ.options.map((opt, i) => {
              const isRight = opt.key === curQ.answerKey;
              const cls =
                pickedKey === null
                  ? ''
                  : isRight
                    ? ' ok'
                    : opt.key === pickedKey
                      ? ' bad'
                      : '';
              return (
                <button
                  key={`${curQ.item.id}-${opt.key}-${i}`}
                  type="button"
                  className={`jp-opt-btn wide${cls}`}
                  onClick={() => handleChoose(opt.key)}
                >
                  <span className="jp-opt-num">{i + 1}</span>
                  <span className="jp-drill-opt-txt">
                    {opt.label}
                    {opt.sub && pickedKey !== null && (
                      <small className="jp-drill-opt-sub">（{opt.sub}）</small>
                    )}
                  </span>
                </button>
              );
            })}
          </div>

          {/* 即时解析 */}
          {pickedKey !== null && (
            <div className="jp-explain-card">
              <div className="jp-explain-head" style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="jp-mini-say"
                  aria-label="听单词发音"
                  onClick={() => sayJa(speechTextForItem(curQ.item))}
                >
                  🔊
                </button>
                <span>
                  {pickedKey === curQ.answerKey
                    ? `✅ 答对了！${curQ.item.word}（${curQ.item.reading}）＝ ${curQ.item.zh}`
                    : `❌ 正确答案：${curQ.item.word}（${curQ.item.reading}）＝ ${curQ.item.zh}（已自动加入 🧠 复习本）`}
                </span>
              </div>
              {curQ.item.tip && <div className="jp-explain-tip">💡 {curQ.item.tip}</div>}
              {curQ.item.exampleRuby && (
                <button
                  type="button"
                  className="jp-explain-ex"
                  onClick={() => sayJa(curQ.item.exampleRuby!)}
                >
                  🔊 例句：{curQ.item.exampleRuby.replace(/\{([^|{}]+)\|[^|{}]+\}/g, '$1')}
                  {curQ.item.exampleZh ? ` · ${curQ.item.exampleZh}` : ''}
                </button>
              )}
              <div className="jp-explain-foot">
                <button type="button" className="btn primary" onClick={handleNext}>
                  {idx + 1 >= questions.length ? '查看本轮成绩单 →' : '下一题 →'}
                </button>
              </div>
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}
