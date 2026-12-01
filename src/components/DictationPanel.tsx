import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { shuffle } from '../core/dom';
import { beep, confetti } from '../core/sfx';
import { speakSeq, speakZh, stopAllSpeech } from '../core/speech';
import { addStars } from '../core/stars';
import { recordEvent, recordWrong } from '../core/telemetry';

export interface DictationEntry {
  id: string;
  /** 答案主展示（汉字或英文单词） */
  answer: string;
  /** 辅助注音/拼音/Emoji */
  sub: string;
  /** 中文释义或组词提示 */
  meaning: string;
  /** 听写时播报的词语提示（中文：组词，如「春天」；英文：中文意思） */
  hintWord: string;
  /** 例句/扩展提示（可选） */
  example?: string;
}

export interface DictationGroup {
  id: string;
  label: string;
  items: DictationEntry[];
  /** 可选显示词数（用于未按需加载的年级提前展示真实字数） */
  countHint?: number;
}

interface DictationPanelProps {
  mode: 'zh' | 'en';
  moduleId: 'hanzi' | 'word';
  title: string;
  subtitle: string;
  groups: DictationGroup[];
  defaultGroupId?: string;
  onSelectGroup?: (groupId: string) => void;
  loading?: boolean;
  customSlot?: React.ReactNode;
}

type Stage = 'setup' | 'running' | 'review' | 'done';
type EnStyle = 'en-listen' | 'en-zh';

const COUNT_OPTIONS = [5, 8, 10, 15];
const PAUSE_OPTIONS = [
  { sec: 5, label: '5 秒（较快）' },
  { sec: 8, label: '8 秒（推荐）' },
  { sec: 12, label: '12 秒（慢慢写）' },
  { sec: 0, label: '手动点下一个' },
];

