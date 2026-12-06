import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { shuffle } from '../../core/dom';
import { beep, confetti } from '../../core/sfx';
import { loadCourseJlptBank } from './jpCourseJlptBank';
import { GRAMMAR_POINTS, LISTEN_DRILLS } from './jpExamData';
import { stripRuby, type JpLevel } from './jpSrs';
import { buildVerbQuestion, JP_VERB_BANK, VERB_FORM_META, type VerbFormKey } from './JpVerbTrainer';
import { loadVocabTier, type JlptTier, type JpVocabEntry } from './jpVocabStore';

type MockSection = '文字词汇' | '动词变形' | '语法与排序' | '听力应答';
type MockDifficulty = 'bridge' | 'standard' | 'strict';

const DIFFICULTY_META: Record<
  MockDifficulty,
  { label: string; desc: string; durationSec: number }
> = {
  bridge: {
    label: '🌱 L1 过渡辅助',
    desc: '20 分钟宽松限时 · 显示考点提示 + 可听题干朗读（主线课衔接推荐）',
    durationSec: 20 * 60,
  },
  standard: {
    label: '🎯 L2 进阶实战',
    desc: '12 分钟标准限时 · 保留基本题干提示，模拟常规考级节奏',
    durationSec: 12 * 60,
  },
  strict: {
    label: '🔥 L3 考场原味',
    desc: '10 分钟紧迫限时 · 隐藏非听力题辅助提示，贴近真实 JLPT 考场',
    durationSec: 10 * 60,
  },
};

interface MockQuestion {
  id: string;
  section: MockSection;
  points: number;
  prompt: string;
  subPrompt?: string;
  audioText?: string;
  isListening?: boolean;
  options: string[];
  answer: string;
  explain: string;
  srsCard: {
    id: string;
    level: JpLevel;
    kind: 'kanji' | 'grammar' | 'sentence';
    jpRuby: string;
    zh: string;
    note: string;
  };
}

interface JpMiniMockProps {
  onSpeak: (text: string) => void;
  onStopSpeech: () => void;
  onAddSrsBatch: (
    items: Array<{
      id: string;
      level: JpLevel;
      kind: 'kanji' | 'grammar' | 'sentence';
      jpRuby: string;
      zh: string;
      note: string;
    }>,
  ) => void;
}

const TIERS: Array<{ tier: JlptTier; label: string; desc: string; level: JpLevel }> = [
  { tier: 'N5', label: 'JLPT N5', desc: '入门达标 · 基础词汇/基本变形/日常语法', level: 'L1' },
  { tier: 'N4', label: 'JLPT N4', desc: '进阶巩固 · 动词活用/可能被动/复合表达', level: 'L1' },
  { tier: 'N3', label: 'JLPT N3', desc: '日本生活职场 · 中级词汇/接续/语境辨析', level: 'L2' },
  { tier: 'N2', label: 'JLPT N2', desc: '考级冲刺 · 书面语法/高阶敬语/易混词义', level: 'L3' },
  { tier: 'N1', label: 'JLPT N1', desc: '巅峰精通 · 高阶书面/外交敬语/深度辨析', level: 'L3' },
];

const MOCK_DURATION_SEC = 12 * 60;

function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

function tierToLevel(tier: JlptTier): JpLevel {
  if (tier === 'N5' || tier === 'N4') return 'L1';
  if (tier === 'N3') return 'L2';
  return 'L3';
}

