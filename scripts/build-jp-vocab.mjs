import fs from 'node:fs';
import path from 'node:path';
import { JP_VOCAB_LIST } from '../src/modules/jp/jpVocabData.ts';

const RAW_DIR =
  '/Users/alexander/.gemini/antigravity/brain/53433781-cf27-42a6-a33e-4568a3c33723/scratch/jlpt_raw';
const OUT_DIR = path.resolve('public/data');
fs.mkdirSync(OUT_DIR, { recursive: true });

function readRaw(filename) {
  return JSON.parse(fs.readFileSync(path.join(RAW_DIR, filename), 'utf8'));
}

/** Parse notation like "貸(か)し出(だ)す" or "一ヶ月(いっかげつ)" into { word, reading, ruby } */
function parseNotation(raw) {
  let s = String(raw || '').trim();
  // Normalize full-width parens if any
  s = s.replace(/（/g, '(').replace(/）/g, ')');

  // Match base run immediately before (reading): kanji, 々, ヶ, ヵ, 〆, or numbers/letters attached to kanji
  const re = /([一-龯々ヶヵ〆〇]+)\(([^()]+)\)/g;
  const word = s.replace(re, '$1').replace(/\([^()]+\)/g, '');
  const reading = s
    .replace(re, '$2')
    .replace(/\([^()]+\)/g, '')
    .replace(/^[～~]+|[～~]+$/g, '')
    .trim();
  const ruby = s.replace(re, '{$1|$2}');
  return {
    word: word.trim(),
    reading: reading || word.trim(),
    ruby: ruby.includes('{') ? ruby : undefined,
  };
}

/** Parse trans string like "② 他动1  尝试，试验" */
function parseTrans(transArr) {
  const full = (Array.isArray(transArr) ? transArr : [String(transArr || '')])
    .map((x) => String(x || '').trim())
    .filter(Boolean)
    .join('；');

  let rest = full;
  let accent;
  const accMatch = rest.match(/^([⓪①②③④⑤⑥⑦⑧⑨⑩⑪⑫]+(?:\s*[・/]\s*[⓪①②③④⑤⑥⑦⑧⑨⑩⑪⑫]+)?)\s+/);
  if (accMatch) {
    accent = accMatch[1].replace(/\s+/g, '');
    rest = rest.slice(accMatch[0].length).trim();
  }

  let pos = '名';
  let zh = rest;
  const parts = rest.split(/\s{2,}/);
  if (parts.length >= 2) {
    pos = parts[0].trim();
    zh = parts.slice(1).join(' ').trim();
  } else {
    const posMatch = rest.match(
      /^((?:自他动|自动|他动|动|イ形|ナ形|形容|副|名|接续|接头|接尾|代|连体|感叹|叹|数|助|连|惯用|寒暄)[123·・名副形动自他]*)\s+(.+)$/,
    );
    if (posMatch) {
      pos = posMatch[1].trim();
      zh = posMatch[2].trim();
    }
  }

  // Clean ellipsis dots
  zh = zh.replace(/⋯/g, '…').trim();
  return { accent, pos, zh };
}

function classifyCat(word, pos, existingCat) {
  if (existingCat) return existingCat;
  const cleanWord = word.replace(/^[～~]+|[～~]+$/g, '');
  if (/^[ァ-ヶー・]+$/.test(cleanWord) && cleanWord.length >= 2) return 'katakana';
  if (/动/.test(pos)) return 'verb';
  if (/副|接续|连体/.test(pos)) return 'adverb';
  if (/形/.test(pos)) return 'adj';
  if (/寒暄|感叹|叹|惯用/.test(pos)) return 'life';
  return 'noun';
}

