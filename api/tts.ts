import { metric } from '@vercel/functions';

const GEMINI_MODEL = 'gemini-2.5-flash-preview-tts';
const MAX_CHARS = 500;

type TtsLang = 'zh' | 'ja' | 'en';
type TtsProvider = 'google' | 'azure' | 'gemini';

const GOOGLE_VOICES: Record<TtsLang, Set<string>> = {
  zh: new Set([
    'cmn-CN-Chirp3-HD-Aoede',
    'cmn-CN-Chirp3-HD-Leda',
    'cmn-CN-Chirp3-HD-Laomedeia',
    'cmn-CN-Chirp3-HD-Zephyr',
    'cmn-CN-Chirp3-HD-Kore',
    'cmn-CN-Chirp3-HD-Puck',
    'cmn-CN-Wavenet-A',
    'cmn-CN-Wavenet-D',
    'cmn-CN-Wavenet-B',
    'cmn-CN-Wavenet-C',
  ]),
  ja: new Set([
    'ja-JP-Chirp3-HD-Aoede',
    'ja-JP-Chirp3-HD-Leda',
    'ja-JP-Chirp3-HD-Laomedeia',
    'ja-JP-Chirp3-HD-Zephyr',
    'ja-JP-Chirp3-HD-Kore',
    'ja-JP-Chirp3-HD-Puck',
    'ja-JP-Neural2-B',
    'ja-JP-Wavenet-A',
    'ja-JP-Neural2-C',
    'ja-JP-Neural2-D',
  ]),
  en: new Set([
    'en-US-Chirp3-HD-Aoede',
    'en-US-Chirp3-HD-Leda',
    'en-US-Chirp3-HD-Laomedeia',
    'en-US-Chirp3-HD-Zephyr',
    'en-US-Chirp3-HD-Kore',
    'en-US-Chirp3-HD-Puck',
    'en-US-Neural2-F',
    'en-US-Neural2-C',
    'en-US-Neural2-D',
  ]),
};

const GOOGLE_DEFAULT_VOICE: Record<TtsLang, string> = {
  zh: 'cmn-CN-Chirp3-HD-Aoede',
  ja: 'ja-JP-Chirp3-HD-Aoede',
  en: 'en-US-Chirp3-HD-Aoede',
};

const GOOGLE_FALLBACK_VOICE_FEMALE: Record<TtsLang, string> = {
  zh: 'cmn-CN-Wavenet-A',
  ja: 'ja-JP-Neural2-B',
  en: 'en-US-Neural2-F',
};

const GOOGLE_FALLBACK_VOICE_MALE: Record<TtsLang, string> = {
  zh: 'cmn-CN-Wavenet-B',
  ja: 'ja-JP-Neural2-C',
  en: 'en-US-Neural2-D',
};

const GOOGLE_LANG_CODE: Record<TtsLang, string> = {
  zh: 'cmn-CN',
  ja: 'ja-JP',
  en: 'en-US',
};

const AZURE_VOICES: Record<TtsLang, Set<string>> = {
  zh: new Set(['zh-CN-XiaoxiaoNeural', 'zh-CN-XiaoyiNeural', 'zh-CN-YunxiNeural', 'zh-CN-YunyangNeural']),
  ja: new Set(['ja-JP-NanamiNeural', 'ja-JP-MayuNeural', 'ja-JP-KeitaNeural']),
  en: new Set(['en-US-JennyNeural', 'en-US-AriaNeural', 'en-US-GuyNeural']),
};

const AZURE_DEFAULT_VOICE: Record<TtsLang, string> = {
  zh: 'zh-CN-XiaoxiaoNeural',
  ja: 'ja-JP-NanamiNeural',
  en: 'en-US-JennyNeural',
};

const AZURE_XML_LANG: Record<TtsLang, string> = {
  zh: 'zh-CN',
  ja: 'ja-JP',
  en: 'en-US',
};

const GEMINI_VOICES = new Set(['Aoede', 'Kore', 'Leda', 'Puck', 'Zephyr', 'Sulafat']);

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

function getGoogleTtsKey(): string {
  return (process.env.GOOGLE_CLOUD_TTS_KEY || '').trim();
}

function getAzureConfig(): { key: string; region: string } | null {
  const key = (process.env.AZURE_SPEECH_KEY || '').trim();
  const region = (process.env.AZURE_SPEECH_REGION || '').trim().toLowerCase();
  if (!key || !region || !/^[a-z0-9-]+$/.test(region)) return null;
  return { key, region };
}

function getGeminiKey(): string {
  return (process.env.GEMINI_API_KEY || '').trim();
}

function getActiveProvider(): TtsProvider | null {
  if (getGoogleTtsKey()) return 'google';
  if (getAzureConfig()) return 'azure';
  if (getGeminiKey()) return 'gemini';
  return null;
}