async function generateMockPaper(tier: JlptTier): Promise<MockQuestion[]> {
  const [vocabList, jlptBank] = await Promise.all([
    loadVocabTier(tier).catch(() => [] as JpVocabEntry[]),
    loadCourseJlptBank().catch(() => ({})),
  ]);
  const jpLevel = tierToLevel(tier);
  const questions: MockQuestion[] = [];

  // 1. 文字词汇：4 题 × 6 分 = 24 分（2 题汉字读音 + 2 题日译中）
  const readingCandidates = shuffle(
    vocabList.filter(
      (v) => v.word && v.reading && v.word !== v.reading && /[\u4e00-\u9faf]/.test(v.word),
    ),
  );
  const pickedRead = readingCandidates.slice(0, 2);
  const usedVocabIds = new Set(pickedRead.map((v) => v.id));

  for (const v of pickedRead) {
    const distractors = shuffle(
      vocabList.filter((x) => x.id !== v.id && x.reading && x.reading !== v.reading),
    )
      .map((x) => x.reading)
      .filter((r, i, arr) => arr.indexOf(r) === i)
      .slice(0, 3);
    if (distractors.length < 3) continue;
    questions.push({
      id: `mk-read-${v.id}`,
      section: '文字词汇',
      points: 6,
      prompt: `请选出「${v.word}」的正确读音`,
      subPrompt: `中文意思：${v.zh}（${tier} 词库）`,
      audioText: v.reading,
      options: shuffle([v.reading, ...distractors]),
      answer: v.reading,
      explain: `${v.word} 读作「${v.reading}」，意思是「${v.zh}」${v.tip ? `。${v.tip}` : '。'}`,
      srsCard: {
        id: `mock-v-${v.id}`,
        level: jpLevel,
        kind: 'kanji',
        jpRuby: `{${v.word}|${v.reading}}`,
        zh: `【${tier}词汇】${v.zh}`,
        note: v.tip || `${v.word}（${v.reading}）`,
      },
    });
  }

  const meaningPool = shuffle(
    vocabList.filter((v) => !usedVocabIds.has(v.id) && v.word && v.zh),
  );
  const needMeaning = 4 - questions.length;
  for (const v of meaningPool.slice(0, needMeaning)) {
    const distractors = shuffle(
      vocabList.filter((x) => x.id !== v.id && x.zh && x.zh !== v.zh),
    )
      .map((x) => x.zh)
      .filter((z, i, arr) => arr.indexOf(z) === i)
      .slice(0, 3);
    if (distractors.length < 3) continue;
    questions.push({
      id: `mk-mean-${v.id}`,
      section: '文字词汇',
      points: 6,
      prompt: `「${v.word}${v.reading && v.reading !== v.word ? `（${v.reading}）` : ''}」的中文意思是？`,
      subPrompt: v.exampleZh ? `例句提示：${v.exampleZh}` : `${tier} 核心词`,
      audioText: v.reading || v.word,
      options: shuffle([v.zh, ...distractors]),
      answer: v.zh,
      explain: `${v.word}（${v.reading || v.word}）= ${v.zh}${v.tip ? `。${v.tip}` : '。'}`,
      srsCard: {
        id: `mock-m-${v.id}`,
        level: jpLevel,
        kind: 'kanji',
        jpRuby: v.reading && v.reading !== v.word ? `{${v.word}|${v.reading}}` : v.word,
        zh: `【${tier}词义】${v.zh}`,
        note: v.tip || `${v.word} = ${v.zh}`,
      },
    });
  }

  // 2. 动词变形：3 题 × 6 分 = 18 分
  const verbPool =
    tier === 'N5'
      ? JP_VERB_BANK.filter((v) => v.jlpt === 'N5')
      : JP_VERB_BANK;
  const formPool: VerbFormKey[] =
    tier === 'N5'
      ? ['masu', 'te', 'nai', 'ta']
      : tier === 'N4'
        ? ['te', 'nai', 'ta', 'potential', 'passive']
        : ['te', 'nai', 'potential', 'passive'];
  const pickedVerbs = shuffle(verbPool).slice(0, 3);
  pickedVerbs.forEach((verb, vi) => {
    const form = formPool[vi % formPool.length];
    const vq = buildVerbQuestion(verb, form);
    const ansLabel = vq.options.find((o) => o.isAns)?.label || vq.answer.jp;
    questions.push({
      id: `mk-verb-${vq.key}`,
      section: '动词变形',
      points: 6,
      prompt: `请将「${verb.dict}（${verb.kana} · ${verb.zh}）」变为【${VERB_FORM_META[form].short}】`,
      subPrompt: VERB_FORM_META[form].usage,
      audioText: vq.answer.kana,
      options: vq.options.map((o) => o.label),
      answer: ansLabel,
      explain: vq.ruleExplain,
      srsCard: {
        id: `verb-${vq.key}`,
        level: jpLevel,
        kind: 'grammar',
        jpRuby: `${verb.dict} → ${vq.answer.jp}（${vq.answer.kana}）`,
        zh: `【动词${VERB_FORM_META[form].short}】${verb.zh}`,
        note: vq.ruleExplain,
      },
    });
  });

  // 3. 语法与排序：5 题 × 7 分 = 35 分（结合 36 课 JLPT 压轴题 + GRAMMAR_POINTS）
  const tagWanted = `JLPT ${tier}`;
  const bankPacks = Object.entries(jlptBank)
    .filter(([, pack]) => pack.jlptTag === tagWanted && pack.examCheck)
    .map(([lessonId, pack]) => ({ lessonId, check: pack.examCheck }));
  const pickedBank = shuffle(bankPacks).slice(0, 3);
  for (const item of pickedBank) {
    const c = item.check;
    questions.push({
      id: `mk-bank-${item.lessonId}`,
      section: '语法与排序',
      points: 7,
      prompt: c.prompt,
      subPrompt: `题型：${c.kind}（${tagWanted}）`,
      audioText: stripRuby(c.prompt),
      options: shuffle(c.options),
      answer: c.ans,
      explain: c.explain,
      srsCard: {
        id: `mock-g-${item.lessonId}`,
        level: jpLevel,
        kind: 'grammar',
        jpRuby: c.prompt,
        zh: `【${tagWanted} ${c.kind}】答案：${c.ans}`,
        note: c.explain,
      },
    });
  }

  const needGrammar = 5 - pickedBank.length;
  const exactTierGrammar = GRAMMAR_POINTS.filter((g) => g.jlpt === tier);
  const matchedGrammar =
    exactTierGrammar.length >= needGrammar
      ? exactTierGrammar
      : GRAMMAR_POINTS.filter((g) => g.level === jpLevel);
  const grammarPool = matchedGrammar.length >= needGrammar ? matchedGrammar : GRAMMAR_POINTS;
  for (const g of shuffle(grammarPool).slice(0, needGrammar)) {
    questions.push({
      id: `mk-gram-${g.id}`,
      section: '语法与排序',
      points: 7,
      prompt: stripRuby(g.quizSentenceRuby),
      subPrompt: `中文意思：${g.quizZh}`,
      audioText: stripRuby(g.exampleRuby),
      options: shuffle(g.options),
      answer: g.ans,
      explain: `【${g.title}】${g.explain}`,
      srsCard: {
        id: g.id,
        level: g.level,
        kind: 'grammar',
        jpRuby: g.exampleRuby,
        zh: `【${g.title}】${g.exampleZh}`,
        note: g.compareTip,
      },
    });
  }

  // 4. 听力即时应答：3 题（7 + 8 + 8 = 23 分，全卷合计 100 分）
  const exactTierListen =
    tier === 'N1'
      ? LISTEN_DRILLS.filter((l) => l.id.startsWith('ls-n1-'))
      : tier === 'N2'
        ? LISTEN_DRILLS.filter((l) => l.id.startsWith('ls-l3-'))
        : [];
  const matchedListen =
    exactTierListen.length >= 3
      ? exactTierListen
      : LISTEN_DRILLS.filter((l) => l.level === jpLevel);
  const listenPool = matchedListen.length >= 3 ? matchedListen : LISTEN_DRILLS;
  shuffle(listenPool)
    .slice(0, 3)
    .forEach((l, li) => {
      const correctOpt = l.options[l.ansIdx];
      questions.push({
        id: `mk-listen-${l.id}`,
        section: '听力应答',
        points: li === 0 ? 7 : 8,
        prompt: `🎧 听完对方的话，选出最自然的日语应答（场景：${l.tag}）`,
        subPrompt: `${stripRuby(l.promptRuby)}（${l.promptZh}）`,
        audioText: stripRuby(l.promptRuby),
        isListening: true,
        options: shuffle(l.options),
        answer: correctOpt,
        explain: `对方说：${stripRuby(l.promptRuby)}（${l.promptZh}）。${l.explain}`,
        srsCard: {
          id: l.id,
          level: l.level,
          kind: 'sentence',
          jpRuby: `${l.promptRuby} → ${correctOpt}`,
          zh: `${l.promptZh} → 应答：${correctOpt}`,
          note: l.explain,
        },
      });
    });

  return questions;
}