export function DictationPanel({
  mode,
  moduleId,
  title,
  subtitle,
  groups,
  defaultGroupId,
  onSelectGroup,
  loading = false,
  customSlot,
}: DictationPanelProps) {
  const [groupId, setGroupId] = useState<string>(() => defaultGroupId || groups[0]?.id || '');
  const [count, setCount] = useState<number>(8);
  const [pauseSec, setPauseSec] = useState<number>(8);
  const [enStyle, setEnStyle] = useState<EnStyle>('en-listen');

  const [stage, setStage] = useState<Stage>('setup');
  const [queue, setQueue] = useState<DictationEntry[]>([]);
  const [idx, setIdx] = useState<number>(0);
  const [paused, setPaused] = useState<boolean>(false);
  const [peeked, setPeeked] = useState<boolean>(false);
  const [phase, setPhase] = useState<'speaking' | 'writing'>('speaking');
  const [remainSec, setRemainSec] = useState<number>(0);

  // review marks: true = right, false = wrong, undefined = unmarked
  const [marks, setMarks] = useState<Record<string, boolean>>({});
  const [resultStars, setResultStars] = useState<number>(0);
  const [resultScore, setResultScore] = useState<number>(0);

  const leadTimerRef = useRef<number | null>(null);
  const tickTimerRef = useRef<number | null>(null);

  const activeGroup = useMemo(
    () => groups.find((g) => g.id === groupId) || groups[0],
    [groups, groupId],
  );

  const clearTimers = useCallback(() => {
    if (leadTimerRef.current !== null) {
      window.clearTimeout(leadTimerRef.current);
      leadTimerRef.current = null;
    }
    if (tickTimerRef.current !== null) {
      window.clearInterval(tickTimerRef.current);
      tickTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      clearTimers();
      stopAllSpeech();
    };
  }, [clearTimers]);

  const speakCurrentItem = useCallback(
    (item: DictationEntry, position: number) => {
      if (mode === 'zh') {
        const num = position + 1;
        const text =
          item.answer.length > 1
            ? `第${num}个，${item.answer}。再听一遍：${item.answer}。`
            : `第${num}个，${item.hintWord}。${item.hintWord}的「${item.answer}」。再听一遍：${item.hintWord}。`;
        speakZh(text, 0.9);
      } else if (enStyle === 'en-zh') {
        const num = position + 1;
        speakZh(`第${num}个，请写出英文单词：${item.meaning}。再听一遍：${item.meaning}。`, 0.92);
      } else {
        speakSeq(
          [
            { text: item.answer, rate: 0.86 },
            { text: item.answer, rate: 0.84 },
          ],
          0.85,
        );
      }
    },
    [mode, enStyle],
  );

  const launchItem = useCallback(
    (list: DictationEntry[], targetIdx: number) => {
      clearTimers();
      stopAllSpeech();
      if (targetIdx >= list.length) {
        setStage('review');
        speakZh('听写完毕啦！请对照下面的标准答案，给自己打勾吧！', 0.94);
        return;
      }
      const item = list[targetIdx];
      setIdx(targetIdx);
      setPeeked(false);
      setPaused(false);
      setPhase('speaking');
      setRemainSec(pauseSec);
      speakCurrentItem(item, targetIdx);

      if (pauseSec > 0) {
        const leadMs = mode === 'zh' ? 4200 : enStyle === 'en-zh' ? 3600 : 2400;
        leadTimerRef.current = window.setTimeout(() => {
          setPhase('writing');
          let left = pauseSec;
          setRemainSec(left);
          tickTimerRef.current = window.setInterval(() => {
            left -= 1;
            setRemainSec(Math.max(0, left));
            if (left <= 0) {
              clearTimers();
              launchItem(list, targetIdx + 1);
            }
          }, 1000);
        }, leadMs);
      } else {
        leadTimerRef.current = window.setTimeout(() => {
          setPhase('writing');
        }, 1600);
      }
    },
    [clearTimers, pauseSec, mode, enStyle, speakCurrentItem],
  );

  const startSession = (customItems?: DictationEntry[]) => {
    const pool = customItems && customItems.length ? customItems : activeGroup?.items || [];
    if (!pool.length) return;
    const picked = customItems ? shuffle(pool) : shuffle(pool).slice(0, Math.min(count, pool.length));
    setQueue(picked);
    setMarks({});
    setStage('running');
    launchItem(picked, 0);
  };

  const handleTogglePause = () => {
    if (paused) {
      setPaused(false);
      if (pauseSec > 0) {
        setPhase('writing');
        let left = Math.max(2, remainSec || pauseSec);
        setRemainSec(left);
        clearTimers();
        tickTimerRef.current = window.setInterval(() => {
          left -= 1;
          setRemainSec(Math.max(0, left));
          if (left <= 0) {
            clearTimers();
            launchItem(queue, idx + 1);
          }
        }, 1000);
      }
    } else {
      setPaused(true);
      clearTimers();
      stopAllSpeech();
    }
  };

  const handleReplay = () => {
    const item = queue[idx];
    if (!item) return;
    if (paused) {
      speakCurrentItem(item, idx);
    } else {
      launchItem(queue, idx);
    }
  };

  const handleNext = () => {
    launchItem(queue, idx + 1);
  };

  const handleFinishEarly = () => {
    clearTimers();
    stopAllSpeech();
    setStage('review');
  };

  const handleMarkAllRight = () => {
    const next: Record<string, boolean> = {};
    queue.forEach((it) => {
      next[it.id] = true;
    });
    setMarks(next);
  };

  const handleSubmitReview = () => {
    const total = queue.length;
    const wrongList: DictationEntry[] = [];
    let rightCount = 0;

    queue.forEach((it) => {
      const ok = marks[it.id] !== false;
      if (ok) rightCount += 1;
      else wrongList.push(it);
    });

    wrongList.forEach((it) => {
      recordWrong({
        module: moduleId,
        category: mode === 'zh' ? '汉字听写' : '英语听写',
        question: mode === 'zh' ? `听写「${it.hintWord}」中的「${it.answer}」` : `听写英文单词「${it.meaning}」`,
        correctAnswer: mode === 'zh' ? `${it.answer}（${it.sub}）` : `${it.answer}（${it.meaning}）`,
        userAnswer: '纸本听写待巩固',
      });
    });

    const ratio = total ? rightCount / total : 0;
    const stars = ratio === 1 ? 5 : ratio >= 0.8 ? 3 : ratio >= 0.6 ? 2 : 1;
    addStars(stars);
    setResultScore(rightCount);
    setResultStars(stars);

    recordEvent({
      module: moduleId,
      action: 'dictation-finish',
      title: `${mode === 'zh' ? '汉字' : '英语'} · 自动报听写（${activeGroup?.label || ''}）`,
      score: rightCount,
      total,
      stars,
      detail: wrongList.length
        ? `需巩固：${wrongList.map((x) => x.answer).join('、')}`
        : '全部听写正确！',
    });

    setStage('done');
    if (ratio >= 0.8) {
      beep('ok');
      confetti(44);
      speakZh(ratio === 1 ? '太棒啦！全部听写正确，你是听写小冠军！' : '写得非常棒，继续加油！', 0.94);
    } else {
      beep('ok');
      speakZh('听写完成啦，错题已经收进错题本，点下面可以专练错词哦！', 0.94);
    }
  };

  const wrongEntries = useMemo(
    () => queue.filter((it) => marks[it.id] === false),
    [queue, marks],
  );

  const currentItem = queue[idx];

  return (
    <div className="panel-card dt-panel">
      <div className="mod-head">
        <h2>{title}</h2>
        <p>{subtitle}</p>
      </div>

      {stage === 'setup' && (
        <div className="dt-setup">
          <div className="dt-sec">
            <div className="dt-sec-label">📚 1. 选择听写范围</div>
            <div className="dt-chips">
              {groups.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  className={`hz-chip${g.id === groupId ? ' on' : ''}`}
                  onClick={() => {
                    setGroupId(g.id);
                    onSelectGroup?.(g.id);
                  }}
                >
                  {g.label}（{g.countHint ?? g.items.length}）
                </button>
              ))}
            </div>
            {customSlot}
          </div>

          {mode === 'en' && (
            <div className="dt-sec">
              <div className="dt-sec-label">🎧 2. 选择播报方式</div>
              <div className="dt-chips">
                <button
                  type="button"
                  className={`hz-chip${enStyle === 'en-listen' ? ' on' : ''}`}
                  onClick={() => setEnStyle('en-listen')}
                >
                  🇺🇸 听英文写单词（读两遍）
                </button>
                <button
                  type="button"
                  className={`hz-chip${enStyle === 'en-zh' ? ' on' : ''}`}
                  onClick={() => setEnStyle('en-zh')}
                >
                  🇨🇳 听中文默写英文
                </button>
              </div>
            </div>
          )}

          <div className="dt-sec">
            <div className="dt-sec-label">🔢 {mode === 'en' ? '3' : '2'}. 每次听写几个词？</div>
            <div className="dt-chips">
              {COUNT_OPTIONS.map((n) => (
                <button
                  key={n}
                  type="button"
                  className={`hz-chip${count === n ? ' on' : ''}`}
                  onClick={() => setCount(n)}
                >
                  {n} 个词
                </button>
              ))}
            </div>
          </div>

          <div className="dt-sec">
            <div className="dt-sec-label">⏱️ {mode === 'en' ? '4' : '3'}. 每词书写停顿时间</div>
            <div className="dt-chips">
              {PAUSE_OPTIONS.map((opt) => (
                <button
                  key={opt.sec}
                  type="button"
                  className={`hz-chip${pauseSec === opt.sec ? ' on' : ''}`}
                  onClick={() => setPauseSec(opt.sec)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="dt-tip-card">
            <span>📝</span>
            <span>
              请先准备好<strong>听写本和铅笔</strong>！AI 老师会自动每个词播报两遍，写完后屏幕会一键亮出大字标准答案，自己核对打勾赚星星！
            </span>
          </div>

          <div className="btn-row">
            <button
              type="button"
              className="btn primary dt-start-btn"
              disabled={loading || !activeGroup?.items.length}
              onClick={() => startSession()}
            >
              {loading
                ? '⏳ 正在加载本册字库...'
                : !activeGroup?.items.length
                  ? '✍️ 请先输入要听写的生字/词语'
                  : '🚀 开始自动报听写'}
            </button>
          </div>
        </div>
      )}

      {stage === 'running' && currentItem && (
        <div className="dt-running">
          <div className="dt-meta-bar">
            <span className="q-badge">
              第 {idx + 1} / {queue.length} 题
            </span>
            <span className="q-score">{paused ? '⏸️ 已暂停' : phase === 'speaking' ? '🎙️ 老师报词中...' : '✏️ 书写中...'}</span>
          </div>

          <div className="dt-progress">
            <div className="dt-progress-fill" style={{ width: `${((idx + 1) / queue.length) * 100}%` }} />
          </div>

          <div className="dt-stage-box">
            <button
              type="button"
              className={`speaker dt-speaker${!paused && phase === 'speaking' ? ' pulse' : ''}`}
              onClick={handleReplay}
              aria-label="再听一遍"
            >
              🔊
            </button>

            <div className="dt-status-big">
              {paused
                ? '已暂停，准备好点「继续」'
                : phase === 'speaking'
                  ? '请竖起耳朵仔细听老师读哦...'
                  : pauseSec > 0
                    ? `请在本子上写下来 · 还剩 ${remainSec} 秒`
                    : '写完后点下方「下一个」继续'}
            </div>

            {mode === 'en' && enStyle === 'en-listen' && (
              <button
                type="button"
                className="dt-hint-btn"
                onClick={() => speakZh(`中文意思是：${currentItem.meaning}`, 0.92)}
              >
                💡 听一下中文意思提示
              </button>
            )}

            {peeked ? (
              <div className="dt-peek-box">
                <span className="dt-peek-ans">{currentItem.answer}</span>
                <span className="dt-peek-sub">
                  {currentItem.sub} · {currentItem.meaning}
                </span>
              </div>
            ) : (
              <button type="button" className="dt-peek-link" onClick={() => setPeeked(true)}>
                👀 实在想不起来？偷看一眼这个词
              </button>
            )}
          </div>

          <div className="dt-controls">
            <button type="button" className="btn ghost" onClick={handleReplay}>
              🔊 重听一遍
            </button>
            <button type="button" className="btn ghost" onClick={handleTogglePause}>
              {paused ? '▶️ 继续' : '⏸️ 暂停'}
            </button>
            <button type="button" className="btn primary" onClick={handleNext}>
              {idx + 1 >= queue.length ? '📋 看答案' : '⏭️ 下一个'}
            </button>
          </div>

          <div className="dt-early-row">
            <button type="button" className="dt-peek-link" onClick={handleFinishEarly}>
              提前结束并核对答案
            </button>
          </div>
        </div>
      )}

      {stage === 'review' && (
        <div className="dt-review">
          <div className="dt-review-head">
            <div>
              <h3>📋 对照本子核对答案</h3>
              <p>点卡片可重听发音；写错的词点「❌ 要再练」，系统会自动收进错题本并支持专练！</p>
            </div>
            <button type="button" className="btn mint dt-all-ok" onClick={handleMarkAllRight}>
              🎉 全部写对啦
            </button>
          </div>

          <div className="dt-ans-grid">
            {queue.map((it, i) => {
              const status = marks[it.id];
              return (
                <div
                  key={it.id}
                  className={`dt-ans-card${status === true ? ' ok' : status === false ? ' bad' : ''}`}
                >
                  <button
                    type="button"
                    className="dt-ans-top"
                    onClick={() =>
                      mode === 'zh'
                        ? speakZh(`${it.answer}，${it.meaning}`, 0.9)
                        : speakSeq([{ text: it.answer, rate: 0.88 }])
                    }
                  >
                    <span className="dt-ans-num">#{i + 1}</span>
                    {mode === 'zh' ? (
                      it.answer.length <= 1 ? (
                        <span className="dt-tianzige">{it.answer}</span>
                      ) : (
                        <span className="dt-tianzige-row">
                          {[...it.answer].map((ch, k) => (
                            <span key={k} className="dt-tianzige sm">
                              {ch}
                            </span>
                          ))}
                        </span>
                      )
                    ) : (
                      <span className="dt-en-word">{it.answer}</span>
                    )}
                    <span className="dt-ans-sub">{it.sub}</span>
                    <span className="dt-ans-mean">{it.meaning}</span>
                  </button>
                  <div className="dt-mark-row">
                    <button
                      type="button"
                      className={`dt-mark-btn ok${status === true ? ' active' : ''}`}
                      onClick={() => setMarks((prev) => ({ ...prev, [it.id]: true }))}
                    >
                      ✅ 对了
                    </button>
                    <button
                      type="button"
                      className={`dt-mark-btn bad${status === false ? ' active' : ''}`}
                      onClick={() => setMarks((prev) => ({ ...prev, [it.id]: false }))}
                    >
                      ❌ 再练
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="btn-row">
            <button type="button" className="btn primary dt-start-btn" onClick={handleSubmitReview}>
              🏆 完成核对，领取星星！
            </button>
          </div>
        </div>
      )}

      {stage === 'done' && (
        <div className="dt-done">
          <div className="math-intro-emoji">{resultScore === queue.length ? '🏆' : '🎉'}</div>
          <div className="math-intro-title">
            本次听写答对 {resultScore} / {queue.length} 词
          </div>
          <div className="result-stars">{'⭐'.repeat(resultStars)}</div>
          <div className="result-msg">
            {resultScore === queue.length
              ? '全对！字迹工整又准确，听写小冠军就是你！'
              : `有 ${wrongEntries.length} 个词标为需要巩固，已经记进错题本，趁热再听写一遍吧！`}
          </div>
          <div className="btn-row">
            {wrongEntries.length > 0 && (
              <button
                type="button"
                className="btn primary"
                onClick={() => startSession(wrongEntries)}
              >
                🔁 专练这 {wrongEntries.length} 个错词
              </button>
            )}
            <button
              type="button"
              className="btn ghost"
              onClick={() => {
                setStage('setup');
              }}
            >
              🆕 再听写一组
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