export function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function buildAzureSsml(text: string, voice: string, lang: TtsLang): string {
  const xmlLang = AZURE_XML_LANG[lang];
  const rate = lang === 'ja' ? '-6%' : '-2%';
  const escaped = escapeXml(text);
  if (voice === 'zh-CN-XiaoxiaoNeural') {
    return (
      `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" ` +
      `xmlns:mstts="https://www.w3.org/2001/mstts" xml:lang="${xmlLang}">` +
      `<voice name="${voice}">` +
      `<mstts:express-as style="affectionate" styledegree="1.1">` +
      `<prosody rate="${rate}">${escaped}</prosody>` +
      `</mstts:express-as></voice></speak>`
    );
  }
  return (
    `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="${xmlLang}">` +
    `<voice name="${voice}"><prosody rate="${rate}">${escaped}</prosody></voice></speak>`
  );
}

export function pcmToWav(pcm: Buffer, sampleRate = 24000, channels = 1, bitsPerSample = 16): Buffer {
  const byteRate = (sampleRate * channels * bitsPerSample) / 8;
  const blockAlign = (channels * bitsPerSample) / 8;
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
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

function buildGeminiPrompt(text: string, lang: TtsLang): string {
  if (lang === 'ja') {
    return (
      '以下の日本語を、自然で明瞭な東京標準語のやさしい先生の声で読み上げてください。原文だけをそのまま読み上げ、前置きや説明は一切入れないでください：\n\n' +
      text
    );
  }
  if (lang === 'en') {
    return 'Read the following English text aloud clearly in natural General American English. Read only the exact text:\n\n' + text;
  }
  return '请用温柔、生动、富有感情的小学语文老师标准中国大陆普通话朗读以下文字，只朗读原文，不要添加任何额外说明：\n\n' + text;
}

export async function GET(): Promise<Response> {
  const provider = getActiveProvider();
  return jsonResponse({
    ok: true,
    configured: Boolean(provider),
    provider,
  });
}

async function callGoogleTtsApi(
  apiKey: string,
  text: string,
  languageCode: string,
  voiceName: string,
  speakingRate: number,
  pitch?: number,
): Promise<Response> {
  // Google Cloud TTS v1 对 Chirp3-HD 音色传 speakingRate/pitch 会返回 400 INVALID_ARGUMENT，必须省略
  const isChirp = voiceName.includes('Chirp3-HD');
  const audioConfig: { audioEncoding: string; speakingRate?: number; pitch?: number } = isChirp
    ? { audioEncoding: 'MP3' }
    : {
        audioEncoding: 'MP3',
        speakingRate,
        ...(typeof pitch === 'number' && pitch !== 0 ? { pitch } : {}),
      };

  return fetch('https://texttospeech.googleapis.com/v1/text:synthesize', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': apiKey,
    },
    body: JSON.stringify({
      input: { text },
      voice: { languageCode, name: voiceName },
      audioConfig,
    }),
  });
}

