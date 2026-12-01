/**
 * 人教版（统编版）小学语文 1～6 年级上下册完整字库与笔顺按需加载器
 * - public/data/hanzi-g1.json .. hanzi-g6.json: 各年级一类字（写字表）+ 二类字（识字表）
 * - public/data/strokes-g1-1.json .. strokes-g6-2.json: 各册全部汉字标准笔顺 SVG（Make Me a Hanzi）
 * - public/data/hanzi-index.json: 全小学 2,997 字紧凑索引（供跨年级搜索与自定义生字单查拼音/组词/定位笔顺）
 */

export interface HanziItem {
  c: string;
  py: string;
  pyAll?: string;
  words: string[];
  g: number;
  term: '上' | '下';
  t: '1' | '2';
  poly?: 1;
  custom?: boolean;
}

export interface HanziIndexEntry {
  py: string;
  words: string[];
  g: number;
  term: '上' | '下';
  t: '1' | '2';
}

export const GRADE_META: Record<
  number,
  {
    label: string;
    t1Up: number;
    t2Up: number;
    t1Down: number;
    t2Down: number;
  }
> = {
  1: { label: '一年级', t1Up: 100, t2Up: 200, t1Down: 200, t2Down: 304 },
  2: { label: '二年级', t1Up: 250, t2Up: 347, t1Down: 250, t2Down: 352 },
  3: { label: '三年级', t1Up: 250, t2Up: 199, t1Down: 250, t2Down: 178 },
  4: { label: '四年级', t1Up: 250, t2Up: 177, t1Down: 250, t2Down: 175 },
  5: { label: '五年级', t1Up: 220, t2Up: 137, t1Down: 180, t2Down: 132 },
  6: { label: '六年级', t1Up: 180, t2Up: 0, t1Down: 120, t2Down: 0 },
};

const CUSTOM_STORAGE_KEY = 'hi_custom_hanzi_v1';

const gradeCache = new Map<number, HanziItem[]>();
const gradeInflight = new Map<number, Promise<HanziItem[]>>();

let indexCache: Record<string, HanziIndexEntry> | null = null;
let indexInflight: Promise<Record<string, HanziIndexEntry>> | null = null;

const strokeCache: Record<string, string[]> = {};
const loadedStrokeKeys = new Set<string>();
const strokeInflight = new Map<string, Promise<Record<string, string[]>>>();

export function getCachedGradeHanzi(grade: number): HanziItem[] | null {
  return gradeCache.get(grade) ?? null;
}

export function loadGradeHanzi(grade: number): Promise<HanziItem[]> {
  const g = Math.min(6, Math.max(1, Math.floor(grade)));
  const cached = gradeCache.get(g);
  if (cached) return Promise.resolve(cached);
  const existing = gradeInflight.get(g);
  if (existing) return existing;

  const p = fetch(`/data/hanzi-g${g}.json`)
    .then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return r.json() as Promise<HanziItem[]>;
    })
    .then((list) => {
      gradeCache.set(g, list);
      gradeInflight.delete(g);
      return list;
    })
    .catch((err) => {
      gradeInflight.delete(g);
      throw err;
    });

  gradeInflight.set(g, p);
  return p;
}

export function getCachedHanziIndex(): Record<string, HanziIndexEntry> | null {
  return indexCache;
}

export function loadHanziIndex(): Promise<Record<string, HanziIndexEntry>> {
  if (indexCache) return Promise.resolve(indexCache);
  if (indexInflight) return indexInflight;

  indexInflight = fetch('/data/hanzi-index.json')
    .then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return r.json() as Promise<Record<string, HanziIndexEntry>>;
    })
    .then((data) => {
      indexCache = data;
      indexInflight = null;
      return data;
    })
    .catch((err) => {
      indexInflight = null;
      throw err;
    });

  return indexInflight;
}

export function getCachedStroke(ch: string): string[] | undefined {
  return strokeCache[ch];
}

export function loadTermStrokes(grade: number, term: '上' | '下'): Promise<Record<string, string[]>> {
  const g = Math.min(6, Math.max(1, Math.floor(grade)));
  const termNum = term === '下' ? 2 : 1;
  const key = `${g}-${termNum}`;

  if (loadedStrokeKeys.has(key)) {
    return Promise.resolve(strokeCache);
  }
  const existing = strokeInflight.get(key);
  if (existing) return existing;

  const p = fetch(`/data/strokes-g${g}-${termNum}.json`)
    .then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return r.json() as Promise<Record<string, string[]>>;
    })
    .then((map) => {
      Object.assign(strokeCache, map);
      loadedStrokeKeys.add(key);
      strokeInflight.delete(key);
      return strokeCache;
    })
    .catch((err) => {
      strokeInflight.delete(key);
      throw err;
    });

  strokeInflight.set(key, p);
  return p;
}

