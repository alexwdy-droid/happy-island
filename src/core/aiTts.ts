import {
  getSpeechGen,
  registerSpeechStopper,
  showVoiceTip,
  speakJaParts,
  speakZh,
  stopAllSpeech,
  type SpeechPart,
  type SpeechSeqOptions,
} from './speech';

/**
 * 云端真人 AI 朗读客户端（优先微软 Azure Neural 语音，兼容 Gemini）：
 * - 每次播放独立 Audio 实例 + 全局 speechGen 单声道互斥，零竞态、零串音
 * - 内存 + Cache API 双层缓存，同一句/假名二次点击 0 延迟秒播且零消耗
 * - 遇到 429 限流或异常时清晰提示并平滑降级本地朗读，绝不哑火
 */

export type AiTtsLang = 'zh' | 'ja' | 'en';
export type AiTtsProvider = 'google' | 'azure' | 'gemini' | null;

export interface AiVoiceOption {
  id: string;
  label: string;
}

const GOOGLE_VOICE_OPTIONS: Record<'zh' | 'ja', AiVoiceOption[]> = {
  zh: [
    { id: 'cmn-CN-Wavenet-A', label: 'Google 温柔女老师 (A)' },
    { id: 'cmn-CN-Wavenet-D', label: 'Google 清晰女声 (D)' },
    { id: 'cmn-CN-Wavenet-B', label: 'Google 稳重男老师 (B)' },
    { id: 'cmn-CN-Wavenet-C', label: 'Google 阳光男老师 (C)' },
  ],
  ja: [
    { id: 'ja-JP-Neural2-B', label: 'Google 温柔女老师 (Neural2-B)' },
    { id: 'ja-JP-Wavenet-A', label: 'Google 清晰女声 (Wavenet-A)' },
    { id: 'ja-JP-Neural2-C', label: 'Google 阳光男老师 (Neural2-C)' },
    { id: 'ja-JP-Neural2-D', label: 'Google 稳重男老师 (Neural2-D)' },
  ],
};

const AZURE_VOICE_OPTIONS: Record<'zh' | 'ja', AiVoiceOption[]> = {
  zh: [
    { id: 'zh-CN-XiaoxiaoNeural', label: '晓晓 · 温柔女老师' },
    { id: 'zh-CN-XiaoyiNeural', label: '晓伊 · 活泼小姐姐' },
    { id: 'zh-CN-YunxiNeural', label: '云希 · 阳光男老师' },
    { id: 'zh-CN-YunyangNeural', label: '云扬 · 标准播音腔' },
  ],
  ja: [
    { id: 'ja-JP-NanamiNeural', label: '七海 (Nanami) · 温柔女老师' },
    { id: 'ja-JP-MayuNeural', label: '真由 (Mayu) · 活泼清晰' },
    { id: 'ja-JP-KeitaNeural', label: '圭太 (Keita) · 阳光男老师' },
  ],
};

const GEMINI_VOICE_OPTIONS: AiVoiceOption[] = [
  { id: 'Aoede', label: '温柔女老师 (Aoede)' },
  { id: 'Kore', label: '清晰播音员 (Kore)' },
  { id: 'Leda', label: '活泼姐姐 (Leda)' },
  { id: 'Puck', label: '阳光男老师 (Puck)' },
];

export interface TtsStatus {
  configured: boolean;
  provider: AiTtsProvider;
}

const ENABLED_KEY = 'hi-ai-tts-on';
const CACHE_NAME = 'island-ai-tts-v3';

let cachedStatus: TtsStatus | null = null;
let statusPromise: Promise<TtsStatus> | null = null;
let activeAudio: HTMLAudioElement | null = null;
let inflightAbort: AbortController | null = null;
let hooksRegistered = false;
const memBlobCache = new Map<string, string>();
let loadingToastEl: HTMLDivElement | null = null;

function isLocalDev(): boolean {
  return window.location.hostname === '127.0.0.1' || window.location.hostname === 'localhost';
}

export function getAiVoiceOptions(provider: AiTtsProvider, lang: 'zh' | 'ja'): AiVoiceOption[] {
  if (provider === 'google') return GOOGLE_VOICE_OPTIONS[lang];
  if (provider === 'azure') return AZURE_VOICE_OPTIONS[lang];
  return GEMINI_VOICE_OPTIONS;
}

export function isAiTtsEnabled(): boolean {
  try {
    const v = window.localStorage.getItem(ENABLED_KEY);
    return v === null ? true : v === '1';
  } catch {
    return true;
  }
}

export function setAiTtsEnabled(on: boolean): void {
  try {
    window.localStorage.setItem(ENABLED_KEY, on ? '1' : '0');
  } catch {
    // ignore
  }
}

function voicePrefKey(provider: AiTtsProvider, lang: 'zh' | 'ja'): string {
  return `hi-ai-voice-${provider || 'default'}-${lang}`;
}

export function getAiVoice(provider: AiTtsProvider, lang: 'zh' | 'ja'): string {
  const opts = getAiVoiceOptions(provider, lang);
  try {
    const v = window.localStorage.getItem(voicePrefKey(provider, lang));
    if (v && opts.some((x) => x.id === v)) return v;
  } catch {
    // ignore
  }
  return opts[0].id;
}