/** 检测是否为孤立单字/单假名（如 "い"、"い。 い。"、"阿"），Chirp 3 HD 生成式模型对单字易吞音/静音，改用确定性音素级 Neural2/WaveNet 保证 100% 清晰发音 */
export function isIsolatedSingleChar(text: string): boolean {
  const segs = text
    .split(/[\s。！？!?.,、，·・]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  return segs.length > 0 && segs.every((seg) => Array.from(seg).length <= 1);
}

async function synthesizeGoogleCloud(
  text: string,
  requestedVoice: string,
  lang: TtsLang,
  requestedRate: number | undefined,
  requestedPitch: number | undefined,
  startMs: number,
): Promise<Response> {
  const apiKey = getGoogleTtsKey();
  const voiceName = GOOGLE_VOICES[lang].has(requestedVoice) ? requestedVoice : GOOGLE_DEFAULT_VOICE[lang];
  const languageCode = GOOGLE_LANG_CODE[lang];
  const defaultRate = lang === 'ja' ? 0.92 : lang === 'en' ? 0.92 : 0.95;
  const speakingRate =
    typeof requestedRate === 'number' && Number.isFinite(requestedRate)
      ? Math.max(0.75, Math.min(1.15, requestedRate))
      : defaultRate;
  const pitch =
    typeof requestedPitch === 'number' && Number.isFinite(requestedPitch) && requestedPitch !== 0
      ? Math.max(-6, Math.min(8, requestedPitch))
      : undefined;

  const isMalePersona =
    /-(Puck|Charon|Fenrir|Orus)$/i.test(voiceName) ||
    voiceName === 'cmn-CN-Wavenet-B' ||
    voiceName === 'cmn-CN-Wavenet-C' ||
    voiceName === 'ja-JP-Neural2-C' ||
    voiceName === 'ja-JP-Neural2-D' ||
    voiceName === 'en-US-Neural2-D';
  const deterministicVoice = isMalePersona ? GOOGLE_FALLBACK_VOICE_MALE[lang] : GOOGLE_FALLBACK_VOICE_FEMALE[lang];

  let usedVoice = voiceName;
  let usedFallback = false;

  // 单字/单假名发音训练直接使用音素级 Neural2/WaveNet，避免 Chirp 3 HD 吞音或输出静音
  if (usedVoice.includes('Chirp3-HD') && isIsolatedSingleChar(text)) {
    usedVoice = deterministicVoice;
  }

  let upstream = await callGoogleTtsApi(apiKey, text, languageCode, usedVoice, speakingRate, pitch);
  let mp3Buffer: Buffer | null = null;

  if (upstream.ok) {
    const data = (await upstream.json()) as { audioContent?: string };
    if (data.audioContent) {
      mp3Buffer = Buffer.from(data.audioContent, 'base64');
    }
  }

  // 若 Chirp 3: HD 出错或输出异常极短静音片段（< 1000 字节），按同性别无缝降级重试
  if (usedVoice.includes('Chirp3-HD') && (!upstream.ok || !mp3Buffer || mp3Buffer.length < 1000)) {
    if (!upstream.ok) {
      const errText = await upstream.text().catch(() => '');
      console.warn(`[api/tts google] ${usedVoice} HTTP ${upstream.status}, falling back:`, errText.slice(0, 240));
    } else {
      console.warn(`[api/tts google] ${usedVoice} returned tiny audio (${mp3Buffer?.length || 0}B), falling back`);
    }
    usedVoice = deterministicVoice;
    usedFallback = true;
    mp3Buffer = null;
    upstream = await callGoogleTtsApi(apiKey, text, languageCode, usedVoice, speakingRate, pitch);
    if (upstream.ok) {
      const data = (await upstream.json()) as { audioContent?: string };
      if (data.audioContent) {
        mp3Buffer = Buffer.from(data.audioContent, 'base64');
      }
    }
  }

  if (!upstream.ok) {
    const errText = await upstream.text().catch(() => '');
    console.error(`[api/tts google] HTTP ${upstream.status}:`, errText.slice(0, 300));
    metric('tts.request', 1, { provider: 'google', status: upstream.status === 429 ? 'rate_limited' : 'upstream_error' });
    return jsonResponse(
      { ok: false, provider: 'google', error: `Google Cloud TTS error (${upstream.status})` },
      upstream.status === 429 ? 429 : 502,
    );
  }

  if (!mp3Buffer || !mp3Buffer.length) {
    metric('tts.request', 1, { provider: 'google', status: 'empty_audio' });
    return jsonResponse({ ok: false, error: 'Empty audioContent' }, 502);
  }

  metric('tts.request', 1, { provider: 'google', status: 'ok', lang });
  metric('tts.duration_ms', Date.now() - startMs);

  return new Response(new Uint8Array(mp3Buffer), {
    status: 200,
    headers: {
      'Content-Type': 'audio/mpeg',
      'Cache-Control': usedFallback ? 'no-store' : 'private, max-age=86400',
      'X-Robots-Tag': 'noindex, nofollow',
      'X-TTS-Provider': 'google',
      'X-TTS-Voice': usedVoice,
      'X-TTS-Fallback': usedFallback ? '1' : '0',
    },
  });
}

async function synthesizeAzure(
  text: string,
  requestedVoice: string,
  lang: TtsLang,
  startMs: number,
): Promise<Response> {
  const cfg = getAzureConfig()!;
  const voice = AZURE_VOICES[lang].has(requestedVoice) ? requestedVoice : AZURE_DEFAULT_VOICE[lang];
  const ssml = buildAzureSsml(text, voice, lang);
  const endpoint = `https://${cfg.region}.tts.speech.microsoft.com/cognitiveservices/v1`;

  const upstream = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Ocp-Apim-Subscription-Key': cfg.key,
      'Content-Type': 'application/ssml+xml',
      'X-Microsoft-OutputFormat': 'audio-24khz-48kbitrate-mono-mp3',
      'User-Agent': 'happy-island',
    },
    body: ssml,
  });

  if (!upstream.ok) {
    const errText = await upstream.text().catch(() => '');
    console.error(`[api/tts azure] HTTP ${upstream.status}:`, errText.slice(0, 300));
    metric('tts.request', 1, { provider: 'azure', status: upstream.status === 429 ? 'rate_limited' : 'upstream_error' });
    return jsonResponse(
      { ok: false, provider: 'azure', error: `Azure TTS error (${upstream.status})` },
      upstream.status === 429 ? 429 : 502,
    );
  }

  const audioBytes = await upstream.arrayBuffer();
  metric('tts.request', 1, { provider: 'azure', status: 'ok', lang });
  metric('tts.duration_ms', Date.now() - startMs);

  return new Response(audioBytes, {
    status: 200,
    headers: {
      'Content-Type': 'audio/mpeg',
      'Cache-Control': 'private, max-age=86400',
      'X-Robots-Tag': 'noindex, nofollow',
    },
  });
}

