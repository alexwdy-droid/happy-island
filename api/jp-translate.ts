import { metric } from '@vercel/functions';
import { jsonResponse } from './_lib/db.js';

const MAX_CHARS = 4000;

async function translateViaGoogleGtx(text: string): Promise<string> {
  const endpoint = 'https://translate.googleapis.com/translate_a/single?client=gtx&sl=ja&tl=zh-CN&dt=t';
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
      'User-Agent': 'Mozilla/5.0',
    },
    body: new URLSearchParams({ q: text }).toString(),
  });
  if (!res.ok) {
    throw new Error(`Google translate HTTP ${res.status}`);
  }
  const data = (await res.json()) as unknown;
  if (!Array.isArray(data) || !Array.isArray(data[0])) {
    throw new Error('Unexpected Google translate response');
  }
  const segments = data[0] as unknown[];
  const out = segments
    .map((seg) => (Array.isArray(seg) && typeof seg[0] === 'string' ? seg[0] : ''))
    .join('')
    .trim();
  if (!out) {
    throw new Error('Empty translation');
  }
  return out;
}

export async function POST(request: Request): Promise<Response> {
  const start = Date.now();
  try {
    const body = (await request.json().catch(() => ({}))) as { text?: string };
    const raw = typeof body.text === 'string' ? body.text.replace(/\[[^\]]+\]/g, '').trim() : '';
    if (!raw) {
      return jsonResponse({ ok: false, error: 'empty_text', message: '请先输入日语日记内容。' }, 400);
    }
    if (raw.length > MAX_CHARS) {
      return jsonResponse(
        { ok: false, error: 'too_long', message: `单次翻译最多支持 ${MAX_CHARS} 字，请适当精简后再试。` },
        400,
      );
    }

    const translation = await translateViaGoogleGtx(raw);
    metric('api.jp_translate.duration_ms', Date.now() - start, { status: 'ok' });
    return jsonResponse({ ok: true, translation });
  } catch (err) {
    console.error('[jp-translate] error:', err);
    metric('api.jp_translate.duration_ms', Date.now() - start, { status: 'error' });
    return jsonResponse(
      { ok: false, error: 'translate_failed', message: '自动翻译暂时失败，请稍后重试。' },
      502,
    );
  }
}