export function JpMiniMock({ onSpeak, onStopSpeech, onAddSrsBatch }: JpMiniMockProps) {
  const [tier, setTier] = useState<JlptTier>('N5');
  const [difficulty, setDifficulty] = useState<MockDifficulty>('bridge');
  const [phase, setPhase] = useState<'lobby' | 'taking' | 'result'>('lobby');
  const [loading, setLoading] = useState(false);

  const [questions, setQuestions] = useState<MockQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [curIdx, setCurIdx] = useState(0);
  const [remainSec, setRemainSec] = useState(MOCK_DURATION_SEC);
  const [autoSubmitted, setAutoSubmitted] = useState(false);
  const [reviewFilter, setReviewFilter] = useState<'wrong' | 'all'>('wrong');
  const [srsImported, setSrsImported] = useState(false);

  const submittedRef = useRef(false);

  const submitPaper = useCallback(
    (isAuto = false) => {
      if (submittedRef.current) return;
      submittedRef.current = true;
      onStopSpeech();
      setAutoSubmitted(isAuto);
      setPhase('result');
    },
    [onStopSpeech],
  );

  // 倒计时
  useEffect(() => {
    if (phase !== 'taking') return;
    const iv = window.setInterval(() => {
      setRemainSec((prev) => {
        if (prev <= 1) {
          window.clearInterval(iv);
          submitPaper(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(iv);
  }, [phase, submitPaper]);

  const startMock = async (targetTier = tier) => {
    setLoading(true);
    onStopSpeech();
    try {
      const paper = await generateMockPaper(targetTier);
      if (!paper.length) return;
      submittedRef.current = false;
      setQuestions(paper);
      setAnswers({});
      setCurIdx(0);
      setRemainSec(DIFFICULTY_META[difficulty].durationSec);
      setAutoSubmitted(false);
      setSrsImported(false);
      setPhase('taking');
    } finally {
      setLoading(false);
    }
  };

  const resultSummary = useMemo(() => {
    if (phase !== 'result' || !questions.length) return null;
    let score = 0;
    let totalPoints = 0;
    let correctCount = 0;
    const wrongList: MockQuestion[] = [];
    const secMap = new Map<MockSection, { ok: number; total: number }>();

    for (const q of questions) {
      totalPoints += q.points;
      const sec = secMap.get(q.section) || { ok: 0, total: 0 };
      sec.total += 1;
      if (answers[q.id] === q.answer) {
        score += q.points;
        correctCount += 1;
        sec.ok += 1;
      } else {
        wrongList.push(q);
      }
      secMap.set(q.section, sec);
    }
    const pct = totalPoints > 0 ? Math.round((score / totalPoints) * 100) : 0;
    return {
      score,
      totalPoints,
      pct,
      correctCount,
      wrongList,
      sections: Array.from(secMap.entries()),
    };
  }, [phase, questions, answers]);

  // 交卷音效 & 礼花
  useEffect(() => {
    if (phase !== 'result' || !resultSummary) return;
    beep(resultSummary.pct >= 60 ? 'ok' : 'no');
    if (resultSummary.pct >= 80) confetti(36);
  }, [phase, resultSummary]);

  const handleImportWrongs = () => {
    if (!resultSummary || !resultSummary.wrongList.length || srsImported) return;
    onAddSrsBatch(resultSummary.wrongList.map((w) => w.srsCard));
    setSrsImported(true);
    beep('ok');
  };

  // 1. 模考大厅
  if (phase === 'lobby') {
    return (
      <div className="jp-mk-box">
        <div className="jp-vt-intro">
          <div className="jp-vt-title">📝 JLPT 12 分钟迷你模考（15 题 · 100 分制）</div>
          <div className="jp-vt-sub">
            一站式检验你的真实考级水平：文字词汇（4 题）+ 动词变形（3 题）+ 语法排序（5 题）+ 听力即时应答（3 题）。交卷即出合格判定，错题一键同步云端复习本！
          </div>
        </div>

        <div className="jp-mk-tiers">
          {TIERS.map((t) => (
            <button
              key={t.tier}
              type="button"
              className={`jp-mk-tier-card${tier === t.tier ? ' on' : ''}`}
              onClick={() => setTier(t.tier)}
            >
              <div className="jp-mk-tier-name">{t.label}</div>
              <div className="jp-mk-tier-desc">{t.desc}</div>
            </button>
          ))}
        </div>

        <div className="jp-mk-diff-box">
          <div className="jp-mk-diff-title">📶 选择难度阶梯（平滑过渡 JLPT）：</div>
          <div className="jp-mk-diff-grid">
            {(Object.keys(DIFFICULTY_META) as MockDifficulty[]).map((dk) => (
              <button
                key={dk}
                type="button"
                className={`jp-mk-diff-card${difficulty === dk ? ' on' : ''}`}
                onClick={() => setDifficulty(dk)}
              >
                <div className="jp-mk-diff-name">{DIFFICULTY_META[dk].label}</div>
                <div className="jp-mk-diff-desc">{DIFFICULTY_META[dk].desc}</div>
              </button>
            ))}
          </div>
        </div>

        <div className="jp-mk-spec">
          <span>📋 共 15 题（100 分）</span>
          <span>⏱ 限时 {Math.round(DIFFICULTY_META[difficulty].durationSec / 60)} 分钟</span>
          <span>✅ ≥60 分合格 · ≥85 分稳过</span>
        </div>

        <div className="jp-vt-start-row">
          <button
            type="button"
            className="btn primary"
            disabled={loading}
            onClick={() => void startMock(tier)}
          >
            {loading ? '正在组卷...' : `🚀 开始 ${tier} 迷你模考`}
          </button>
        </div>
      </div>
    );
  }

  // 2. 考试中
  if (phase === 'taking') {
    const cur = questions[curIdx];
    const answeredCount = questions.filter((q) => Boolean(answers[q.id])).length;
    if (!cur) return null;

    return (
      <div className="jp-quiz-box">
        <div className="dt-meta-bar">
          <span className="q-badge">
            📝 {tier} 模考 · {cur.section}（{cur.points}分）
          </span>
          <span className={`jp-mk-timer${remainSec <= 120 ? ' urgent' : ''}`}>
            ⏱ {formatClock(remainSec)}
          </span>
          <span className="q-score">
            已答 {answeredCount}/{questions.length}
          </span>
        </div>

        <div className="jp-mk-sheet" role="navigation" aria-label="答题卡">
          {questions.map((q, i) => {
            const done = Boolean(answers[q.id]);
            return (
              <button
                key={q.id}
                type="button"
                className={`jp-mk-dot${i === curIdx ? ' cur' : ''}${done ? ' done' : ''}`}
                onClick={() => {
                  onStopSpeech();
                  setCurIdx(i);
                }}
              >
                {i + 1}
              </button>
            );
          })}
        </div>

        <div className="jp-mk-qcard">
          <div className="jp-mk-qnum">
            第 {curIdx + 1} / {questions.length} 题 · {cur.section}
          </div>
          <div className="jp-mk-qprompt">{cur.prompt}</div>

          {cur.isListening ? (
            <div className="jp-mk-listen-row">
              <button
                type="button"
                className="btn primary"
                onClick={() => cur.audioText && onSpeak(cur.audioText)}
              >
                🔊 播放听力原音
              </button>
              <span className="jp-mk-listen-tip">可重复点击听清语气，交卷后可查看听力原文与解析</span>
            </div>
          ) : (
            <>
              {difficulty !== 'strict' && cur.subPrompt && (
                <div className="jp-mk-qsub">{cur.subPrompt}</div>
              )}
              {difficulty === 'bridge' && cur.audioText && (
                <div className="jp-mk-bridge-tools">
                  <button
                    type="button"
                    className="jp-scaf-btn"
                    onClick={() => onSpeak(cur.audioText!)}
                  >
                    🔊 听题干/词条读音（L1 过渡辅助）
                  </button>
                </div>
              )}
            </>
          )}
        </div>

        <div className="jp-quiz-opts">
          {cur.options.map((opt, oi) => {
            const selected = answers[cur.id] === opt;
            return (
              <button
                key={`${cur.id}-${oi}`}
                type="button"
                className={`jp-quiz-opt${selected ? ' selected' : ''}`}
                onClick={() => {
                  setAnswers((prev) => ({ ...prev, [cur.id]: opt }));
                }}
              >
                {String.fromCharCode(65 + oi)}. {opt}
              </button>
            );
          })}
        </div>

        <div className="jp-mk-nav">
          <button
            type="button"
            className="btn ghost"
            disabled={curIdx === 0}
            onClick={() => {
              onStopSpeech();
              setCurIdx((i) => Math.max(0, i - 1));
            }}
          >
            ← 上一题
          </button>
          {curIdx + 1 < questions.length ? (
            <button
              type="button"
              className="btn mint"
              onClick={() => {
                onStopSpeech();
                setCurIdx((i) => Math.min(questions.length - 1, i + 1));
              }}
            >
              下一题 →
            </button>
          ) : (
            <button
              type="button"
              className="btn primary"
              onClick={() => submitPaper(false)}
            >
              ✅ 交卷评分
            </button>
          )}
        </div>

        <div className="jp-mk-foot-tools">
          <button type="button" className="jp-tool-btn" onClick={() => submitPaper(false)}>
            提前交卷（已答 {answeredCount}/{questions.length}）
          </button>
          <button
            type="button"
            className="jp-tool-btn"
            onClick={() => {
              onStopSpeech();
              setPhase('lobby');
            }}
          >
            退出模考
          </button>
        </div>
      </div>
    );
  }

  // 3. 成绩报告 + 逐题解析
  if (!resultSummary) return null;
  const stamp =
    resultSummary.pct >= 85
      ? { text: '🏆 高分稳过', cls: 'hi' }
      : resultSummary.pct >= 60
        ? { text: '✅ 合格达标', cls: 'ok' }
        : { text: '💪 继续巩固', cls: 'low' };

  const reviewList =
    reviewFilter === 'wrong' ? resultSummary.wrongList : questions;

  return (
    <div className="jp-mk-box">
      <div className="jp-mk-report">
        <div className="jp-mk-score-ring">
          <b>{resultSummary.score}</b>
          <span>/ {resultSummary.totalPoints} 分</span>
        </div>
        <div className="jp-mk-report-info">
          <div className="jp-mk-stamp-row">
            <span className={`jp-mk-stamp ${stamp.cls}`}>{stamp.text}</span>
            <span className="jp-mk-meta-tag">
              JLPT {tier} · 答对 {resultSummary.correctCount}/{questions.length} 题
              {autoSubmitted ? ' · 时间到自动交卷' : ''}
            </span>
          </div>
          <div className="jp-mk-secs">
            {resultSummary.sections.map(([secName, stat]) => (
              <div key={secName} className="jp-mk-sec-pill">
                <span>{secName}</span>
                <b>
                  {stat.ok}/{stat.total}
                </b>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="jp-mk-report-actions">
        {resultSummary.wrongList.length > 0 && (
          <button
            type="button"
            className={`btn ${srsImported ? 'ghost' : 'primary'}`}
            disabled={srsImported}
            onClick={handleImportWrongs}
          >
            {srsImported
              ? `✅ 已将 ${resultSummary.wrongList.length} 道错题收入云端复习本`
              : `⭐ ${resultSummary.wrongList.length} 道错题一键入云端复习本`}
          </button>
        )}
        <button type="button" className="btn mint" onClick={() => void startMock(tier)}>
          🔄 再考一套 {tier} 新卷
        </button>
        <button type="button" className="btn ghost" onClick={() => setPhase('lobby')}>
          切换级别
        </button>
      </div>

      <div className="jp-mk-rev-bar">
        <button
          type="button"
          className={`jp-scaf-btn${reviewFilter === 'wrong' ? ' on' : ''}`}
          onClick={() => setReviewFilter('wrong')}
        >
          只看错题（{resultSummary.wrongList.length}）
        </button>
        <button
          type="button"
          className={`jp-scaf-btn${reviewFilter === 'all' ? ' on' : ''}`}
          onClick={() => setReviewFilter('all')}
        >
          全部 15 题解析
        </button>
      </div>

      {reviewList.length === 0 ? (
        <div className="jp-mk-perfect">🎉 满分通关！这套 {tier} 迷你模考一道都没错！</div>
      ) : (
        <div className="jp-mk-rev-list">
          {reviewList.map((q) => {
            const picked = answers[q.id];
            const ok = picked === q.answer;
            return (
              <div key={q.id} className={`jp-mk-rev-card ${ok ? 'ok' : 'no'}`}>
                <div className="jp-mk-rev-top">
                  <span>
                    {ok ? '✅' : '❌'} {q.section}（{q.points}分）
                  </span>
                  {q.audioText && (
                    <button
                      type="button"
                      className="jp-mini-say"
                      onClick={() => onSpeak(q.audioText!)}
                    >
                      🔊 听原音
                    </button>
                  )}
                </div>
                <div className="jp-mk-rev-q">{q.prompt}</div>
                {q.isListening && q.subPrompt && (
                  <div className="jp-mk-rev-orig">听力原文：{q.subPrompt}</div>
                )}
                <div className="jp-mk-rev-ans">
                  <span>
                    你的选择：<b className={ok ? 'c-ok' : 'c-no'}>{picked || '未作答'}</b>
                  </span>
                  <span>
                    正确答案：<b className="c-ok">{q.answer}</b>
                  </span>
                </div>
                <div className="jp-mk-rev-exp">💡 {q.explain}</div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