async function synthesizeGemini(
  text: string,
  requestedVoice: string,
  lang: TtsLang,
  startMs: number,
): Promise<Response> {
  const apiKey = getGeminiKey();
  const voice = GEMINI_VOICES.has(requestedVoice) ? requestedVoice : 'Aoede';
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`;

  const upstream = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': apiKey,
    },
    body: JSON.stringify({
      contents: [{ parts: [{ text: buildGeminiPrompt(text, lang) }] }],
      generationConfig: {
        responseModalities: ['AUDIO'],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: voice },
          },
        },
      },
    }),
  });

  if (!upstream.ok) {
    const errText = await upstream.text().catch(() => '');
    console.error(`[api/tts gemini] HTTP ${upstream.status}:`, errText.slice(0, 300));
    metric('tts.request', 1, { provider: 'gemini', status: upstream.status === 429 ? 'rate_limited' : 'upstream_error' });
    return jsonResponse(
      { ok: false, provider: 'gemini', error: `Gemini TTS error (${upstream.status})` },
      upstream.status === 429 ? 429 : 502,
    );
  }

  const data = (await upstream.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ inlineData?: { data?: string; mimeType?: string } }> } }>;
  };
  const part = data.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data);
  const b64 = part?.inlineData?.data;
  const mimeType = part?.inlineData?.mimeType || 'audio/L16;rate=24000';
  if (!b64) {
    metric('tts.request', 1, { provider: 'gemini', status: 'empty_audio' });
    return jsonResponse({ ok: false, error: 'No audio returned' }, 502);
  }

  const rawBytes = Buffer.from(b64, 'base64');
  const isAlreadyContainer = /audio\/(wav|mpeg|mp3|ogg|mp4)/i.test(mimeType);
  const audioBuffer = isAlreadyContainer ? rawBytes : pcmToWav(rawBytes, parseSampleRate(mimeType));
  const outMime = isAlreadyContainer ? mimeType : 'audio/wav';

  metric('tts.request', 1, { provider: 'gemini', status: 'ok', lang });
  metric('tts.duration_ms', Date.now() - startMs);

  return new Response(new Uint8Array(audioBuffer), {
    status: 200,
    headers: {
      'Content-Type': outMime,
      'Cache-Control': 'private, max-age=86400',
      'X-Robots-Tag': 'noindex, nofollow',
    },
  });
}

export async function POST(request: Request): Promise<Response> {
  const startMs = Date.now();
  const provider = getActiveProvider();
  if (!provider) {
    metric('tts.request', 1, { status: 'unconfigured' });
    return jsonResponse({ ok: false, configured: false, error: 'No TTS provider configured' }, 503);
  }

  let body: { text?: string; voice?: string; lang?: string; rate?: number; pitch?: number };
  try {
    body = (await request.json()) as { text?: string; voice?: string; lang?: string; rate?: number; pitch?: number };
  } catch {
    return jsonResponse({ ok: false, error: 'Invalid JSON' }, 400);
  }

  const text = String(body.text || '').trim();
  if (!text) return jsonResponse({ ok: false, error: 'Empty text' }, 400);
  if (text.length > MAX_CHARS) return jsonResponse({ ok: false, error: `Text too long (max ${MAX_CHARS} chars)` }, 400);

  const lang: TtsLang = body.lang === 'ja' ? 'ja' : body.lang === 'en' ? 'en' : 'zh';
  const requestedVoice = String(body.voice || '');
  const requestedRate = typeof body.rate === 'number' ? body.rate : undefined;
  const requestedPitch = typeof body.pitch === 'number' ? body.pitch : undefined;

  try {
    if (provider === 'google') {
      return await synthesizeGoogleCloud(text, requestedVoice, lang, requestedRate, requestedPitch, startMs);
    }
    if (provider === 'azure') return await synthesizeAzure(text, requestedVoice, lang, startMs);
    return await synthesizeGemini(text, requestedVoice, lang, startMs);
  } catch (err) {
    console.error('[api/tts] failed:', err);
    metric('tts.request', 1, { provider, status: 'error' });
    return jsonResponse({ ok: false, error: 'TTS generation failed' }, 500);
  }
}
