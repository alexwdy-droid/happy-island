import { metric } from '@vercel/functions';

const MODEL = 'gemini-2.5-flash-preview-tts';
const MAX_CHARS = 450;
const ALLOWED_VOICES = new Set(['Aoede', 'Kore', 'Leda', 'Puck', 'Zephyr', 'Sulafat']);
type TtsLang = 'zh' | 'ja' | 'en';

function buildPrompt(text: string, lang: TtsLang): string {
  if (lang === 'ja') {
    return (
      '以下の日本語を、自然で明瞭な東京標準語のやさしい先生の声で読み上げてください。子どもが聞き取りやすい落ち着いたテンポで、原文だけをそのまま読み上げ、前置きや説明は一切入れないでください：\n\n' +
      text
    );
  }
  if (lang === 'en') {
    return (
      'Read the following English text aloud clearly and warmly in natural General American English suitable for a young learner. Read only the exact text with no preamble or commentary:\n\n' +
      text
    );
  }
  return (
    '请用温柔、生动、富有感情的小学语文老师标准中国大陆普通话朗读以下文字，注意标点停顿与自然抑扬顿挫，只朗读原文，不要添加任何开头语或额外说明：\n\n' +
    text
  );
}

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store, no-cache, must-revalidate',
      'X-Robots-Tag': 'noindex, nofollow',
    },
  });
}

function getApiKey(): string {
  return (process.env.GEMINI_API_KEY || '').trim();
}

/** 将 Gemini TTS 返回的 raw PCM (L16) 字节流封装为浏览器通用 WAV 文件 */
export function pcmToWav(pcm: Buffer, sampleRate = 24000, channels = 1, bitsPerSample = 16): Buffer {
  const byteRate = (sampleRate * channels * bitsPerSample) / 8;
  const blockAlign = (channels * bitsPerSample) / 8;
  const header = Buffer.alloc(44);

  header.write('RIFF', 0);
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16); // PCM chunk size
  header.writeUInt16LE(1, 20); // AudioFormat = 1 (PCM)
  header.writeUInt16LE(channels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write('data', 36);
  header.writeUInt32LE(pcm.length, 40);

  return Buffer.concat([header, pcm]);
}

function parseSampleRate(mimeType: string | undefined): number {
  if (!mimeType) return 24000;
  const m = /rate=(\d+)/i.exec(mimeType);
  const rate = m ? parseInt(m[1], 10) : 24000;
  return Number.isFinite(rate) && rate >= 8000 && rate <= 48000 ? rate : 24000;
}

export async function GET(): Promise<Response> {
  return jsonResponse({
    ok: true,
    configured: Boolean(getApiKey()),
    model: MODEL,
  });
}

export async function POST(request: Request): Promise<Response> {
  const startMs = Date.now();
  const apiKey = getApiKey();
  if (!apiKey) {
    metric('tts.request', 1, { status: 'unconfigured' });
    return jsonResponse({ ok: false, configured: false, error: 'GEMINI_API_KEY not configured' }, 503);
  }

  let body: { text?: string; voice?: string; lang?: string };
  try {
    body = (await request.json()) as { text?: string; voice?: string; lang?: string };
  } catch {
    return jsonResponse({ ok: false, error: 'Invalid JSON' }, 400);
  }

  const text = String(body.text || '').trim();
  if (!text) {
    return jsonResponse({ ok: false, error: 'Empty text' }, 400);
  }
  if (text.length > MAX_CHARS) {
    return jsonResponse({ ok: false, error: `Text too long (max ${MAX_CHARS} chars)` }, 400);
  }

  const voice = ALLOWED_VOICES.has(String(body.voice || '')) ? String(body.voice) : 'Aoede';
  const lang: TtsLang = body.lang === 'ja' ? 'ja' : body.lang === 'en' ? 'en' : 'zh';
  const prompt = buildPrompt(text, lang);

  try {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`;
    const upstream = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: {
                voiceName: voice,
              },
            },
          },
        },
      }),
    });

    if (!upstream.ok) {
      const errText = await upstream.text().catch(() => '');
      console.error(`[api/tts] Gemini upstream HTTP ${upstream.status}:`, errText.slice(0, 300));
      metric('tts.request', 1, { status: upstream.status === 429 ? 'rate_limited' : 'upstream_error' });
      const outStatus = upstream.status === 429 ? 429 : 502;
      return jsonResponse({ ok: false, error: `Upstream error (${upstream.status})` }, outStatus);
    }

    const data = (await upstream.json()) as {
      candidates?: Array<{
        content?: {
          parts?: Array<{
            inlineData?: { data?: string; mimeType?: string };
          }>;
        };
      }>;
    };

    const part = data.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data);
    const b64 = part?.inlineData?.data;
    const mimeType = part?.inlineData?.mimeType || 'audio/L16;rate=24000';
    if (!b64) {
      console.error('[api/tts] Gemini response missing audio data');
      metric('tts.request', 1, { status: 'empty_audio' });
      return jsonResponse({ ok: false, error: 'No audio returned' }, 502);
    }

    const rawBytes = Buffer.from(b64, 'base64');
    const isAlreadyContainer = /audio\/(wav|mpeg|mp3|ogg|mp4)/i.test(mimeType);
    const audioBuffer = isAlreadyContainer ? rawBytes : pcmToWav(rawBytes, parseSampleRate(mimeType));
    const outMime = isAlreadyContainer ? mimeType : 'audio/wav';

    metric('tts.request', 1, { status: 'ok', voice });
    metric('tts.duration_ms', Date.now() - startMs);

    return new Response(new Uint8Array(audioBuffer), {
      status: 200,
      headers: {
        'Content-Type': outMime,
        'Cache-Control': 'private, max-age=86400',
        'X-Robots-Tag': 'noindex, nofollow',
      },
    });
  } catch (err) {
    console.error('[api/tts] failed:', err);
    metric('tts.request', 1, { status: 'error' });
    return jsonResponse({ ok: false, error: 'TTS generation failed' }, 500);
  }
}