export function setAiVoice(provider: AiTtsProvider, lang: 'zh' | 'ja', voice: string): void {
  try {
    window.localStorage.setItem(voicePrefKey(provider, lang), voice);
  } catch {
    // ignore
  }
}

export async function getAiTtsStatus(): Promise<TtsStatus> {
  if (isLocalDev()) return { configured: false, provider: null };
  if (cachedStatus?.configured) return cachedStatus;
  if (!statusPromise) {
    statusPromise = fetch('/api/tts', { cache: 'no-store', credentials: 'same-origin' })
      .then((res) => (res.ok ? (res.json() as Promise<{ configured?: boolean; provider?: AiTtsProvider }>) : null))
      .then((data) => {
        if (!data) {
          statusPromise = null;
          return { configured: false, provider: null };
        }
        const st: TtsStatus = {
          configured: Boolean(data.configured),
          provider: data.provider || null,
        };
        if (st.configured) cachedStatus = st;
        else statusPromise = null;
        return st;
      })
      .catch(() => {
        statusPromise = null;
        return { configured: false, provider: null };
      });
  }
  return statusPromise;
}

function hideLoadingToast(): void {
  if (loadingToastEl) {
    loadingToastEl.remove();
    loadingToastEl = null;
  }
}

function showLoadingToast(lang: AiTtsLang): void {
  hideLoadingToast();
  const el = document.createElement('div');
  el.className = 'voice-tip';
  el.textContent = lang === 'ja' ? '🎙️ AI 日语老师正在准备发音...' : '🎙️ AI 语文老师正在准备朗读...';
  document.body.appendChild(el);
  loadingToastEl = el;
}

export function stopAiTts(): void {
  hideLoadingToast();
  if (inflightAbort) {
    try {
      inflightAbort.abort();
    } catch {
      // ignore
    }
    inflightAbort = null;
  }
  if (activeAudio) {
    const a = activeAudio;
    activeAudio = null;
    a.onended = null;
    a.onerror = null;
    try {
      a.pause();
      a.currentTime = 0;
    } catch {
      // ignore
    }
  }
}

function registerHooksOnce(): void {
  if (hooksRegistered) return;
  hooksRegistered = true;
  registerSpeechStopper(stopAiTts);
}

type FetchAudioRes = { ok: true; url: string } | { ok: false; status: number };

async function getOrFetchAudioUrl(
  text: string,
  voice: string,
  lang: AiTtsLang,
  provider: AiTtsProvider,
  signal: AbortSignal,
): Promise<FetchAudioRes> {
  const key = `${provider}:${lang}:${voice}:${text}`;
  const inMem = memBlobCache.get(key);
  if (inMem) return { ok: true, url: inMem };

  const cacheReqUrl = `/__tts_cache__/${encodeURIComponent(provider || 'ai')}/${encodeURIComponent(lang)}/${encodeURIComponent(voice)}/${encodeURIComponent(text)}`;
  try {
    if ('caches' in window) {
      const cache = await window.caches.open(CACHE_NAME);
      const hit = await cache.match(cacheReqUrl);
      if (hit) {
        const blob = await hit.blob();
        const url = URL.createObjectURL(blob);
        memBlobCache.set(key, url);
        return { ok: true, url };
      }
    }
  } catch {
    // ignore
  }

  const res = await fetch('/api/tts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin',
    signal,
    body: JSON.stringify({ text, voice, lang }),
  });

  if (!res.ok) return { ok: false, status: res.status };
  const blob = await res.blob();
  if (!blob.size) return { ok: false, status: 502 };

  try {
    if ('caches' in window) {
      const cache = await window.caches.open(CACHE_NAME);
      await cache.put(cacheReqUrl, new Response(blob, { headers: { 'Content-Type': blob.type || 'audio/mpeg' } }));
    }
  } catch {
    // ignore
  }

  const objUrl = URL.createObjectURL(blob);
  memBlobCache.set(key, objUrl);
  return { ok: true, url: objUrl };
}

