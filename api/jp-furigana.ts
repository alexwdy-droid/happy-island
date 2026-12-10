import { createRequire } from 'node:module';
import path from 'node:path';
import { metric } from '@vercel/functions';
import { jsonResponse } from './_lib/db.js';

interface KuromojiToken {
  surface_form: string;
  reading?: string;
}

interface KuromojiTokenizer {
  tokenize: (text: string) => KuromojiToken[];
}

interface KuromojiModule {
  builder: (opts: { dicPath: string }) => {
    build: (cb: (err: Error | null, tokenizer: KuromojiTokenizer) => void) => void;
  };
}

const MAX_CHARS = 4000;
const KANJI_RE = /[\u4e00-\u9faf々ヶ]/;

let tokenizerPromise: Promise<KuromojiTokenizer> | null = null;

function getTokenizer(): Promise<KuromojiTokenizer> {
  if (!tokenizerPromise) {
    tokenizerPromise = new Promise<KuromojiTokenizer>((resolve, reject) => {
      try {
        const req = createRequire(import.meta.url);
        const kuromoji = req('kuromoji') as KuromojiModule;
        const dicPath = path.join(process.cwd(), 'node_modules/kuromoji/dict');
        kuromoji.builder({ dicPath }).build((err, tokenizer) => {
          if (err || !tokenizer) {
            tokenizerPromise = null;
            reject(err || new Error('Failed to initialize kuromoji tokenizer'));
            return;
          }
          resolve(tokenizer);
        });
      } catch (err) {
        tokenizerPromise = null;
        reject(err);
      }
    });
  }
  return tokenizerPromise;
}

function katakanaToHiragana(str: string): string {
  return str.replace(/[\u30a1-\u30f6]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0x60));
}

/**
 * 将单个词元（可能含送假名，如「食べる」「取り扱い」）转为 `漢字[かんじ]` 标注，
 * 尽量把首尾已有的平假名送假名剥离，只给汉字部分注音。
 */
function formatTokenRuby(surface: string, readingKatakana: string): string {
  if (!KANJI_RE.test(surface)) return surface;
  const hira = katakanaToHiragana(readingKatakana);
  if (!hira || hira === surface) return surface;

  // 剥离末尾相同的平假名送假名（如 食べる / たべる -> 食[た]べる）
  let sEnd = surface.length;
  let rEnd = hira.length;
  while (sEnd > 0 && rEnd > 0 && !KANJI_RE.test(surface[sEnd - 1]) && surface[sEnd - 1] === hira[rEnd - 1]) {
    sEnd -= 1;
    rEnd -= 1;
  }

  // 剥离开头相同的平假名（如 お茶 / おちゃ -> お茶[ちゃ]）
  let sStart = 0;
  let rStart = 0;
  while (sStart < sEnd && rStart < rEnd && !KANJI_RE.test(surface[sStart]) && surface[sStart] === hira[rStart]) {
    sStart += 1;
    rStart += 1;
  }

  const prefix = surface.slice(0, sStart);
  const core = surface.slice(sStart, sEnd);
  const suffix = surface.slice(sEnd);
  const coreReading = hira.slice(rStart, rEnd);

  if (!core || !coreReading || !KANJI_RE.test(core)) {
    return `${surface}[${hira}]`;
  }
  return `${prefix}${core}[${coreReading}]${suffix}`;
}

export async function POST(request: Request): Promise<Response> {
  const start = Date.now();
  try {
    const body = (await request.json().catch(() => ({}))) as { text?: string };
    const text = typeof body.text === 'string' ? body.text.trim() : '';
    if (!text) {
      return jsonResponse({ ok: false, error: 'empty_text' }, 400);
    }
    if (text.length > MAX_CHARS) {
      return jsonResponse({ ok: false, error: 'too_long' }, 400);
    }

    const tokenizer = await getTokenizer();
    const tokens = tokenizer.tokenize(text);
    const rubyText = tokens
      .map((t) => (t.reading && t.reading !== '*' ? formatTokenRuby(t.surface_form, t.reading) : t.surface_form))
      .join('');

    metric('api.jp_furigana.duration_ms', Date.now() - start, { status: 'ok' });
    return jsonResponse({ ok: true, rubyText });
  } catch (err) {
    console.error('[jp-furigana] error:', err);
    metric('api.jp_furigana.duration_ms', Date.now() - start, { status: 'error' });
    return jsonResponse({ ok: false, error: 'furigana_failed' }, 500);
  }
}
