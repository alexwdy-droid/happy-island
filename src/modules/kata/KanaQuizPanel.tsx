import { useCallback, useEffect, useMemo, useState } from 'react';
import { prefetchAiAudio, speakRichJaParts } from '../../core/aiTts';
import { shuffle } from '../../core/dom';
import { beep, confetti } from '../../core/sfx';
import { stopAllSpeech } from '../../core/speech';
import { addStars } from '../../core/stars';
import { recordEvent, recordWrong } from '../../core/telemetry';
import { HIRA_DATA, KA_LESSONS, KATA_DATA, type KanaLessonEntry } from './controller';

type KanaScript = 'hira' | 'kata';
type ScriptFilter = 'hira' | 'kata' | 'both';
type RangeFilter = 'all' | 'first' | 'second' | 'confusable';
type QuizMode = 'read' | 'listen' | 'pair' | 'mix';
type QuestionKind = 'read' | 'listen' | 'pair';

interface KanaItem {
  id: string;
  idx: number;
  script: KanaScript;
  kana: string;
  pair: string;
  romaji: string;
  /** 听音去重键：を/ヲ 读音等同 お/オ，避免同音假名同时出现在听音选项里 */
  soundKey: string;
  lesson: KanaLessonEntry;
}

interface QuizOption {
  label: string;
  isAns: boolean;
}

interface KanaQuestion {
  item: KanaItem;
  kind: QuestionKind;
  options: QuizOption[];
}

const CONFUSABLE_GROUPS: string[][] = [
  // 平假名形近易混组
  ['ぬ', 'め', 'ね', 'わ', 'れ'],
  ['あ', 'お'],
  ['さ', 'き', 'ち', 'ら'],
  ['は', 'ほ', 'ま', 'よ'],
  ['る', 'ろ'],
  ['い', 'り', 'こ'],
  ['す', 'む'],
  ['う', 'つ', 'く', 'へ'],
  // 片假名形近易混组
  ['シ', 'ツ', 'ソ', 'ン', 'ノ'],
  ['ウ', 'ワ', 'ク', 'ケ', 'タ', 'ヌ', 'フ', 'ラ'],
  ['ア', 'マ', 'ム', 'ヤ'],
  ['コ', 'ユ', 'ヨ', 'ニ', 'ミ'],
  ['チ', 'テ', 'ナ', 'メ', 'モ', 'キ'],
  ['ル', 'レ', 'ハ', 'ヒ', 'セ'],
];

const CONFUSABLE_SET = new Set<string>(CONFUSABLE_GROUPS.flat());

const TWINS_MAP = new Map<string, string[]>();
for (const group of CONFUSABLE_GROUPS) {
  for (const ch of group) {
    const prev = TWINS_MAP.get(ch) || [];
    for (const other of group) {
      if (other !== ch && !prev.includes(other)) prev.push(other);
    }
    TWINS_MAP.set(ch, prev);
  }
}

const ALL_KANA: KanaItem[] = [
  ...HIRA_DATA.map((it, idx) => ({
    id: `h-${idx}`,
    idx,
    script: 'hira' as const,
    kana: it.k,
    pair: KATA_DATA[idx].k,
    romaji: it.r,
    soundKey: it.r === 'wo' ? 'o' : it.r,
    lesson: KA_LESSONS.hira[idx],
  })),
  ...KATA_DATA.map((it, idx) => ({
    id: `k-${idx}`,
    idx,
    script: 'kata' as const,
    kana: it.k,
    pair: HIRA_DATA[idx].k,
    romaji: it.r,
    soundKey: it.r === 'wo' ? 'o' : it.r,
    lesson: KA_LESSONS.kata[idx],
  })),
];

const KANA_BY_CHAR = new Map<string, KanaItem>(ALL_KANA.map((k) => [k.kana, k]));

const MODE_META: Array<{ id: QuizMode; icon: string; label: string; desc: string }> = [
  { id: 'read', icon: '🔤', label: '看假名选读音', desc: '显示平/片假名，选出正确罗马音读法（默认）' },
  { id: 'listen', icon: '👂', label: '听音选假名', desc: '听标准日语读音，从 4 个假名里找出听到的那个' },
  { id: 'pair', icon: '🔁', label: '平片假名互认', desc: '看平假名选对应片假名，或看片假名选对应平假名' },
  { id: 'mix', icon: '🔀', label: '综合混考', desc: '认读、听音、平片互认三种题型随机组合考察' },
];