function playFreshAudio(url: string, gen: number): Promise<'ended' | 'aborted' | 'error'> {
  return new Promise((resolve) => {
    if (gen !== getSpeechGen()) {
      resolve('aborted');
      return;
    }
    if ('speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
    if (activeAudio) {
      const old = activeAudio;
      activeAudio = null;
      old.onended = null;
      old.onerror = null;
      try {
        old.pause();
      } catch {
        // ignore
      }
    }

    const audio = new Audio(url);
    audio.setAttribute('playsinline', '');
    activeAudio = audio;

    let settled = false;
    const done = (status: 'ended' | 'aborted' | 'error') => {
      if (settled) return;
      settled = true;
      if (activeAudio === audio) activeAudio = null;
      audio.onended = null;
      audio.onerror = null;
      resolve(status);
    };

    audio.onended = () => done('ended');
    audio.onerror = () => done(gen !== getSpeechGen() ? 'aborted' : 'error');

    const p = audio.play();
    if (p && typeof p.catch === 'function') {
      p.catch((err: unknown) => {
        const name = (err as { name?: string } | null)?.name;
        if (name === 'AbortError' || gen !== getSpeechGen()) done('aborted');
        else done('error');
      });
    }
  });
}

/** 作文/长句优选中文朗读 */
export function speakRichZh(text: string, fallbackRate = 0.94): void {
  const clean = String(text || '').trim();
  if (!clean) return;
  registerHooksOnce();

  if (!isAiTtsEnabled() || isLocalDev() || !navigator.onLine || clean.length > 500) {
    speakZh(clean, fallbackRate);
    return;
  }

  stopAllSpeech();
  const gen = getSpeechGen();

  void (async () => {
    const st = await getAiTtsStatus();
    if (gen !== getSpeechGen()) return;
    if (!st.configured) {
      speakZh(clean, fallbackRate);
      return;
    }

    const voice = getAiVoice(st.provider, 'zh');
    const key = `${st.provider}:zh:${voice}:${clean}`;
    const ctrl = new AbortController();
    inflightAbort = ctrl;
    let toastTimer: number | null = null;
    if (!memBlobCache.has(key)) {
      toastTimer = window.setTimeout(() => {
        if (gen === getSpeechGen()) showLoadingToast('zh');
      }, 320);
    }

    try {
      const res = await getOrFetchAudioUrl(clean, voice, 'zh', st.provider, ctrl.signal);
      if (toastTimer !== null) window.clearTimeout(toastTimer);
      hideLoadingToast();
      if (gen !== getSpeechGen()) return;
      if (!res.ok) {
        if (res.status === 429) {
          showVoiceTip('⚠️ AI 语音今日/本分钟配额已满，已自动切换本地朗读', 'ai-429');
        }
        speakZh(clean, fallbackRate);
        return;
      }
      const status = await playFreshAudio(res.url, gen);
      if (status === 'error' && gen === getSpeechGen()) {
        speakZh(clean, fallbackRate);
      }
    } catch (err) {
      if (toastTimer !== null) window.clearTimeout(toastTimer);
      hideLoadingToast();
      const name = (err as { name?: string } | null)?.name;
      if (name !== 'AbortError' && gen === getSpeechGen()) speakZh(clean, fallbackRate);
    } finally {
      if (inflightAbort === ctrl) inflightAbort = null;
    }
  })();
}

/** 日语朗读（合并为单次云端请求，Azure 秒出声且带缓存） */
export function speakRichJaParts(
  parts: Array<string | SpeechPart>,
  rate?: number,
  tried?: boolean,
  prevGen?: number,
  opts: SpeechSeqOptions = {},
): void {
  if (!parts || !parts.length) return;
  registerHooksOnce();

  if (!isAiTtsEnabled() || isLocalDev() || !navigator.onLine) {
    speakJaParts(parts, rate, tried, prevGen, opts);
    return;
  }

  stopAllSpeech();
  const gen = getSpeechGen();

  const rawTexts = parts
    .map((item) => (typeof item === 'string' ? item : item.text).trim())
    .filter(Boolean);
  if (!rawTexts.length) return;
  const combined = rawTexts.map((t) => (/[。！？!?]$/.test(t) ? t : `${t}。`)).join(' ');

  void (async () => {
    const st = await getAiTtsStatus();
    if (gen !== getSpeechGen()) return;
    if (!st.configured) {
      speakJaParts(parts, rate, tried, gen, opts);
      return;
    }

    const voice = getAiVoice(st.provider, 'ja');
    const key = `${st.provider}:ja:${voice}:${combined}`;
    const ctrl = new AbortController();
    inflightAbort = ctrl;
    let toastTimer: number | null = null;
    if (!memBlobCache.has(key)) {
      toastTimer = window.setTimeout(() => {
        if (gen === getSpeechGen()) showLoadingToast('ja');
      }, 320);
    }

    try {
      const res = await getOrFetchAudioUrl(combined, voice, 'ja', st.provider, ctrl.signal);
      if (toastTimer !== null) window.clearTimeout(toastTimer);
      hideLoadingToast();
      if (gen !== getSpeechGen()) return;
      if (!res.ok) {
        if (res.status === 429) {
          showVoiceTip('⚠️ AI 语音今日/本分钟配额已满，已自动切换本地朗读', 'ai-429');
        }
        speakJaParts(parts, rate, tried, gen, opts);
        return;
      }

      opts.onStep?.(0, parts[0]);
      const status = await playFreshAudio(res.url, gen);
      if (status === 'ended' && gen === getSpeechGen()) {
        opts.onDone?.();
      } else if (status === 'error' && gen === getSpeechGen()) {
        speakJaParts(parts, rate, tried, gen, opts);
      }
    } catch (err) {
      if (toastTimer !== null) window.clearTimeout(toastTimer);
      hideLoadingToast();
      const name = (err as { name?: string } | null)?.name;
      if (name !== 'AbortError' && gen === getSpeechGen()) speakJaParts(parts, rate, tried, gen, opts);
    } finally {
      if (inflightAbort === ctrl) inflightAbort = null;
    }
  })();
}
