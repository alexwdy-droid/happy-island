import fs from 'node:fs';
import path from 'node:path';
import { JP_VOCAB_LIST } from '../src/modules/jp/jpVocabData.ts';
import { JP_LESSONS } from '../src/modules/jp/jpCourseData.ts';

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
for (const ls of JP_LESSONS) {
  for (const w of ls.words) {
    n5WordSet.add(w.jp);
    n5WordSet.add(w.kana);
  }
}

// Map our 180 hand-crafted curated words into N5 / N4 / N3 / N2
const curatedByTier = { N5: [], N4: [], N3: [], N2: [] };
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

const globalSeen = new Set();
const buckets = {
  N5: [...curatedByTier.N5],
  N4: [...curatedByTier.N4],
  N3: [...curatedByTier.N3],
  N2: [...curatedByTier.N2],
};

for (const t of ['N5', 'N4', 'N3', 'N2']) {
  for (const item of buckets[t]) {
    globalSeen.add(`${item.word}__${item.reading}`);
  }
}

let seq = { N5: 1, N4: 1, N3: 1, N2: 1 };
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

// Also ensure any high-value N5 word from JapVocabList.N5_zh not already in buckets gets added?
// Let's check N5 count first — if N5 >= 500 from High-Frequency, keep purely High-Frequency (higher translation quality!).

const meta = {
  version: 1,
  unitSize: 20,
  total: 0,
  tiers: {},
};

for (const tier of ['N5', 'N4', 'N3', 'N2']) {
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