const SCRIPT_META: Array<{ id: ScriptFilter; label: string }> = [
  { id: 'both', label: 'あア 平片混合 (92)' },
  { id: 'hira', label: 'あ 仅平假名 (46)' },
  { id: 'kata', label: 'ア 仅片假名 (46)' },
];

const RANGE_META: Array<{ id: RangeFilter; label: string }> = [
  { id: 'all', label: '🌐 全部十行' },
  { id: 'first', label: '🌱 前半 (あ~な行)' },
  { id: 'second', label: '🌿 后半 (は~わ行)' },
  { id: 'confusable', label: '🔥 形近易混专项' },
];

function buildKanaQuestion(item: KanaItem, kind: QuestionKind): KanaQuestion {
  // 同字体候选池，确保干扰项难度合理且风格统一
  const sameScriptPool = ALL_KANA.filter((x) => x.script === item.script);
  const pairScriptPool = ALL_KANA.filter((x) => x.script !== item.script);

  if (kind === 'read') {
    const ansLabel = item.romaji;
    const seen = new Set<string>([ansLabel]);
    const distractors: QuizOption[] = [];

    // 优先放入形近双胞胎的读音（如 ぬ/め/ね 或 シ/ツ/ソ/ン），直击易错点
    const twins = shuffle(TWINS_MAP.get(item.kana) || [])
      .map((ch) => KANA_BY_CHAR.get(ch))
      .filter((x): x is KanaItem => Boolean(x));

    for (const cand of [...twins.slice(0, 2), ...shuffle(sameScriptPool)]) {
      if (seen.has(cand.romaji)) continue;
      seen.add(cand.romaji);
      distractors.push({ label: cand.romaji, isAns: false });
      if (distractors.length >= 3) break;
    }

    return {
      item,
      kind,
      options: shuffle([{ label: ansLabel, isAns: true }, ...distractors]),
    };
  }

  if (kind === 'pair') {
    const ansLabel = item.pair;
    const seen = new Set<string>([ansLabel]);
    const distractors: QuizOption[] = [];

    // 优先放入答案假名自身的形近双胞胎（比如问 し→シ，选项里塞 ツ/ソ/ン！）
    const pairTwins = shuffle(TWINS_MAP.get(item.pair) || [])
      .map((ch) => KANA_BY_CHAR.get(ch))
      .filter((x): x is KanaItem => Boolean(x));

    for (const cand of [...pairTwins.slice(0, 2), ...shuffle(pairScriptPool)]) {
      if (seen.has(cand.kana) || cand.romaji === item.romaji) continue;
      seen.add(cand.kana);
      distractors.push({ label: cand.kana, isAns: false });
      if (distractors.length >= 3) break;
    }

    return {
      item,
      kind,
      options: shuffle([{ label: ansLabel, isAns: true }, ...distractors]),
    };
  }

  // kind === 'listen'
  const ansLabel = item.kana;
  const seenKana = new Set<string>([ansLabel]);
  const seenSound = new Set<string>([item.soundKey]);
  const distractors: QuizOption[] = [];

  const twins = shuffle(TWINS_MAP.get(item.kana) || [])
    .map((ch) => KANA_BY_CHAR.get(ch))
    .filter((x): x is KanaItem => Boolean(x));

  for (const cand of [...twins.slice(0, 2), ...shuffle(sameScriptPool)]) {
    if (seenKana.has(cand.kana) || seenSound.has(cand.soundKey)) continue;
    seenKana.add(cand.kana);
    seenSound.add(cand.soundKey);
    distractors.push({ label: cand.kana, isAns: false });
    if (distractors.length >= 3) break;
  }

  return {
    item,
    kind,
    options: shuffle([{ label: ansLabel, isAns: true }, ...distractors]),
  };
}