export async function ensureStrokeForChar(
  ch: string,
  gradeHint?: number,
  termHint?: '上' | '下',
): Promise<string[] | undefined> {
  if (strokeCache[ch]) return strokeCache[ch];
  if (gradeHint && termHint) {
    try {
      await loadTermStrokes(gradeHint, termHint);
      if (strokeCache[ch]) return strokeCache[ch];
    } catch {
      // fall through to index lookup
    }
  }
  try {
    const idx = await loadHanziIndex();
    const meta = idx[ch];
    if (meta) {
      await loadTermStrokes(meta.g, meta.term);
      return strokeCache[ch];
    }
  } catch {
    // ignore
  }
  return undefined;
}

/** 去除拼音声调，用于支持不带声调的快捷拼音搜索（如输入 jing 匹配 jīng/jǐng/jìng） */
export function stripPinyinTone(py: string): string {
  return py
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ü/g, 'v')
    .toLowerCase();
}

export function loadSavedCustomHanziText(): string {
  try {
    return localStorage.getItem(CUSTOM_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

export function saveCustomHanziText(text: string): void {
  try {
    const trimmed = text.trim();
    if (trimmed) localStorage.setItem(CUSTOM_STORAGE_KEY, trimmed);
    else localStorage.removeItem(CUSTOM_STORAGE_KEY);
  } catch {
    // ignore storage quota errors
  }
}

/** 将家长输入的自定义生字/词语文本解析为单字描红列表（去重保序） */
export function parseCustomHanziChars(
  raw: string,
  index: Record<string, HanziIndexEntry> | null,
): HanziItem[] {
  const seen = new Set<string>();
  const out: HanziItem[] = [];
  for (const ch of raw) {
    if (!/[\u4e00-\u9fff]/.test(ch) || seen.has(ch)) continue;
    seen.add(ch);
    const meta = index?.[ch];
    out.push({
      c: ch,
      py: meta?.py || '自定义',
      words: meta?.words?.length ? meta.words : [ch],
      g: meta?.g || 2,
      term: meta?.term || '上',
      t: meta?.t || '1',
      custom: true,
    });
  }
  return out;
}

/**
 * 将家长输入的自定义听写文本解析为听写条目：
 * - 如果包含空格/逗号/顿号/分号/换行，按词语切分（如 "寻找 眼睛 肚皮" -> 听写完整词语）
 * - 如果连续输入汉字（如 "找哪宽眼睛肚皮"），按单字切分并自动配好课本组词
 */
export function parseCustomDictationTokens(
  raw: string,
  index: Record<string, HanziIndexEntry> | null,
): { id: string; answer: string; sub: string; meaning: string; hintWord: string }[] {
  const cleaned = raw.trim();
  if (!cleaned) return [];

  const hasSeparator = /[\s,，、;；\n\r]+/.test(cleaned);
  const rawTokens = hasSeparator
    ? cleaned
        .split(/[\s,，、;；\n\r]+/)
        .map((s) => s.replace(/[^\u4e00-\u9fff]/g, ''))
        .filter(Boolean)
    : [...cleaned].filter((ch) => /[\u4e00-\u9fff]/.test(ch));

  const seen = new Set<string>();
  const items: { id: string; answer: string; sub: string; meaning: string; hintWord: string }[] = [];

  for (const token of rawTokens) {
    if (seen.has(token)) continue;
    seen.add(token);
    if (token.length === 1) {
      const meta = index?.[token];
      items.push({
        id: `custom-ch-${token}`,
        answer: token,
        sub: meta?.py || '自定义生字',
        meaning: meta?.words?.length ? meta.words.join(' · ') : '自定义听写字',
        hintWord: meta?.words?.[0] || token,
      });
    } else {
      const pys = [...token].map((c) => index?.[c]?.py || '').filter(Boolean);
      items.push({
        id: `custom-word-${token}`,
        answer: token,
        sub: pys.length === token.length ? pys.join(' ') : '自定义词语',
        meaning: '家长自定义听写词',
        hintWord: token,
      });
    }
  }
  return items;
}
