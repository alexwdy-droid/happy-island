import { metric } from '@vercel/functions';
import { jsonResponse } from './_lib/db.js';

const GEMINI_MODEL = 'gemini-2.5-flash';
const MAX_CHARS = 3000;

interface CheckRequestBody {
  text?: string;
  style?: 'polite' | 'casual';
}

interface RawCorrectionItem {
  original?: unknown;
  revised?: unknown;
  reason?: unknown;
  category?: unknown;
}

interface RawGeminiJson {
  corrected?: unknown;
  naturalVersion?: unknown;
  zhTranslation?: unknown;
  summary?: unknown;
  corrections?: unknown;
}

function getGeminiKey(): string {
  return (process.env.GEMINI_API_KEY || '').trim();
}

export async function POST(request: Request): Promise<Response> {
  const start = Date.now();
  const apiKey = getGeminiKey();
  if (!apiKey) {
    return jsonResponse(
      { ok: false, error: 'not_configured', message: '服务端尚未配置 GEMINI_API_KEY，无法使用 AI 语法纠错。' },
      503,
    );
  }

  const body = (await request.json().catch(() => ({}))) as CheckRequestBody;
  const text = typeof body.text === 'string' ? body.text.trim() : '';
  const style: 'polite' | 'casual' = body.style === 'casual' ? 'casual' : 'polite';

  if (!text) {
    return jsonResponse({ ok: false, error: 'empty_text', message: '请先输入日语日记内容。' }, 400);
  }
  if (text.length > MAX_CHARS) {
    return jsonResponse(
      { ok: false, error: 'too_long', message: `单次批改最多支持 ${MAX_CHARS} 字，请适当精简后再试。` },
      400,
    );
  }

  const styleHint =
    style === 'casual'
      ? '日记简体（だ・である / 普通体，适合个人随笔日记）'
      : '礼貌敬体（です・ます体，适合日常交流与礼貌表达）';

  const prompt = [
    '你是一位专业、耐心、擅长教中国学习者的日语母语老师。',
    `请帮用户批改下面这篇日语日记，目标文体为：${styleHint}。`,
    '请严格输出一个 JSON 对象，不要包含 Markdown 代码块或任何额外文字，字段如下：',
    '- "corrected": string — 在尽量保留用户原意的基础上，修正语法、助词、时态、敬简体混用和错别字后的完整日文。',
    '- "naturalVersion": string — 更像日本母语者自然写出的地道版本（保持相同文体，长度相近）。',
    '- "zhTranslation": string — 修正后整篇日记的流畅中文翻译/中文解释，方便对照理解。',
    '- "summary": string — 用简洁温暖的中文给出整体评价（2~3句话，先肯定亮点，再点出最值得注意的1~2个改进点）。',
    '- "corrections": array — 逐条修改说明（如果原文已经完全正确，可返回空数组），每项包含：',
    '  - "original": string — 原文中有问题或不够自然的片段',
    '  - "revised": string — 修改后的日文片段',
    '  - "category": string — 类别简标，如 "助词" / "时态" / "语法" / "用词" / "文体" / "表达"',
    '  - "reason": string — 用通俗中文解释为什么这样改（1~2句话）',
    '',
    '用户日语日记：',
    text,
  ].join('\n');

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${encodeURIComponent(apiKey)}`;

  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.3,
          responseMimeType: 'application/json',
        },
      }),
    });

    if (res.status === 429) {
      metric('api.jp_diary_check.duration_ms', Date.now() - start, { status: 'rate_limited' });
      return jsonResponse(
        {
          ok: false,
          error: 'rate_limited',
          message: 'Gemini 免费 API 请求过于频繁或已达当前限额，请稍等 1 分钟后再试。',
        },
        429,
      );
    }

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      console.error('[jp-diary-check] Gemini error:', res.status, errText.slice(0, 300));
      metric('api.jp_diary_check.duration_ms', Date.now() - start, { status: 'upstream_error' });
      return jsonResponse(
        { ok: false, error: 'upstream_error', message: `AI 批改服务暂时不可用（HTTP ${res.status}），请稍后重试。` },
        502,
      );
    }

    const data = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ?? '';
    if (!rawText) {
      return jsonResponse({ ok: false, error: 'empty_response', message: 'AI 未返回批改内容，请重试。' }, 502);
    }

    const cleaned = rawText.replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/```$/i, '').trim();
    const parsed = JSON.parse(cleaned) as RawGeminiJson;

    const corrected = typeof parsed.corrected === 'string' ? parsed.corrected.trim() : text;
    const naturalVersion = typeof parsed.naturalVersion === 'string' ? parsed.naturalVersion.trim() : corrected;
    const zhTranslation = typeof parsed.zhTranslation === 'string' ? parsed.zhTranslation.trim() : '';
    const summary = typeof parsed.summary === 'string' ? parsed.summary.trim() : '已完成批改。';
    const rawList = Array.isArray(parsed.corrections) ? (parsed.corrections as RawCorrectionItem[]) : [];
    const corrections = rawList
      .slice(0, 30)
      .map((item) => ({
        original: typeof item?.original === 'string' ? item.original.trim() : '',
        revised: typeof item?.revised === 'string' ? item.revised.trim() : '',
        category: typeof item?.category === 'string' ? item.category.trim() : '语法',
        reason: typeof item?.reason === 'string' ? item.reason.trim() : '',
      }))
      .filter((item) => item.original || item.revised || item.reason);

    metric('api.jp_diary_check.duration_ms', Date.now() - start, { status: 'ok' });
    return jsonResponse({
      ok: true,
      result: {
        corrected,
        naturalVersion,
        zhTranslation,
        summary,
        corrections,
        checkedAt: new Date().toISOString(),
        style,
      },
    });
  } catch (err) {
    console.error('[jp-diary-check] exception:', err);
    metric('api.jp_diary_check.duration_ms', Date.now() - start, { status: 'error' });
    return jsonResponse({ ok: false, error: 'check_failed', message: '批改解析失败，请稍后重试。' }, 500);
  }
}