export function KanaQuizPanel() {
  const [mode, setMode] = useState<QuizMode>('read');
  const [scriptFilter, setScriptFilter] = useState<ScriptFilter>('both');
  const [rangeFilter, setRangeFilter] = useState<RangeFilter>('all');
  const [roundSize, setRoundSize] = useState<10 | 20>(10);

  const [questions, setQuestions] = useState<KanaQuestion[]>([]);
  const [isRetryRound, setIsRetryRound] = useState(false);
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [maxStreak, setMaxStreak] = useState(0);
  const [wrongs, setWrongs] = useState<KanaItem[]>([]);
  const [finished, setFinished] = useState(false);
  const [starsEarned, setStarsEarned] = useState(0);

  const filteredPool = useMemo(() => {
    return ALL_KANA.filter((it) => {
      if (scriptFilter !== 'both' && it.script !== scriptFilter) return false;
      if (rangeFilter === 'first' && it.idx >= 25) return false;
      if (rangeFilter === 'second' && it.idx < 25) return false;
      if (rangeFilter === 'confusable' && !CONFUSABLE_SET.has(it.kana)) return false;
      return true;
    });
  }, [scriptFilter, rangeFilter]);

  const speakKana = useCallback((kana: string) => {
    speakRichJaParts([kana, kana], 0.8);
  }, []);

  const prefetchKana = useCallback((q: KanaQuestion | undefined) => {
    if (!q) return;
    const k = q.item.kana;
    prefetchAiAudio('ja', `${k}。 ${k}。`, 0.8);
  }, []);

  const speakWord = useCallback((word: string) => {
    speakRichJaParts([word], 0.82);
  }, []);

  const cur = questions[idx] || null;

  useEffect(() => {
    return () => stopAllSpeech();
  }, []);

  const startRound = (retryItems?: KanaItem[]) => {
    stopAllSpeech();
    const isRetry = Boolean(retryItems && retryItems.length > 0);
    const source = isRetry
      ? shuffle(retryItems!)
      : shuffle(filteredPool).slice(0, Math.min(roundSize, filteredPool.length));
    if (!source.length) return;

    const kinds: QuestionKind[] = ['read', 'listen', 'pair'];
    const qs = source.map((it, qi) => {
      const qKind: QuestionKind = mode === 'mix' ? kinds[qi % kinds.length] : mode;
      return buildKanaQuestion(it, qKind);
    });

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

    // 在点击「开始测试」的同步手势栈内立刻发音 + 预取下一题（彻底避免 iOS 自动播音拦截）
    if (qs[0] && (qs[0].kind === 'listen' || qs[0].kind === 'pair')) {
      speakKana(qs[0].item.kana);
    }
    prefetchKana(qs[1]);
  };

  const handleChoose = (optIdx: number) => {
    if (!cur || picked !== null) return;
    setPicked(optIdx);
    const chosen = cur.options[optIdx];
    const ok = Boolean(chosen?.isAns);
    beep(ok ? 'ok' : 'no');
    speakKana(cur.item.kana);

    if (ok) {
      setScore((s) => s + 1);
      setStreak((st) => {
        const nextSt = st + 1;
        setMaxStreak((m) => Math.max(m, nextSt));
        return nextSt;
      });
    } else {
      setStreak(0);
      setWrongs((prev) => (prev.some((w) => w.id === cur.item.id) ? prev : [...prev, cur.item]));
      const kindLabel =
        cur.kind === 'read' ? '看假名选读音' : cur.kind === 'pair' ? '平片假名互认' : '听音选假名';
      recordWrong({
        module: 'kata',
        category: `假名测试 · ${kindLabel}`,
        question:
          cur.kind === 'listen'
            ? `听音选假名（${cur.item.romaji}）`
            : `${cur.item.kana}（${cur.item.script === 'hira' ? '平假名' : '片假名'}）`,
        correctAnswer:
          cur.kind === 'read'
            ? `${cur.item.kana} → ${cur.item.romaji}`
            : cur.kind === 'pair'
              ? `${cur.item.kana} ↔ ${cur.item.pair}`
              : `${cur.item.kana}（${cur.item.romaji}）`,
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
      if (nextQ && (nextQ.kind === 'listen' || nextQ.kind === 'pair')) {
        speakKana(nextQ.item.kana);
      }
      prefetchKana(questions[nextIdx + 1]);
      return;
    }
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

    const modeName = MODE_META.find((m) => m.id === mode)?.label || '假名测试';
    const scriptName =
      scriptFilter === 'hira' ? '平假名' : scriptFilter === 'kata' ? '片假名' : '平片混合';
    recordEvent({
      module: 'kata',
      action: 'kana-quiz-finish',
      title: `假名测试 · ${modeName}（${isRetryRound ? '错假名重测' : scriptName}）`,
      score,
      total,
      stars: earned,
      detail: `正确率 ${pct}% · 最高连对 ${maxStreak} 题`,
    });
    setFinished(true);
  };

  /* ---------- 1. 测试设置大厅 ---------- */
  if (questions.length === 0) {
    const activeMode = MODE_META.find((m) => m.id === mode) || MODE_META[0];
    return (
      <div className="panel-card kq-wrap">
        <div className="mod-head">
          <h2>🎯 平假名 & 片假名专项测试</h2>
          <p>支持认读、听音、平片互认与形近易混专项（如 シ/ツ/ソ/ン、ぬ/め/ね/わ），错假名一键反复重测！</p>
        </div>

        <div className="kq-sec">
          <div className="kq-lab">1. 选择测试题型</div>
          <div className="kq-mode-grid">
            {MODE_META.map((m) => (
              <button
                key={m.id}
                type="button"
                className={`kq-mode-btn${mode === m.id ? ' on' : ''}`}
                onClick={() => setMode(m.id)}
              >
                <span className="kq-m-ico">{m.icon}</span>
                <span className="kq-m-name">{m.label}</span>
              </button>
            ))}
          </div>
          <div className="kq-mode-desc">💡 {activeMode.desc}</div>
        </div>

        <div className="kq-sec">
          <div className="kq-lab">2. 选择平假名 / 片假名</div>
          <div className="kq-chips">
            {SCRIPT_META.map((s) => (
              <button
                key={s.id}
                type="button"
                className={`kq-chip${scriptFilter === s.id ? ' on' : ''}`}
                onClick={() => setScriptFilter(s.id)}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

        <div className="kq-sec">
          <div className="kq-lab">3. 选择范围（当前题池 {filteredPool.length} 个假名）</div>
          <div className="kq-chips">
            {RANGE_META.map((r) => (
              <button
                key={r.id}
                type="button"
                className={`kq-chip${rangeFilter === r.id ? ' on' : ''}`}
                onClick={() => setRangeFilter(r.id)}
              >
                {r.label}
              </button>
            ))}
          </div>
        </div>

        <div className="kq-sec">
          <div className="kq-lab">4. 每轮题数</div>
          <div className="kq-chips">
            {([10, 20] as const).map((n) => (
              <button
                key={n}
                type="button"
                className={`kq-chip${roundSize === n ? ' on' : ''}`}
                onClick={() => setRoundSize(n)}
              >
                {n} 题闯关
              </button>
            ))}
          </div>
        </div>

        <div className="kq-start-row">
          <button
            type="button"
            className="btn primary dt-start-btn"
            disabled={filteredPool.length === 0}
            onClick={() => startRound()}
          >
            🚀 开始假名测试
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
      <div className="panel-card kq-wrap kq-done">
        <div className="result-emoji">{pct === 100 ? '🏆' : pct >= 80 ? '🌟' : '💪'}</div>
        <div className="result-title">
          {pct === 100
            ? '满分通关！五十音太稳啦！'
            : pct >= 80
              ? '真棒！这批假名已经很熟了！'
              : '练完一轮啦，把错假名再巩固一遍！'}
        </div>
        <div className="kq-done-stats">
          <span className="q-badge">
            答对 {score} / {total}（{pct}%）
          </span>
          <span className="q-score">🔥 最高连对 {maxStreak} 题</span>
          <span className="kq-star-pill">+{starsEarned} ⭐</span>
        </div>

        {wrongs.length > 0 && (
          <div className="kq-wrong-box">
            <div className="kq-wrong-head">📝 本轮易错假名（点喇叭听读音）</div>
            <div className="kq-wrong-list">
              {wrongs.map((w) => (
                <div key={w.id} className="kq-wrong-row">
                  <button
                    type="button"
                    className="kq-say-mini"
                    onClick={() => speakKana(w.kana)}
                    aria-label={`朗读 ${w.kana}`}
                  >
                    🔊
                  </button>
                  <div className="kq-wrong-kana">
                    <b>{w.kana}</b>
                    <span>↔ {w.pair}</span>
                    <em>{w.romaji}</em>
                  </div>
                  <div className="kq-wrong-ex">
                    {w.lesson.ex.e} {w.lesson.ex.w}（{w.lesson.ex.z}）
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="btn-row">
          {wrongs.length > 0 && (
            <button type="button" className="btn primary" onClick={() => startRound(wrongs)}>
              🔁 只重测这 {wrongs.length} 个错假名
            </button>
          )}
          <button type="button" className="btn mint" onClick={() => startRound()}>
            🚀 再测一轮新题
          </button>
          <button
            type="button"
            className="btn ghost"
            onClick={() => {
              stopAllSpeech();
              setQuestions([]);
            }}
          >
            切换题型 / 范围
          </button>
        </div>
      </div>
    );
  }

  /* ---------- 3. 做题中 ---------- */
  const pctBar = Math.round(((idx + (picked !== null ? 1 : 0)) / questions.length) * 100);
  const pickedOk = picked !== null && Boolean(cur?.options[picked]?.isAns);

  return (
    <div className="panel-card kq-wrap">
      <div className="dt-meta-bar">
        <span className="q-badge">
          {isRetryRound ? '🔁 错假名重测' : cur?.item.script === 'hira' ? 'あ 平假名' : 'ア 片假名'} · 第{' '}
          {idx + 1} / {questions.length} 题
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
          <div className="kq-stage">
            {cur.kind === 'read' && (
              <>
                <div className="kq-hint">
                  这个{cur.item.script === 'hira' ? '平假名' : '片假名'}怎么读？
                </div>
                <div className="kq-big-kana">{cur.item.kana}</div>
              </>
            )}

            {cur.kind === 'pair' && (
              <>
                <div className="kq-hint">
                  请找出这个{cur.item.script === 'hira' ? '平假名' : '片假名'}对应的
                  <b>{cur.item.script === 'hira' ? '片假名' : '平假名'}</b>
                </div>
                <button
                  type="button"
                  className="kq-big-kana kq-kana-btn"
                  aria-label={`朗读 ${cur.item.kana}`}
                  onClick={() => speakKana(cur.item.kana)}
                >
                  {cur.item.kana}
                </button>
                <button
                  type="button"
                  className="kq-listen-btn"
                  onClick={() => speakKana(cur.item.kana)}
                >
                  🔊 再听一遍读音
                </button>
              </>
            )}

            {cur.kind === 'listen' && (
              <>
                <div className="kq-hint">
                  听发音，选出正确的{cur.item.script === 'hira' ? '平假名' : '片假名'}
                </div>
                <button
                  type="button"
                  className="speaker quiz-speaker"
                  aria-label="播放假名读音"
                  onClick={() => speakKana(cur.item.kana)}
                >
                  🔊
                </button>
                <div className="kq-listen-tip">点喇叭可以反复听读音（会读两遍）</div>
              </>
            )}
          </div>

          <div className="kq-opts">
            {cur.options.map((opt, oi) => {
              let cls = `kq-opt${cur.kind === 'read' ? ' is-romaji' : ''}`;
              if (picked !== null) {
                if (opt.isAns) cls += ' right';
                else if (picked === oi) cls += ' wrong';
              }
              return (
                <button
                  key={`${cur.item.id}-${cur.kind}-${oi}`}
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
            <div className={`kq-fb ${pickedOk ? 'ok' : 'no'}`}>
              <div className="kq-fb-top">
                <b>
                  {pickedOk ? '✅ 答对啦！' : '💡 记一下：'}
                  {cur.item.kana} ↔ {cur.item.pair}（{cur.item.romaji}）
                </b>
                <div className="kq-fb-says">
                  <button
                    type="button"
                    className="kq-mini-btn"
                    onClick={() => speakKana(cur.item.kana)}
                  >
                    🔊 听假名
                  </button>
                  <button
                    type="button"
                    className="kq-mini-btn"
                    onClick={() => speakWord(cur.item.lesson.ex.w)}
                  >
                    🔊 {cur.item.lesson.ex.e} {cur.item.lesson.ex.w}
                  </button>
                </div>
              </div>
              <div className="kq-fb-tip">
                📝 记忆口诀：{cur.item.lesson.tip} · 例词：{cur.item.lesson.ex.w}（
                {cur.item.lesson.ex.z}）
              </div>
              <div className="kq-next-row">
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