/** Priority score: higher priority comes earlier in units for Chinese learners */
function chineseLearnerPriority(item) {
  if (item.featured) return 0; // Hand-crafted 180 high-ROI words first!
  // Check if pure kana / mixed okurigana verb/adj/adverb/katakana (hardest for Chinese learners -> high ROI!)
  const hasKanji = /[一-龯]/.test(item.word);
  if (item.cat === 'verb') return hasKanji ? 2 : 1;
  if (item.cat === 'adverb') return 1;
  if (item.cat === 'adj') return 2;
  if (item.cat === 'katakana') return 2;
  if (item.cat === 'life') return 1;
  if (!hasKanji) return 2;
  // Pure kanji noun: if word === zh (exact Chinese cognate like 学校/病院), place in later review units
  const simpleZh = item.zh.split(/[；;，,（(]/)[0].trim();
  if (item.word === simpleZh) return 5;
  return 3;
}

// Build N5 reference set from JapVocabList.N5_zh.json + our 12 beginner lessons
const n5Raw = readRaw('JapVocabList.N5_zh.json');
const n5WordSet = new Set();
for (const entry of n5Raw) {
  const parsed = parseNotation(entry.notation);
  n5WordSet.add(parsed.word);
  n5WordSet.add(parsed.reading);
}
const courseSrc = fs.readFileSync(path.resolve('src/modules/jp/jpCourseData.ts'), 'utf8');
for (const m of courseSrc.matchAll(/\{\s*jp:\s*'([^']+)',\s*kana:\s*'([^']+)'/g)) {
  n5WordSet.add(m[1]);
  n5WordSet.add(m[2]);
}

// Map our curated words into N5 / N4 / N3 / N2 / N1
const CURATED_N1_FEATURED = [
  { id: 'v-n1-1', cat: 'verb', word: '踏まえる', reading: 'ふまえる', ruby: '{踏|ふ}まえる', accent: '③', pos: '他动2', zh: '基于 / 结合考虑', tip: '商务高频「ご意見を踏まえて（结合您的意见）」。', exampleRuby: '{前回|ぜんかい}の{議論|ぎろん}を{踏|ふ}まえて、{企画書|きかくしょ}を{修正|しゅうせい}しました。', exampleZh: '结合上次的讨论，我修改了企划书。', featured: true },
  { id: 'v-n1-2', cat: 'verb', word: '貫く', reading: 'つらぬく', ruby: '{貫|つらぬ}く', accent: '③', pos: '他动1', zh: '贯彻到底 / 穿透', tip: '「信念を貫く（贯彻信念）」「初志を貫く（坚持初心）」。', exampleRuby: '{困難|こんなん}があっても、{自分|じぶん}の{信念|しんねん}を{貫|つらぬ}きたい。', exampleZh: '即便面临困难，我也想贯彻自己的信念。', featured: true },
  { id: 'v-n1-3', cat: 'verb', word: '怠る', reading: 'おこたる', ruby: '{怠|おこた}る', accent: '③', pos: '他动1', zh: '疏忽 / 懈怠', tip: '「努力を怠る（懈怠努力）」「確認を怠る（疏于确认）」。', exampleRuby: '{安全|あんぜん}{確認|かくにん}を{怠|おこた}ると、{大|おお}きな{事故|じこ}につながります。', exampleZh: '如果疏于安全确认，就会酿成大事故。', featured: true },
  { id: 'v-n1-4', cat: 'verb', word: '賜る', reading: 'たまわる', ruby: '{賜|たまわ}る', accent: '③', pos: '他动1', zh: '承蒙赐予（最高级谦让）', tip: '正式邮件开头「格別のご高配を賜り」。', exampleRuby: '{平素|へいそ}より{格別|かくべつ}のご{支援|しえん}を{賜|たまわ}り、{厚|あつ}く{御礼|おんれい}{申|もう}し{上|あ}げます。', exampleZh: '承蒙平日格外支持，谨致深切谢意。', featured: true },
  { id: 'v-n1-5', cat: 'verb', word: '覆す', reading: 'くつがえす', ruby: '{覆|くつがえ}す', accent: '③', pos: '他动1', zh: '推翻 / 颠覆', tip: '「常識を覆す（颠覆常识）」「決定を覆す（推翻决定）」。', exampleRuby: 'その{発見|はっけん}はこれまでの{常識|じょうしき}を{根底|こんてい}から{覆|くつがえ}した。', exampleZh: '那项发现从根本上颠覆了以往的常识。', featured: true },
  { id: 'v-n1-6', cat: 'verb', word: '養う', reading: 'やしなう', ruby: '{養|やしな}う', accent: '③', pos: '他动1', zh: '培养 / 养活 / 调养', tip: '「家族を養う（养家糊口）」「語学力を養う（培养语言能力）」。', exampleRuby: '{毎日|まいにち}ニュースを{聞|き}いて、{聴解力|ちょうかいりょく}を{養|やしな}っています。', exampleZh: '我每天听新闻来培养听力。', featured: true },
  { id: 'v-n1-7', cat: 'verb', word: '遮る', reading: 'さえぎる', ruby: '{遮|さえぎ}る', accent: '③', pos: '他动1', zh: '打断（说话）/ 遮挡', tip: '「人の話を遮る（打断别人说话）」「視界を遮る（遮挡视线）」。', exampleRuby: '{相手|あいて}の{話|はなし}を{途中|とちゅう}で{遮|さえぎ}るのは{失礼|しつれい}にあたる。', exampleZh: '中途打断对方说话是很失礼的。', featured: true },
  { id: 'v-n1-8', cat: 'verb', word: '見極める', reading: 'みきわめる', ruby: '{見極|みきわ}める', accent: '④', pos: '他动2', zh: '看清本质 / 准确判断', tip: '「本質を見極める（看清本质）」「タイミングを見極める（把握时机）」。', exampleRuby: '{市場|しじょう}の{動向|どうこう}をしっかり{見極|みきわ}めてから{投資|とうし}する。', exampleZh: '看准市场动向之后再进行投资。', featured: true },
  { id: 'v-n1-9', cat: 'verb', word: '携わる', reading: 'たずさわる', ruby: '{携|たずさ}わる', accent: '④', pos: '自动1', zh: '从事 / 参与（工作）', tip: '助词用「に」：「開発に携わる（参与开发工作）」。', exampleRuby: '{長年|ながねん}、{教育|きょういく}{分野|ぶんや}の{仕事|しごと}に{携|たずさ}わっております。', exampleZh: '多年来我一直从事教育领域的工作。', featured: true },
  { id: 'v-n1-10', cat: 'verb', word: '滞る', reading: 'とどこおる', ruby: '{滞|とどこお}る', accent: '④', pos: '自动1', zh: '停滞 / 拖延 / 积压', tip: '「手続きが滞る（手续受阻）」「支払いが滞る（拖欠付款）」。', exampleRuby: '{大雪|おおゆき}の{影響|えいきょう}で、{物流|ぶつりゅう}が{一時的|いちじてき}に{滞|とどこお}っている。', exampleZh: '受大雪影响，物流暂时陷入停滞。', featured: true },
  { id: 'v-n1-11', cat: 'adverb', word: '到底', reading: 'とうてい', ruby: '{到底|とうてい}', accent: '⓪', pos: '副', zh: '无论如何也（不）/ 根本（不）', tip: '后面必须呼应否定表达，比「とても〜ない」更书面有力。', exampleRuby: 'この{条件|じょうけん}は{到底|とうてい}{受|う}け{入|い}れられない。', exampleZh: '这个条件无论如何也无法接受。', featured: true },
  { id: 'v-n1-12', cat: 'adverb', word: 'いかに', reading: 'いかに', accent: '②', pos: '副', zh: '多么 / 无论怎样', tip: '常与「〜か」「〜といえども」搭配，N1 阅读高频副词。', exampleRuby: '{継続|けいぞく}がいかに{大切|たいせつ}かを{改|あらた}めて{痛感|つうかん}した。', exampleZh: '我再次深切体会到坚持是多么重要。', featured: true },
  { id: 'v-n1-13', cat: 'adverb', word: 'あえて', reading: 'あえて', accent: '①', pos: '副', zh: '敢于 / 刻意 / 偏偏', tip: '明知有难度或风险却故意选择做某事。', exampleRuby: '{安定|あんてい}した{職場|しょくば}を{離|はな}れ、あえて{新|あたら}しい{挑戦|ちょうせん}を{選|えら}んだ。', exampleZh: '离开安稳的职场，毅然选择了新的挑战。', featured: true },
  { id: 'v-n1-14', cat: 'adverb', word: '概ね', reading: 'おおむね', ruby: '{概|おおむ}ね', accent: '⓪', pos: '副', zh: '大体上 / 基本上', tip: '商务汇报高频：「概ね順調（大体顺利）」「概ね合意（基本一致）」。', exampleRuby: '{テスト|てすと}の{結果|けっか}は{概|おおむ}ね{良好|りょうこう}でした。', exampleZh: '测试结果大体良好。', featured: true },
  { id: 'v-n1-15', cat: 'adverb', word: '一概に', reading: 'いちがいに', ruby: '{一概|いちがい}に', accent: '⓪', pos: '副', zh: '一概而论（后接否定）', tip: '「一概には言えない（不能一概而論）」是 N1 听力与阅读王牌句。', exampleRuby: '{高価|こうか}なものが{良|よ}いとは{一概|いちがい}には{言|い}えない。', exampleZh: '不能一概而论说贵的东西就一定好。', featured: true },
  { id: 'v-n1-16', cat: 'adverb', word: '何卒', reading: 'なにとぞ', ruby: '{何卒|なにとぞ}', accent: '①', pos: '副', zh: '恳请 / 务请', tip: '邮件结尾必用：「何卒よろしくお願い申し上げます」。', exampleRuby: '{何卒|なにとぞ}ご{理解|りかい}のほどよろしくお{願|ねが}いいたします。', exampleZh: '恳请您予以理解与关照。', featured: true },
  { id: 'v-n1-17', cat: 'adj', word: '緻密', reading: 'ちみつ', ruby: '{緻密|ちみつ}', accent: '⓪', pos: 'ナ形', zh: '缜密 / 细致精密', tip: '「緻密な計画（缜密的计划）」「緻密な分析（细致的分析）」。', exampleRuby: '{緻密|ちみつ}な{市場|しじょう}{分析|ぶんせき}が{ヒット|ひっと}の{鍵|かぎ}となった。', exampleZh: '缜密的市场分析成为了爆款的关键。', featured: true },
  { id: 'v-n1-18', cat: 'adj', word: '妥当', reading: 'だとう', ruby: '{妥当|だとう}', accent: '⓪', pos: 'ナ形', zh: '妥当 / 恰当合理', tip: '「妥当な判断（恰当的判断）」「妥当な価格（合理的价格）」。', exampleRuby: '{現状|げんじょう}を{考|かんが}えると、その{結論|けつろん}は{妥当|だとう}だと{思|おも}う。', exampleZh: '考虑到现状，我认为那个结论是恰当的。', featured: true },
  { id: 'v-n1-19', cat: 'adj', word: '顕著', reading: 'けんちょ', ruby: '{顕著|けんちょ}', accent: '①', pos: 'ナ形', zh: '显著 / 明显', tip: '新闻/论文高频：「顕著な増加（显著增长）」「顕著な差（明显差距）」。', exampleRuby: '{近年|きんねん}、オンライン{学習|がくしゅう}の{普及|ふきゅう}が{顕著|けんちょ}だ。', exampleZh: '近年来，在线学习的普及十分显著。', featured: true },
  { id: 'v-n1-20', cat: 'trap', word: '愛想', reading: 'あいそ', ruby: '{愛想|あいそ}', accent: '③', pos: '名', zh: '和蔼可亲的态度 / 殷勤（不是“爱慕想念”）', tip: '常见惯用：「愛想がいい（很会待人接物）」「愛想が尽きる（彻底失望）」。', exampleRuby: 'あの{喫茶店|きっさてん}の{店主|てんしゅ}はいつも{愛想|あいそ}がよくて{居心地|いごこち}がいい。', exampleZh: '那家咖啡馆老板总是很热情和气，待着很舒服。', featured: true },
  { id: 'v-n1-21', cat: 'trap', word: '経緯', reading: 'けいい', ruby: '{経緯|けいい}', accent: '①', pos: '名', zh: '来龙去脉 / 经过（职场口语常读 けいい / いきさつ）', tip: '「開発に至る経緯（走到研发阶段的来龙去脉）」。', exampleRuby: '{問題|もんだい}が{発生|はっせい}した{経緯|けいい}を{時系列|じけいれつ}で{報告|ほうこく}してください。', exampleZh: '请按时间顺序汇报问题发生的来龙去脉。', featured: true },
  { id: 'v-n1-22', cat: 'trap', word: '手配', reading: 'てはい', ruby: '{手配|てはい}', accent: '①', pos: '名・他动3', zh: '安排妥当 / 调配（并非只指“通缉”）', tip: '商务每天用：「ホテルを手配する（安排酒店）」「資料を手配する（准备资料）」。', exampleRuby: '{出張|しゅっちょう}の{航空券|こうくうけん}とホテルはすでに{手配|てはい}{済|ず}みです。', exampleZh: '出差的机票和酒店都已经安排妥当了。', featured: true },
  { id: 'v-n1-23', cat: 'katakana', word: 'コンセンサス', reading: 'こんせんさす', accent: '③', pos: '名', zh: '共识（consensus）', tip: '日企高层会议高频外来语：「コンセンサスを得る（达成共识）」。', exampleRuby: '{関係|かんけい}{部署|ぶしょ}とのコンセンサスを{得|え}てから{実行|じっこう}に{移|うつ}す。', exampleZh: '与相关部门达成共识后再付诸实施。', featured: true },
  { id: 'v-n1-24', cat: 'katakana', word: 'ボトルネック', reading: 'ぼとるねっく', accent: '④', pos: '名', zh: '瓶颈 / 卡点（bottleneck）', tip: 'IT 与项目管理必用：「ボトルネックを解消する（消除瓶颈）」。', exampleRuby: '{承認|しょうにん}フローの{遅|おそ}さが{業務|ぎょうむ}のボトルネックになっている。', exampleZh: '审批流程缓慢成了业务的瓶颈。', featured: true },
];

const curatedByTier = {
  N5: [],
  N4: [],
  N3: [],
  N2: [],
  N1: CURATED_N1_FEATURED.map((v) => ({ ...v, jlpt: 'N1' })),
};
const curatedKeySet = new Set();

for (const v of JP_VOCAB_LIST) {
  let tier;
  if (v.level === 'L1') {
    tier = n5WordSet.has(v.word) || n5WordSet.has(v.reading) || v.cat === 'life' ? 'N5' : 'N4';
  } else if (v.level === 'L2') {
    tier = 'N3';
  } else {
    tier = 'N2';
  }
  const key = `${v.word}__${v.reading}`;
  curatedKeySet.add(key);
  curatedKeySet.add(v.word);
  curatedByTier[tier].push({
    id: v.id,
    jlpt: tier,
    cat: v.cat,
    word: v.word,
    reading: v.reading,
    ruby: v.word === v.reading ? undefined : `{${v.word}|${v.reading}}`,
    pos: v.pos,
    zh: v.zh,
    tip: v.tip,
    exampleRuby: v.exampleRuby,
    exampleZh: v.exampleZh,
    featured: true,
  });
}

// Build per-tier lists from Jap_High-Frequency datasets
const hfN4N5 = readRaw('Jap_High-Frequency_N4N5.json');
const hfN3 = readRaw('Jap_High-Frequency_N3.json');
const hfN2 = readRaw('Jap_High-Frequency_N2.json');
const hfN1 = readRaw('Jap_High-Frequency_N1.json');

const globalSeen = new Set();
const buckets = {
  N5: [...curatedByTier.N5],
  N4: [...curatedByTier.N4],
  N3: [...curatedByTier.N3],
  N2: [...curatedByTier.N2],
  N1: [...curatedByTier.N1],
};

for (const t of ['N5', 'N4', 'N3', 'N2', 'N1']) {
  for (const item of buckets[t]) {
    globalSeen.add(`${item.word}__${item.reading}`);
  }
}

let seq = { N5: 1, N4: 1, N3: 1, N2: 1, N1: 1 };
let skippedBad = 0;

function ingestList(rawArr, resolveTier) {
  for (const row of rawArr) {
    const { word, reading, ruby } = parseNotation(row.notation);
    const { accent, pos, zh } = parseTrans(row.trans);
    if (!word || !reading || !zh) {
      skippedBad++;
      continue;
    }
    // Skip if reading still has kanji (malformed notation)
    if (/[一-龯]/.test(reading)) {
      skippedBad++;
      continue;
    }
    const key = `${word}__${reading}`;
    if (globalSeen.has(key)) continue;
    globalSeen.add(key);

    const tier = resolveTier(word, reading);
    const cat = classifyCat(word, pos);
    const id = `${tier.toLowerCase()}-${String(seq[tier]++).padStart(4, '0')}`;
    buckets[tier].push({
      id,
      jlpt: tier,
      cat,
      word,
      reading,
      ...(ruby ? { ruby } : {}),
      ...(accent ? { accent } : {}),
      pos,
      zh,
    });
  }
}

ingestList(hfN4N5, (word, reading) =>
  n5WordSet.has(word) || n5WordSet.has(reading) ? 'N5' : 'N4',
);
ingestList(hfN3, () => 'N3');
ingestList(hfN2, () => 'N2');
ingestList(hfN1, () => 'N1');

const meta = {
  version: 2,
  unitSize: 20,
  total: 0,
  tiers: {},
};

for (const tier of ['N5', 'N4', 'N3', 'N2', 'N1']) {
  const list = buckets[tier];
  // Sort by Chinese-learner ROI priority (stable within same priority)
  list.sort((a, b) => chineseLearnerPriority(a) - chineseLearnerPriority(b));

  const outFile = path.join(OUT_DIR, `jp-vocab-${tier.toLowerCase()}.json`);
  fs.writeFileSync(outFile, JSON.stringify(list), 'utf8');

  const sizeKB = Math.round(fs.statSync(outFile).size / 1024);
  meta.tiers[tier] = {
    count: list.length,
    units: Math.ceil(list.length / meta.unitSize),
    featured: list.filter((x) => x.featured).length,
    sizeKB,
  };
  meta.total += list.length;
}

fs.writeFileSync(path.join(OUT_DIR, 'jp-vocab-meta.json'), JSON.stringify(meta, null, 2), 'utf8');
console.log('Built JLPT vocab JSON packs! skippedBad:', skippedBad);
console.log(JSON.stringify(meta, null, 2));
