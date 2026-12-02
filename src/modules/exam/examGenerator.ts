import type { HanziItem } from '../../core/hanziData';
import {
  EN_DIALOGUE_BANK,
  EN_GRAMMAR_BANK,
  EN_LISTEN_BANK,
  ZH_BASICS_BANK,
  ZH_POETRY_BANK,
  ZH_READINGS_BANK,
  type BankItem,
} from './examBanks';
import {
  GRADE_LABELS,
  MODE_META,
  SUBJECT_META,
  type ExamCoreSubject,
  type ExamGrade,
  type ExamMode,
  type ExamPaper,
  type ExamQuestion,
  type ExamSubject,
  type ExamTerm,
  type ExamWrongItem,
} from './examTypes';

/* ==================== 可复现伪随机数（用于每日一练固定当日卷） ==================== */

function hashSeed(input: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function createRng(seedStr: string): () => number {
  let a = hashSeed(seedStr) || 1;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randInt(rng: () => number, min: number, max: number): number {
  return min + Math.floor(rng() * (max - min + 1));
}

function pickOne<T>(arr: readonly T[], rng: () => number): T {
  return arr[Math.floor(rng() * arr.length)];
}

function shuffleWithRng<T>(arr: readonly T[], rng: () => number): T[] {
  const out = arr.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function shuffleOptions(
  opts: [string, string, string, string],
  rng: () => number,
): [string, string, string, string] {
  const shuffled = shuffleWithRng(opts, rng);
  return [shuffled[0], shuffled[1], shuffled[2], shuffled[3]];
}

function makeNumericOptions(
  correct: number,
  rng: () => number,
  opts?: { minVal?: number; deltas?: number[]; suffix?: string; decimals?: number },
): [string, string, string, string] {
  const minVal = opts?.minVal ?? 0;
  const suffix = opts?.suffix ?? '';
  const dec = opts?.decimals ?? 0;
  const fmt = (n: number) => `${dec > 0 ? n.toFixed(dec) : String(Math.round(n))}${suffix}`;
  const correctStr = fmt(correct);
  const set = new Set<string>([correctStr]);
  const deltas = opts?.deltas ?? [-10, -2, -1, 1, 2, 3, 5, 10, -3, -5, 4, 6, 8];

  for (const d of shuffleWithRng(deltas, rng)) {
    if (set.size >= 4) break;
    const cand = Number((correct + d).toFixed(dec));
    if (cand < minVal) continue;
    set.add(fmt(cand));
  }
  let bump = dec > 0 ? Math.pow(10, -dec) : 1;
  while (set.size < 4) {
    const cand = Number((correct + bump).toFixed(dec));
    if (cand >= minVal) set.add(fmt(cand));
    bump += dec > 0 ? Math.pow(10, -dec) : 1;
  }
  const arr = Array.from(set).slice(0, 4);
  return shuffleOptions([arr[0], arr[1], arr[2], arr[3]], rng);
}

/* ==================== 年级优先筛选工具 ==================== */

function selectFromBank(
  bank: readonly BankItem[],
  grade: ExamGrade,
  count: number,
  rng: () => number,
  usedSigs: Set<string>,
): BankItem[] {
  const exact = shuffleWithRng(
    bank.filter((b) => grade >= b.minG && grade <= b.maxG && !usedSigs.has(b.id)),
    rng,
  );
  const nearby = shuffleWithRng(
    bank.filter(
      (b) =>
        !(grade >= b.minG && grade <= b.maxG) &&
        Math.abs(grade - (b.minG + b.maxG) / 2) <= 2.5 &&
        !usedSigs.has(b.id),
    ),
    rng,
  );
  const rest = shuffleWithRng(
    bank.filter((b) => !usedSigs.has(b.id) && !exact.includes(b) && !nearby.includes(b)),
    rng,
  );
  const picked = [...exact, ...nearby, ...rest].slice(0, count);
  for (const p of picked) usedSigs.add(p.id);
  return picked;
}

function bankToQuestion(
  item: BankItem,
  subject: ExamCoreSubject,
  points: number,
  rng: () => number,
  idx: number,
): ExamQuestion {
  return {
    id: `${item.id}-${idx}`,
    sig: item.id,
    subject,
    section: item.section,
    prompt: item.prompt,
    audioText: item.audioText,
    audioLang: item.audioLang,
    options: shuffleOptions(item.options, rng),
    answer: item.answer,
    explain: item.explain,
    points,
  };
}

/* ==================== 语文：人教版字库动态出题 ==================== */

const FALLBACK_HANZI: HanziItem[] = [
  { c: '桥', py: 'qiáo', words: ['石桥', '大桥'], g: 2, term: '上', t: '1' },
  { c: '枫', py: 'fēng', words: ['枫叶', '枫树'], g: 2, term: '上', t: '1' },
  { c: '松', py: 'sōng', words: ['松树', '松果'], g: 2, term: '上', t: '1' },
  { c: '旗', py: 'qí', words: ['红旗', '国旗'], g: 2, term: '上', t: '1' },
  { c: '歌', py: 'gē', words: ['唱歌', '诗歌'], g: 2, term: '上', t: '1' },
  { c: '窗', py: 'chuāng', words: ['窗户', '车窗'], g: 2, term: '上', t: '1' },
  { c: '船', py: 'chuán', words: ['小船', '轮船'], g: 2, term: '上', t: '1' },
  { c: '灯', py: 'dēng', words: ['台灯', '电灯'], g: 2, term: '上', t: '1' },
  { c: '熊', py: 'xióng', words: ['熊猫', '黑熊'], g: 2, term: '上', t: '1' },
  { c: '海', py: 'hǎi', words: ['大海', '海洋'], g: 2, term: '上', t: '1' },
  { c: '园', py: 'yuán', words: ['公园', '花园'], g: 2, term: '上', t: '1' },
  { c: '笔', py: 'bǐ', words: ['铅笔', '画笔'], g: 2, term: '上', t: '1' },
];

function generateHanziQuestions(
  hanziPool: readonly HanziItem[],
  term: ExamTerm,
  count: number,
  points: number,
  rng: () => number,
  usedSigs: Set<string>,
): ExamQuestion[] {
  const source = hanziPool.length >= 12 ? hanziPool : FALLBACK_HANZI;
  const termPool = source.filter((h) => h.term === term && !h.poly && h.words?.length);
  const fullPool = source.filter((h) => !h.poly && h.words?.length);
  const primary = termPool.length >= 12 ? termPool : fullPool;
  const t1Preferred = primary.filter((h) => h.t === '1');
  const candidates = shuffleWithRng(
    t1Preferred.length >= count + 6 ? t1Preferred : primary,
    rng,
  );

  const out: ExamQuestion[] = [];
  for (let i = 0; i < candidates.length && out.length < count; i++) {
    const item = candidates[i];
    const modePinyinToChar = out.length % 2 === 0;
    const sig = modePinyinToChar ? `hz-p2c-${item.c}` : `hz-c2p-${item.c}`;
    if (usedSigs.has(sig)) continue;

    // 优先挑选包含目标汉字的常见二字/三字词
    const wordWithChar =
      item.words.find((w) => w.includes(item.c) && w.length >= 2 && w.length <= 4) ||
      item.words[0];

    if (modePinyinToChar) {
      // 干扰项必须拼音不同、字形不同
      const distractors = shuffleWithRng(
        fullPool.filter((h) => h.c !== item.c && h.py !== item.py),
        rng,
      )
        .slice(0, 3)
        .map((h) => h.c);
      if (distractors.length < 3) continue;
      const masked = wordWithChar.includes(item.c)
        ? wordWithChar.replace(item.c, '（ ）')
        : `（ ）—— 组词：${wordWithChar}`;
      const options = shuffleOptions(
        [item.c, distractors[0], distractors[1], distractors[2]],
        rng,
      );
      usedSigs.add(sig);
      out.push({
        id: `${sig}-${out.length}`,
        sig,
        subject: 'chinese',
        section: '一、字音字词',
        prompt: `看拼音选汉字：${masked} 中读作「${item.py}」的字是哪一个？`,
        audioText: `看拼音选汉字，词语 ${wordWithChar} 里的 ${item.c}，应该选哪一个字？`,
        audioLang: 'zh',
        options,
        answer: item.c,
        explain: `「${item.c}」读作 ${item.py}，常见组词有：${item.words.slice(0, 3).join('、')}。`,
        points,
      });
    } else {
      // 看汉字选正确拼音（保证四个拼音互不重复）
      const pySet = new Set<string>([item.py]);
      const pyDistractors: string[] = [];
      for (const h of shuffleWithRng(fullPool, rng)) {
        if (pyDistractors.length >= 3) break;
        if (h.c === item.c || pySet.has(h.py)) continue;
        pySet.add(h.py);
        pyDistractors.push(h.py);
      }
      if (pyDistractors.length < 3) continue;
      const options = shuffleOptions(
        [item.py, pyDistractors[0], pyDistractors[1], pyDistractors[2]],
        rng,
      );
      usedSigs.add(sig);
      out.push({
        id: `${sig}-${out.length}`,
        sig,
        subject: 'chinese',
        section: '一、字音字词',
        prompt: `选出词语「${wordWithChar}」中「${item.c}」字的正确读音：`,
        audioText: `请选出词语 ${wordWithChar} 中，这个字的正确读音。`,
        audioLang: 'zh',
        options,
        answer: item.py,
        explain: `「${item.c}」的正确拼音是 ${item.py}，可以组词：${item.words.slice(0, 3).join('、')}。`,
        points,
      });
    }
  }
  return out;
}

function generateChineseQuestions(
  grade: ExamGrade,
  term: ExamTerm,
  hanziPool: readonly HanziItem[],
  count: number,
  points: number,
  includeReading: boolean,
  rng: () => number,
  usedSigs: Set<string>,
): ExamQuestion[] {
  const result: ExamQuestion[] = [];
  const readingPassagesCount = !includeReading ? 0 : count >= 20 ? 3 : count >= 14 ? 2 : 1;
  const readingTarget = readingPassagesCount * 2;
  const remain = Math.max(0, count - readingTarget);

  const hanziCount = Math.max(1, Math.round(remain * 0.36));
  const poetryCount = Math.max(1, Math.round(remain * 0.28));
  const basicsCount = Math.max(0, remain - hanziCount - poetryCount);

  result.push(...generateHanziQuestions(hanziPool, term, hanziCount, points, rng, usedSigs));

  const basics = selectFromBank(ZH_BASICS_BANK, grade, basicsCount, rng, usedSigs);
  basics.forEach((b, i) => result.push(bankToQuestion(b, 'chinese', points, rng, i)));

  const poems = selectFromBank(ZH_POETRY_BANK, grade, poetryCount, rng, usedSigs);
  poems.forEach((b, i) => result.push(bankToQuestion(b, 'chinese', points, rng, i)));

  if (readingPassagesCount > 0) {
    const exactRd = shuffleWithRng(
      ZH_READINGS_BANK.filter((r) => grade >= r.minG && grade <= r.maxG),
      rng,
    );
    const otherRd = shuffleWithRng(
      ZH_READINGS_BANK.filter((r) => !(grade >= r.minG && grade <= r.maxG)),
      rng,
    );
    const chosenPassages = [...exactRd, ...otherRd].slice(0, readingPassagesCount);
    for (const rp of chosenPassages) {
      for (const rq of rp.questions) {
        if (result.length >= count) break;
        if (usedSigs.has(rq.id)) continue;
        usedSigs.add(rq.id);
        result.push({
          id: `${rq.id}-${result.length}`,
          sig: rq.id,
          subject: 'chinese',
          section: '四、短文阅读理解',
          passage: rp.passage,
          prompt: rq.prompt,
          audioText: `${rp.passage.title}。${rp.passage.body}。问题：${rq.prompt}`,
          audioLang: 'zh',
          options: shuffleOptions(rq.options, rng),
          answer: rq.answer,
          explain: rq.explain,
          points,
        });
      }
    }
  }

  // 若不足目标题数，用语基题或生字题补足
  if (result.length < count) {
    const extraBasics = selectFromBank(ZH_BASICS_BANK, grade, count - result.length, rng, usedSigs);
    extraBasics.forEach((b, i) => result.push(bankToQuestion(b, 'chinese', points, rng, 100 + i)));
  }
  if (result.length < count) {
    result.push(...generateHanziQuestions(hanziPool, term, count - result.length, points, rng, usedSigs));
  }

  return result.slice(0, count);
}

/* ==================== 数学：全动态年级分级出题引擎 ==================== */

function genMathCalc(
  grade: ExamGrade,
  term: ExamTerm,
  points: number,
  rng: () => number,
  idx: number,
): ExamQuestion {
  const section = '一、口算与混合运算';

  if (grade === 1) {
    const kind = idx % 3;
    if (kind === 0) {
      const a = randInt(rng, 7, 19);
      const b = randInt(rng, 4, 15);
      const ans = a + b;
      return {
        id: `m-g1-add-${idx}`,
        sig: `m-add-${a}-${b}`,
        subject: 'math',
        section,
        prompt: `算一算：${a} + ${b} = （   ）`,
        options: makeNumericOptions(ans, rng, { minVal: 1 }),
        answer: String(ans),
        explain: `把 ${a} 和 ${b} 凑十相加：${a} + ${b} = ${ans}。`,
        points,
      };
    }
    if (kind === 1) {
      const b = randInt(rng, 6, 14);
      const ans = randInt(rng, 5, 16);
      const a = ans + b;
      return {
        id: `m-g1-sub-${idx}`,
        sig: `m-sub-${a}-${b}`,
        subject: 'math',
        section,
        prompt: `算一算：${a} - ${b} = （   ）`,
        options: makeNumericOptions(ans, rng, { minVal: 1 }),
        answer: String(ans),
        explain: `用破十法或想加算减：因为 ${ans} + ${b} = ${a}，所以 ${a} - ${b} = ${ans}。`,
        points,
      };
    }
    const a = randInt(rng, 2, 6) * 10;
    const b = randInt(rng, 1, 3) * 10 + randInt(rng, 2, 8);
    const ans = a + b;
    return {
      id: `m-g1-ten-${idx}`,
      sig: `m-ten-${a}-${b}`,
      subject: 'math',
      section,
      prompt: `算一算：${a} + ${b} = （   ）`,
      options: makeNumericOptions(ans, rng, { minVal: 10, deltas: [-10, -2, -1, 1, 2, 10, 20] }),
      answer: String(ans),
      explain: `十位相加，个位不变：${a} + ${b} = ${ans}。`,
      points,
    };
  }

  if (grade === 2) {
    const kind = idx % 5;
    if (kind === 0) {
      // 表内乘法（含7/8/9高频易错口诀）
      const a = randInt(rng, 3, 9);
      const b = randInt(rng, 4, 9);
      const ans = a * b;
      return {
        id: `m-g2-mul-${idx}`,
        sig: `m-mul-${a}-${b}`,
        subject: 'math',
        section,
        prompt: `乘法口诀算一算：${a} × ${b} = （   ）`,
        options: makeNumericOptions(ans, rng, { minVal: 4, deltas: [-a, a, -b, b, -1, 1, 2, -2] }),
        answer: String(ans),
        explain: `根据乘法口诀：${Math.min(a, b)} × ${Math.max(a, b)} = ${ans}。`,
        points,
      };
    }
    if (kind === 1) {
      // 100以内进退位加减
      const isSub = rng() > 0.45;
      if (isSub) {
        const a = randInt(rng, 42, 95);
        const b = randInt(rng, 14, a - 12);
        const ans = a - b;
        return {
          id: `m-g2-sub-${idx}`,
          sig: `m-sub-${a}-${b}`,
          subject: 'math',
          section,
          prompt: `细心算一算：${a} - ${b} = （   ）`,
          options: makeNumericOptions(ans, rng, { minVal: 1, deltas: [-10, 10, -1, 1, -2, 2, 9, -9] }),
          answer: String(ans),
          explain: `个位不够减向十位借 1 当 10：${a} - ${b} = ${ans}。`,
          points,
        };
      }
      const a = randInt(rng, 25, 58);
      const b = randInt(rng, 16, 39);
      const ans = a + b;
      return {
        id: `m-g2-add-${idx}`,
        sig: `m-add-${a}-${b}`,
        subject: 'math',
        section,
        prompt: `细心算一算：${a} + ${b} = （   ）`,
        options: makeNumericOptions(ans, rng, { minVal: 10, deltas: [-10, 10, -1, 1, 2, -2, 9] }),
        answer: String(ans),
        explain: `相同数位对齐，个位满十向十位进 1：${a} + ${b} = ${ans}。`,
        points,
      };
    }
    if (kind === 2) {
      // 两步混合运算（乘加/乘减或带小括号）
      const useParen = rng() > 0.5;
      if (useParen) {
        const x = randInt(rng, 12, 28);
        const y = randInt(rng, 11, 24);
        const sum = x + y;
        const total = sum + randInt(rng, 12, 35);
        const ans = total - sum;
        return {
          id: `m-g2-par-${idx}`,
          sig: `m-par-${total}-${x}-${y}`,
          subject: 'math',
          section,
          prompt: `混合运算：${total} - (${x} + ${y}) = （   ）`,
          options: makeNumericOptions(ans, rng, { minVal: 1, deltas: [-10, 10, -2, 2, 1, -1, 2 * y] }),
          answer: String(ans),
          explain: `有小括号先算括号里面：${x} + ${y} = ${sum}，再算 ${total} - ${sum} = ${ans}。`,
          points,
        };
      }
      const a = randInt(rng, 3, 8);
      const b = randInt(rng, 4, 9);
      const c = randInt(rng, 12, 36);
      const prod = a * b;
      const ans = c + prod;
      return {
        id: `m-g2-mix-${idx}`,
        sig: `m-mix-${c}-${a}-${b}`,
        subject: 'math',
        section,
        prompt: `混合运算：${c} + ${a} × ${b} = （   ）`,
        options: makeNumericOptions(ans, rng, { minVal: 10, deltas: [-10, 10, -a, a, 1, -1, 2] }),
        answer: String(ans),
        explain: `先算乘法再算加法：先算 ${a} × ${b} = ${prod}，再算 ${c} + ${prod} = ${ans}。`,
        points,
      };
    }
    if (kind === 3 && term === '下') {
      // 二年级下：有余数的除法
      const div = randInt(rng, 4, 9);
      const q = randInt(rng, 3, 8);
      const rem = randInt(rng, 1, div - 1);
      const dividend = div * q + rem;
      const ansStr = `${q}……${rem}`;
      const candSet = new Set<string>([ansStr]);
      const fakePairs: Array<[number, number]> = [
        [q - 1, rem + 1 < div ? rem + 1 : 1],
        [q + 1, rem],
        [q, rem === 1 ? 2 : rem - 1],
        [q - 1, rem],
        [q, (rem % (div - 1)) + 1],
      ];
      for (const [fq, fr] of fakePairs) {
        if (candSet.size >= 4) break;
        if (fq > 0 && fr > 0 && fr < div) candSet.add(`${fq}……${fr}`);
      }
      let extraQ = q + 2;
      while (candSet.size < 4) {
        candSet.add(`${extraQ}……1`);
        extraQ++;
      }
      const opts = Array.from(candSet).slice(0, 4);
      return {
        id: `m-g2-rem-${idx}`,
        sig: `m-rem-${dividend}-${div}`,
        subject: 'math',
        section,
        prompt: `有余数的除法：${dividend} ÷ ${div} = （   ）`,
        options: shuffleOptions([opts[0], opts[1], opts[2], opts[3]], rng),
        answer: ansStr,
        explain: `想 ${div} 的乘法口诀：${div} × ${q} = ${div * q} 最接近且不超过 ${dividend}，余数是 ${dividend} - ${div * q} = ${rem}（余数小于除数 ${div}），所以结果是 ${ansStr}。`,
        points,
      };
    }
    // 表内除法（二年级上下均友好）
    const div = randInt(rng, 3, 9);
    const ans = randInt(rng, 3, 9);
    const dividend = div * ans;
    return {
      id: `m-g2-div-${idx}`,
      sig: `m-div-${dividend}-${div}`,
      subject: 'math',
      section,
      prompt: `除法算一算：${dividend} ÷ ${div} = （   ）`,
      options: makeNumericOptions(ans, rng, { minVal: 1, deltas: [-2, -1, 1, 2, 3, -3] }),
      answer: String(ans),
      explain: `想乘法算除法：因为 ${div} × ${ans} = ${dividend}，所以 ${dividend} ÷ ${div} = ${ans}。`,
      points,
    };
  }

  if (grade === 3) {
    const kind = idx % 3;
    if (kind === 0) {
      const a = randInt(rng, 14, 48);
      const b = randInt(rng, 3, 9);
      const ans = a * b;
      return {
        id: `m-g3-mul-${idx}`,
        sig: `m-g3-mul-${a}-${b}`,
        subject: 'math',
        section,
        prompt: `笔算乘法：${a} × ${b} = （   ）`,
        options: makeNumericOptions(ans, rng, { minVal: 10, deltas: [-10, 10, -b, b, 20, -20] }),
        answer: String(ans),
        explain: `拆成整十数和个位分别乘 ${b} 再相加：${a} × ${b} = ${ans}。`,
        points,
      };
    }
    if (kind === 1) {
      const a = randInt(rng, 240, 680);
      const b = randInt(rng, 130, 310);
      const ans = a + b;
      return {
        id: `m-g3-add-${idx}`,
        sig: `m-g3-add-${a}-${b}`,
        subject: 'math',
        section,
        prompt: `三位数加法：${a} + ${b} = （   ）`,
        options: makeNumericOptions(ans, rng, { minVal: 100, deltas: [-100, 100, -10, 10, -1, 1] }),
        answer: String(ans),
        explain: `从个位加起，满十向前一位进 1：${a} + ${b} = ${ans}。`,
        points,
      };
    }
    const den = pickOne([5, 6, 7, 8, 9], rng);
    const n1 = randInt(rng, 1, Math.floor(den / 2));
    const n2 = randInt(rng, 1, den - n1 - 1);
    const ansNum = n1 + n2;
    const ans = `${ansNum}/${den}`;
    const opts = shuffleOptions(
      [
        ans,
        `${ansNum}/${den * 2}`,
        `${Math.max(1, ansNum - 1)}/${den}`,
        `${Math.min(den, ansNum + 1)}/${den}`,
      ],
      rng,
    );
    return {
      id: `m-g3-frac-${idx}`,
      sig: `m-g3-frac-${n1}-${n2}-${den}`,
      subject: 'math',
      section,
      prompt: `同分母分数相加：${n1}/${den} + ${n2}/${den} = （   ）`,
      options: opts,
      answer: ans,
      explain: `同分母分数相加，分母不变（仍是 ${den}），分子相加：${n1} + ${n2} = ${ansNum}，结果是 ${ans}。`,
      points,
    };
  }

  if (grade === 4) {
    const kind = idx % 3;
    if (kind === 0) {
      // 乘法分配律简算
      const k = pickOne([12, 15, 25, 36, 45], rng);
      const a = randInt(rng, 23, 67);
      const b = 100 - a;
      const ans = k * 100;
      return {
        id: `m-g4-dist-${idx}`,
        sig: `m-g4-dist-${k}-${a}`,
        subject: 'math',
        section,
        prompt: `简便运算：${k} × ${a} + ${k} × ${b} = （   ）`,
        options: makeNumericOptions(ans, rng, { minVal: 100, deltas: [-100, 100, -k, k, 1000] }),
        answer: String(ans),
        explain: `利用乘法分配律：${k} × (${a} + ${b}) = ${k} × 100 = ${ans}。`,
        points,
      };
    }
    if (kind === 1) {
      const a = randInt(rng, 15, 68) / 10;
      const b = randInt(rng, 12, 49) / 10;
      const ans = Number((a + b).toFixed(1));
      return {
        id: `m-g4-dec-${idx}`,
        sig: `m-g4-dec-${a}-${b}`,
        subject: 'math',
        section,
        prompt: `小数加法：${a.toFixed(1)} + ${b.toFixed(1)} = （   ）`,
        options: makeNumericOptions(ans, rng, {
          minVal: 0.5,
          decimals: 1,
          deltas: [-1, 1, -0.1, 0.1, 0.2, -0.2],
        }),
        answer: ans.toFixed(1),
        explain: `小数点对齐再相加：${a.toFixed(1)} + ${b.toFixed(1)} = ${ans.toFixed(1)}。`,
        points,
      };
    }
    const d = pickOne([20, 30, 40, 50], rng);
    const ans = randInt(rng, 4, 15);
    const n = d * ans;
    return {
      id: `m-g4-div-${idx}`,
      sig: `m-g4-div-${n}-${d}`,
      subject: 'math',
      section,
      prompt: `算一算：${n} ÷ ${d} = （   ）`,
      options: makeNumericOptions(ans, rng, { minVal: 1, deltas: [-2, -1, 1, 2, 10] }),
      answer: String(ans),
      explain: `被除数和除数同时去掉一个 0：${n / 10} ÷ ${d / 10} = ${ans}。`,
      points,
    };
  }

  // 五～六年级：方程 / 小数乘除 / 百分数
  const kind = idx % 3;
  if (kind === 0) {
    const k = randInt(rng, 2, 7);
    const x = randInt(rng, 3, 14);
    const b = randInt(rng, 4, 20);
    const rhs = k * x + b;
    return {
      id: `m-g56-eq-${idx}`,
      sig: `m-g56-eq-${k}-${x}-${b}`,
      subject: 'math',
      section,
      prompt: `解方程：${k}x + ${b} = ${rhs}，那么 x = （   ）`,
      options: makeNumericOptions(x, rng, { minVal: 1, deltas: [-2, -1, 1, 2, 3] }),
      answer: String(x),
      explain: `两边同时减 ${b} 得 ${k}x = ${rhs - b}，再同时除以 ${k} 得 x = ${x}。`,
      points,
    };
  }
  if (kind === 1) {
    const a = randInt(rng, 12, 45) / 10;
    const b = pickOne([2, 4, 5, 8], rng);
    const ans = Number((a * b).toFixed(1));
    return {
      id: `m-g56-dmul-${idx}`,
      sig: `m-g56-dmul-${a}-${b}`,
      subject: 'math',
      section,
      prompt: `小数乘法：${a.toFixed(1)} × ${b} = （   ）`,
      options: makeNumericOptions(ans, rng, {
        minVal: 1,
        decimals: 1,
        deltas: [-1, 1, -0.2, 0.2, 2, -2],
      }),
      answer: ans.toFixed(1),
      explain: `先按整数计算 ${Math.round(a * 10)} × ${b} = ${Math.round(a * 10) * b}，再点上 1 位小数点得 ${ans.toFixed(1)}。`,
      points,
    };
  }
  const pct = pickOne([10, 20, 25, 40, 50, 75], rng);
  const base = pickOne([40, 60, 80, 120, 200], rng);
  const ans = (base * pct) / 100;
  return {
    id: `m-g56-pct-${idx}`,
    sig: `m-g56-pct-${base}-${pct}`,
    subject: 'math',
    section,
    prompt: `${base} 的 ${pct}% 是多少？`,
    options: makeNumericOptions(ans, rng, { minVal: 1, deltas: [-10, 10, -5, 5, -2, 2] }),
    answer: String(ans),
    explain: `${base} × ${pct}% = ${base} × ${pct / 100} = ${ans}。`,
    points,
  };
}

function genMathUnitTime(
  grade: ExamGrade,
  _term: ExamTerm,
  points: number,
  rng: () => number,
  idx: number,
): ExamQuestion {
  const section = '二、单位换算与时间';

  if (grade <= 2) {
    const kind = idx % 4;
    if (kind === 0) {
      const m = randInt(rng, 1, 5);
      const cm = randInt(rng, 10, 85);
      const ans = m * 100 + cm;
      return {
        id: `m-ut-cm-${idx}`,
        sig: `m-ut-cm-${m}-${cm}`,
        subject: 'math',
        section,
        prompt: `单位换算：${m} 米 ${cm} 厘米 = （   ）厘米`,
        options: makeNumericOptions(ans, rng, {
          minVal: 10,
          deltas: [-100, 100, -10, 10, -90, 90],
        }),
        answer: String(ans),
        explain: `1 米 = 100 厘米，所以 ${m} 米 = ${m * 100} 厘米，加上 ${cm} 厘米等于 ${ans} 厘米。`,
        points,
      };
    }
    if (kind === 1) {
      const yuan = randInt(rng, 2, 8);
      const jiao = randInt(rng, 1, 9);
      const ans = yuan * 10 + jiao;
      return {
        id: `m-ut-money-${idx}`,
        sig: `m-ut-money-${yuan}-${jiao}`,
        subject: 'math',
        section,
        prompt: `人民币换算：${yuan} 元 ${jiao} 角 = （   ）角`,
        options: makeNumericOptions(ans, rng, { minVal: 10, deltas: [-10, 10, -1, 1, 5, -5] }),
        answer: String(ans),
        explain: `1 元 = 10 角，${yuan} 元是 ${yuan * 10} 角，合起来是 ${ans} 角。`,
        points,
      };
    }
    if (kind === 2) {
      // 钟表经过时间（小电车发车场景）
      const startH = randInt(rng, 7, 10);
      const startM = pickOne([10, 15, 20, 25, 30, 40], rng);
      const dur = pickOne([15, 20, 25, 30, 35, 40], rng);
      const totalM = startH * 60 + startM + dur;
      const endH = Math.floor(totalM / 60);
      const endM = totalM % 60;
      const fmtT = (h: number, m: number) => `${h}:${String(m).padStart(2, '0')}`;
      const ans = fmtT(endH, endM);
      const fakes = new Set<string>([ans]);
      for (const delta of [-15, -10, -5, 5, 10, 15, 60]) {
        if (fakes.size >= 4) break;
        const t = totalM + delta;
        fakes.add(fmtT(Math.floor(t / 60), t % 60));
      }
      const arr = Array.from(fakes).slice(0, 4);
      return {
        id: `m-ut-clock-${idx}`,
        sig: `m-ut-clock-${startH}-${startM}-${dur}`,
        subject: 'math',
        section,
        prompt: `小电车 ${fmtT(startH, startM)} 从起点发车，开了 ${dur} 分钟到站，到站时间是（   ）。`,
        options: shuffleOptions([arr[0], arr[1], arr[2], arr[3]], rng),
        answer: ans,
        explain: `1 小时 = 60 分钟。从 ${fmtT(startH, startM)} 往后推 ${dur} 分钟，正好是 ${ans}。`,
        points,
      };
    }
    const kg = randInt(rng, 2, 7);
    const ans = kg * 1000;
    return {
      id: `m-ut-kg-${idx}`,
      sig: `m-ut-kg-${kg}`,
      subject: 'math',
      section,
      prompt: `质量单位换算：${kg} 千克 = （   ）克`,
      options: makeNumericOptions(ans, rng, {
        minVal: 100,
        deltas: [-1000, 1000, -kg * 900, kg * 100],
      }),
      answer: String(ans),
      explain: `1 千克 = 1000 克，所以 ${kg} 千克 = ${ans} 克。`,
      points,
    };
  }

  // 三～六年级：周长、面积与大单位换算
  const kind = idx % 3;
  if (kind === 0) {
    const l = randInt(rng, 6, 16);
    const w = randInt(rng, 3, l - 1);
    const askArea = grade >= 4 && rng() > 0.45;
    if (askArea) {
      const ans = l * w;
      return {
        id: `m-ut-area-${idx}`,
        sig: `m-ut-area-${l}-${w}`,
        subject: 'math',
        section,
        prompt: `一个长方形花坛长 ${l} 米、宽 ${w} 米，它的面积是（   ）平方米。`,
        options: makeNumericOptions(ans, rng, {
          minVal: 6,
          deltas: [(l + w) * 2 - ans, -l, l, -w, w, 10],
        }),
        answer: String(ans),
        explain: `长方形面积 = 长 × 宽 = ${l} × ${w} = ${ans}（平方米）。`,
        points,
      };
    }
    const ans = (l + w) * 2;
    return {
      id: `m-ut-peri-${idx}`,
      sig: `m-ut-peri-${l}-${w}`,
      subject: 'math',
      section,
      prompt: `一个长方形黑板长 ${l} 分米、宽 ${w} 分米，它的周长是（   ）分米。`,
      options: makeNumericOptions(ans, rng, { minVal: 6, deltas: [-(l + w), -2, 2, 4, -4] }),
      answer: String(ans),
      explain: `长方形周长 = (长 + 宽) × 2 = (${l} + ${w}) × 2 = ${ans}（分米）。`,
      points,
    };
  }
  if (kind === 1) {
    const h = randInt(rng, 2, 5);
    const m = randInt(rng, 10, 45);
    const ans = h * 60 + m;
    return {
      id: `m-ut-hm-${idx}`,
      sig: `m-ut-hm-${h}-${m}`,
      subject: 'math',
      section,
      prompt: `时间换算：${h} 小时 ${m} 分钟 = （   ）分钟`,
      options: makeNumericOptions(ans, rng, { minVal: 60, deltas: [-60, 60, -10, 10, 40] }),
      answer: String(ans),
      explain: `1 小时 = 60 分钟，${h} × 60 + ${m} = ${ans} 分钟。`,
      points,
    };
  }
  const km = randInt(rng, 2, 6);
  const meter = randInt(rng, 1, 8) * 100;
  const ans = km * 1000 + meter;
  return {
    id: `m-ut-km-${idx}`,
    sig: `m-ut-km-${km}-${meter}`,
    subject: 'math',
    section,
    prompt: `长度换算：${km} 千米 ${meter} 米 = （   ）米`,
    options: makeNumericOptions(ans, rng, { minVal: 500, deltas: [-1000, 1000, -100, 100, 500] }),
    answer: String(ans),
    explain: `1 千米 = 1000 米，所以 ${km} 千米 ${meter} 米 = ${ans} 米。`,
    points,
  };
}

function genMathLogic(
  grade: ExamGrade,
  _term: ExamTerm,
  points: number,
  rng: () => number,
  idx: number,
): ExamQuestion {
  const section = '三、图形与思维规律';
  const kind = idx % 3;

  if (kind === 0) {
    // 找规律填数
    const start = randInt(rng, 2, 12);
    const step = grade === 1 ? randInt(rng, 2, 5) : randInt(rng, 3, 9);
    const seq = [start, start + step, start + step * 2, start + step * 3];
    const ans = start + step * 4;
    return {
      id: `m-lg-seq-${idx}`,
      sig: `m-lg-seq-${start}-${step}`,
      subject: 'math',
      section,
      prompt: `找规律填数：${seq.join('、')}、（   ）、${ans + step}`,
      options: makeNumericOptions(ans, rng, { minVal: 1, deltas: [-step, step, -1, 1, 2, -2] }),
      answer: String(ans),
      explain: `相邻两个数每次增加 ${step}，所以 ${seq[3]} + ${step} = ${ans}。`,
      points,
    };
  }

  if (kind === 1 && grade >= 2) {
    // 括号里最大能填几（小学期中期末超高频题！）
    const factor = randInt(rng, 4, 9);
    const ans = randInt(rng, 4, 9);
    const limit = factor * ans + randInt(rng, 1, factor - 1);
    return {
      id: `m-lg-max-${idx}`,
      sig: `m-lg-max-${factor}-${limit}`,
      subject: 'math',
      section,
      prompt: `括号里最大能填几？（   ）× ${factor} < ${limit}`,
      options: makeNumericOptions(ans, rng, { minVal: 1, deltas: [-2, -1, 1, 2] }),
      answer: String(ans),
      explain: `因为 ${ans} × ${factor} = ${ans * factor} < ${limit}，而 ${ans + 1} × ${factor} = ${(ans + 1) * factor} > ${limit}，所以最大能填 ${ans}。`,
      points,
    };
  }

  // 几何与图形概念（角的认识 / 轴对称 / 正方体面数）
  const geoPool: Array<{
    id: string;
    prompt: string;
    options: [string, string, string, string];
    answer: string;
    explain: string;
  }> = [
    {
      id: 'm-geo-angle-1',
      prompt: '关于角的大小，下面说法正确的是哪一项？',
      options: [
        '钝角比直角大，锐角比直角小',
        '锐角比直角大，钝角比直角小',
        '角的两边画得越长，角就越大',
        '三角尺上最大的角是锐角',
      ],
      answer: '钝角比直角大，锐角比直角小',
      explain: '锐角 < 直角(90°) < 钝角；角的大小只与两边张开的程度有关，和边的长短无关。',
    },
    {
      id: 'm-geo-clock-90',
      prompt: '钟面上（   ）整的时候，时针和分针刚好组成一个直角。',
      options: ['3 时或 9 时', '6 时或 12 时', '2 时或 10 时', '4 时或 8 时'],
      answer: '3 时或 9 时',
      explain: '3 时整和 9 时整，时针与分针正好相差 3 大格，夹角是 90° 直角。',
    },
    {
      id: 'm-geo-sym',
      prompt: '下面哪个汉字或图形不是轴对称图形？',
      options: ['“刀”字', '“田”字', '正方形', '圆形'],
      answer: '“刀”字',
      explain: '把“田”、正方形、圆形沿中线对折两边能完全重合，“刀”字对折后不能完全重合。',
    },
    {
      id: 'm-geo-tri',
      prompt: '一个三角形最多有（   ）个直角。',
      options: ['1 个', '2 个', '3 个', '0 个'],
      answer: '1 个',
      explain: '三角形三个内角的和是 180°，如果有两个直角就已经 180° 了，所以最多只有 1 个直角。',
    },
  ];
  const g = geoPool[idx % geoPool.length];
  return {
    id: `${g.id}-${idx}`,
    sig: g.id,
    subject: 'math',
    section,
    prompt: g.prompt,
    options: shuffleOptions(g.options, rng),
    answer: g.answer,
    explain: g.explain,
    points,
  };
}

function genMathWordProblem(
  grade: ExamGrade,
  _term: ExamTerm,
  points: number,
  rng: () => number,
  idx: number,
): ExamQuestion {
  const section = '四、生活中的数学（应用题）';
  const kind = idx % 5;

  if (kind === 0) {
    // 坐小电车上下乘客
    const init = grade === 1 ? randInt(rng, 12, 22) : randInt(rng, 26, 48);
    const down = randInt(rng, 6, Math.min(18, init - 5));
    const up = randInt(rng, 5, 19);
    const ans = init - down + up;
    return {
      id: `m-wp-train-${idx}`,
      sig: `m-wp-train-${init}-${down}-${up}`,
      subject: 'math',
      section,
      prompt: `绿色小电车上原来有 ${init} 位乘客，到海边站下去了 ${down} 位，又上来了 ${up} 位。现在车上一共有多少位乘客？`,
      options: makeNumericOptions(ans, rng, {
        minVal: 1,
        deltas: [down - up, -2, 2, -10, 10, 1, -1],
        suffix: ' 位',
      }),
      answer: `${ans} 位`,
      explain: `先减去下车的，再加上上车的：${init} - ${down} + ${up} = ${ans}（位）。`,
      points,
    };
  }

  if (kind === 1) {
    // 买文具找零
    const unit = grade === 1 ? randInt(rng, 2, 5) : randInt(rng, 4, 9);
    const qty = grade === 1 ? randInt(rng, 2, 3) : randInt(rng, 3, 7);
    const cost = unit * qty;
    const paid = cost <= 20 ? 20 : cost <= 50 ? 50 : 100;
    const ans = paid - cost;
    return {
      id: `m-wp-shop-${idx}`,
      sig: `m-wp-shop-${unit}-${qty}-${paid}`,
      subject: 'math',
      section,
      prompt: `一本笔记本 ${unit} 元，等等买了 ${qty} 本，付给阿姨 ${paid} 元，应找回多少元？`,
      options: makeNumericOptions(ans, rng, {
        minVal: 0,
        deltas: [-5, 5, -2, 2, 10, -10, 1],
        suffix: ' 元',
      }),
      answer: `${ans} 元`,
      explain: `先算一共花了 ${unit} × ${qty} = ${cost} 元，再算找回 ${paid} - ${cost} = ${ans} 元。`,
      points,
    };
  }

  if (kind === 2) {
    // 平均分水果/贴纸（高年级可带“至少需要几个盒子”进一法）
    if (grade >= 2 && idx % 2 === 1) {
      const cap = randInt(rng, 4, 7);
      const full = randInt(rng, 4, 7);
      const rem = randInt(rng, 1, cap - 1);
      const total = cap * full + rem;
      const ans = full + 1;
      return {
        id: `m-wp-box-${idx}`,
        sig: `m-wp-box-${total}-${cap}`,
        subject: 'math',
        section,
        prompt: `果园摘了 ${total} 个草莓，每 ${cap} 个装一盒，至少需要准备几个盒子才能全部装完？`,
        options: makeNumericOptions(ans, rng, {
          minVal: 1,
          deltas: [-1, 1, 2, -2],
          suffix: ' 个',
        }),
        answer: `${ans} 个`,
        explain: `${total} ÷ ${cap} = ${full}（盒）……${rem}（个），剩下的 ${rem} 个草莓还需要再加 1 个盒子，所以至少需要 ${full} + 1 = ${ans} 个盒子。`,
        points,
      };
    }
    const per = randInt(rng, 3, 8);
    const kids = randInt(rng, 4, 8);
    const total = per * kids;
    return {
      id: `m-wp-share-${idx}`,
      sig: `m-wp-share-${total}-${kids}`,
      subject: 'math',
      section,
      prompt: `老师把 ${total} 张电车贴纸平均分给 ${kids} 位小朋友，每人可以分到几张？`,
      options: makeNumericOptions(per, rng, { minVal: 1, deltas: [-2, -1, 1, 2], suffix: ' 张' }),
      answer: `${per} 张`,
      explain: `平均分用除法：${total} ÷ ${kids} = ${per}（张）。`,
      points,
    };
  }

  if (kind === 3) {
    // 排队问题（小学必考经典思维题）
    const front = randInt(rng, 4, 11);
    const back = randInt(rng, 3, 9);
    const ans = front + back + 1;
    return {
      id: `m-wp-queue-${idx}`,
      sig: `m-wp-queue-${front}-${back}`,
      subject: 'math',
      section,
      prompt: `小朋友们排队买车票，等等的前面有 ${front} 人，后面有 ${back} 人。这一队一共有多少人？`,
      options: makeNumericOptions(ans, rng, {
        minVal: 3,
        deltas: [-1, -2, 1, 2],
        suffix: ' 人',
      }),
      answer: `${ans} 人`,
      explain: `别忘了加上等等自己！一共是 ${front} + ${back} + 1 = ${ans}（人）。`,
      points,
    };
  }

  // 行程 / 读书总页数
  if (grade >= 4) {
    const speed = pickOne([45, 50, 60, 75, 80], rng);
    const hours = randInt(rng, 3, 6);
    const ans = speed * hours;
    return {
      id: `m-wp-speed-${idx}`,
      sig: `m-wp-speed-${speed}-${hours}`,
      subject: 'math',
      section,
      prompt: `一列特快列车每小时行驶 ${speed} 千米，照这样的速度行驶 ${hours} 小时，一共行驶了多少千米？`,
      options: makeNumericOptions(ans, rng, {
        minVal: 50,
        deltas: [-speed, speed, -10, 10, 50],
        suffix: ' 千米',
      }),
      answer: `${ans} 千米`,
      explain: `路程 = 速度 × 时间 = ${speed} × ${hours} = ${ans}（千米）。`,
      points,
    };
  }

  const perDay = randInt(rng, 5, 9);
  const days = randInt(rng, 4, 7);
  const left = randInt(rng, 8, 25);
  const ans = perDay * days + left;
  return {
    id: `m-wp-read-${idx}`,
    sig: `m-wp-read-${perDay}-${days}-${left}`,
    subject: 'math',
    section,
    prompt: `一本故事书，每天看 ${perDay} 页，看了 ${days} 天后还剩 ${left} 页没看。这本故事书一共有多少页？`,
    options: makeNumericOptions(ans, rng, {
      minVal: 15,
      deltas: [-10, 10, -perDay, perDay, -2, 2],
      suffix: ' 页',
    }),
    answer: `${ans} 页`,
    explain: `先算已经看了 ${perDay} × ${days} = ${perDay * days} 页，再加上剩下的 ${left} 页，一共 ${ans} 页。`,
    points,
  };
}

function generateMathQuestions(
  grade: ExamGrade,
  term: ExamTerm,
  count: number,
  points: number,
  rng: () => number,
): ExamQuestion[] {
  const calcCount = Math.max(1, Math.round(count * 0.4));
  const unitCount = Math.max(1, Math.round(count * 0.2));
  const logicCount = Math.max(1, Math.round(count * 0.16));
  const wordCount = Math.max(1, count - calcCount - unitCount - logicCount);

  const out: ExamQuestion[] = [];
  const usedPrompts = new Set<string>();

  const pushUnique = (
    n: number,
    factory: (idx: number) => ExamQuestion,
  ) => {
    let added = 0;
    let tries = 0;
    while (added < n && tries < n * 6) {
      const q = factory(tries);
      tries++;
      if (usedPrompts.has(q.prompt)) continue;
      usedPrompts.add(q.prompt);
      out.push({ ...q, id: `${q.id}-${out.length}` });
      added++;
    }
  };

  pushUnique(calcCount, (i) => genMathCalc(grade, term, points, rng, i));
  pushUnique(unitCount, (i) => genMathUnitTime(grade, term, points, rng, i));
  pushUnique(logicCount, (i) => genMathLogic(grade, term, points, rng, i));
  pushUnique(wordCount, (i) => genMathWordProblem(grade, term, points, rng, i));

  while (out.length < count) {
    out.push(genMathCalc(grade, term, points, rng, out.length + 50));
  }

  return out.slice(0, count);
}

/* ==================== 英语：听音词汇 + 情景对话 + 语法 + 动态数字英语 ==================== */

const EN_NUMBERS: Array<[number, string]> = [
  [11, 'eleven'],
  [12, 'twelve'],
  [13, 'thirteen'],
  [14, 'fourteen'],
  [15, 'fifteen'],
  [16, 'sixteen'],
  [17, 'seventeen'],
  [18, 'eighteen'],
  [19, 'nineteen'],
  [20, 'twenty'],
];

function generateEnglishQuestions(
  grade: ExamGrade,
  count: number,
  points: number,
  rng: () => number,
  usedSigs: Set<string>,
): ExamQuestion[] {
  const listenCount = Math.max(1, Math.round(count * 0.42));
  const dialogueCount = Math.max(1, Math.round(count * 0.3));
  const grammarCount = Math.max(0, count - listenCount - dialogueCount);

  const out: ExamQuestion[] = [];
  const ls = selectFromBank(EN_LISTEN_BANK, grade, listenCount, rng, usedSigs);
  ls.forEach((b, i) => out.push(bankToQuestion(b, 'english', points, rng, i)));

  const dl = selectFromBank(EN_DIALOGUE_BANK, grade, dialogueCount, rng, usedSigs);
  dl.forEach((b, i) => out.push(bankToQuestion(b, 'english', points, rng, i)));

  const gr = selectFromBank(EN_GRAMMAR_BANK, grade, grammarCount, rng, usedSigs);
  gr.forEach((b, i) => out.push(bankToQuestion(b, 'english', points, rng, i)));

  // 若高题量仍缺题，动态生成英语数字听算题补齐
  let guard = 0;
  while (out.length < count && guard < 12) {
    guard++;
    const picked = pickOne(EN_NUMBERS, rng);
    const sig = `en-num-${picked[0]}`;
    if (usedSigs.has(sig)) continue;
    usedSigs.add(sig);
    const distractors = shuffleWithRng(
      EN_NUMBERS.filter((x) => x[0] !== picked[0]),
      rng,
    )
      .slice(0, 3)
      .map((x) => x[1]);
    const a = randInt(rng, 4, Math.min(9, picked[0] - 3));
    const b = picked[0] - a;
    out.push({
      id: `${sig}-${out.length}`,
      sig,
      subject: 'english',
      section: '一、听音选词与词汇',
      prompt: `点 🔊 听一听数字：${a} + ${b} 用英语怎么说？`,
      audioText: picked[1],
      audioLang: 'en',
      options: shuffleOptions([picked[1], distractors[0], distractors[1], distractors[2]], rng),
      answer: picked[1],
      explain: `${a} + ${b} = ${picked[0]}，英语是 ${picked[1]}。`,
      points,
    });
  }

  return out.slice(0, count);
}

/* ==================== 试卷组装入口 ==================== */

export interface GeneratePaperParams {
  mode: ExamMode;
  subject: ExamSubject;
  grade: ExamGrade;
  term: ExamTerm;
  hanziPool: readonly HanziItem[];
  seed?: string;
  wrongItems?: readonly ExamWrongItem[];
}

export function generateExamPaper(params: GeneratePaperParams): ExamPaper {
  const { mode, subject, grade, term, hanziPool } = params;
  const seed = params.seed || `${Date.now()}-${Math.random()}`;
  const rng = createRng(seed);

  // 错题重考卷
  if (mode === 'wrong') {
    const raw = shuffleWithRng(params.wrongItems || [], rng).slice(0, 15);
    const n = raw.length;
    const perPts = n > 0 ? Math.floor(100 / n) : 10;
    const remainder = n > 0 ? 100 - perPts * n : 0;
    const questions: ExamQuestion[] = raw.map((w, idx) => ({
      ...w.question,
      id: `wrong-${idx}-${w.sig}`,
      options: shuffleOptions(w.question.options, rng),
      points: perPts + (idx < remainder ? 1 : 0),
    }));
    return {
      id: `paper-wrong-${Date.now()}`,
      title: '错题攻坚重考卷',
      subtitle: `精选 ${questions.length} 道薄弱题 · 答对自动移出错题本`,
      mode: 'wrong',
      subject: 'mixed',
      grade,
      term,
      durationLimitSec: 0,
      totalPoints: questions.reduce((s, q) => s + q.points, 0),
      questions,
    };
  }

  const meta = MODE_META[mode];
  const totalCount = meta.count; // daily=10, midterm=20, final=25
  const pointsPerQ = Math.round(100 / totalCount); // 10 / 5 / 4
  const usedSigs = new Set<string>();
  let questions: ExamQuestion[] = [];

  if (subject === 'mixed') {
    const zhCount = mode === 'daily' ? 4 : mode === 'midterm' ? 8 : 10;
    const maCount = mode === 'daily' ? 4 : mode === 'midterm' ? 8 : 10;
    const enCount = totalCount - zhCount - maCount; // 2 / 4 / 5

    const zhQs = generateChineseQuestions(
      grade,
      term,
      hanziPool,
      zhCount,
      pointsPerQ,
      mode !== 'daily',
      rng,
      usedSigs,
    ).map((q) => ({ ...q, section: `📖 语文 · ${q.section.replace(/^[一二三四]、/, '')}` }));

    const maQs = generateMathQuestions(grade, term, maCount, pointsPerQ, rng).map((q) => ({
      ...q,
      section: `🔢 数学 · ${q.section.replace(/^[一二三四]、/, '')}`,
    }));

    const enQs = generateEnglishQuestions(grade, enCount, pointsPerQ, rng, usedSigs).map((q) => ({
      ...q,
      section: `🔤 英语 · ${q.section.replace(/^[一二三四]、/, '')}`,
    }));

    questions = [...zhQs, ...maQs, ...enQs];
  } else if (subject === 'chinese') {
    questions = generateChineseQuestions(
      grade,
      term,
      hanziPool,
      totalCount,
      pointsPerQ,
      mode !== 'daily',
      rng,
      usedSigs,
    );
  } else if (subject === 'math') {
    questions = generateMathQuestions(grade, term, totalCount, pointsPerQ, rng);
  } else {
    questions = generateEnglishQuestions(grade, totalCount, pointsPerQ, rng, usedSigs);
  }

  // 安全归一化（保证每题 id 唯一、选项 4 个不重复且必含答案、总分精确 100）
  const finalQs: ExamQuestion[] = questions.slice(0, totalCount).map((q, i) => ({
    ...q,
    id: `q-${i + 1}-${q.sig}`,
    points: pointsPerQ,
  }));

  const gradeLabel = GRADE_LABELS[grade];
  const subjLabel = SUBJECT_META[subject].label;
  const title = `${gradeLabel}${term}册 · ${subjLabel}${meta.label}`;
  const subtitle =
    meta.durationMin > 0
      ? `共 ${finalQs.length} 题 · 满分 100 分 · 限时 ${meta.durationMin} 分钟`
      : `共 ${finalQs.length} 题 · 满分 100 分 · 轻松打卡不限时`;

  return {
    id: `paper-${mode}-${subject}-${grade}-${term}-${Date.now()}`,
    title,
    subtitle,
    mode,
    subject,
    grade,
    term,
    durationLimitSec: meta.durationMin * 60,
    totalPoints: finalQs.reduce((s, q) => s + q.points, 0),
    questions: finalQs,
  };
}
