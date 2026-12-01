import {
  getSpeechGen,
  registerSpeechStopper,
  speakJaParts,
  speakZh,
  stopAllSpeech,
  type SpeechPart,
  type SpeechSeqOptions,
} from './speech';

/**
 * Gemini 真人老师 AI 朗读客户端（支持中文 & 日语）：
 * - 每次播放独立 Audio 实例 + 全局 speechGen 单声道互斥，零竞态、零串音
 * - 内存 + Cache API 双层缓存，同一句/假名二次点击 0 延迟秒播
 * - 仅在请求确实失败（429/5xx/离线）且未被新点击打断时，才平滑回退到本地朗读，保证绝不哑火
 */

export type AiTtsLang = 'zh' | 'ja' | 'en';

export interface AiVoiceOption {
  id: string;
  label: string;
}

export const AI_VOICE_OPTIONS: AiVoiceOption[] = [
  { id: 'Aoede', label: '温柔女老师 (Aoede)' },
  { id: 'Kore', label: '清晰播音员 (Kore)' },
  { id: 'Leda', label: '活泼姐姐 (Leda)' },
  { id: 'Puck', label: '阳光男老师 (Puck)' },
];

const ENABLED_KEY = 'hi-ai-tts-on';
const VOICE_KEY = 'hi-ai-tts-voice';
const CACHE_NAME = 'island-ai-tts-v2';

let serverConfigured: boolean | null = null;
let statusPromise: Promise<boolean> | null = null;
let activeAudio: HTMLAudioElement | null = null;
let inflightAbort: AbortController | null = null;
let hooksRegistered = false;
const memBlobCache = new Map<string, string>();
let loadingToastEl: HTMLDivElement | null = null;

function isLocalDev(): boolean {
  return window.location.hostname === '127.0.0.1' || window.location.hostname === 'localhost';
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

export function getAiVoice(): string {
  try {
    const v = window.localStorage.getItem(VOICE_KEY);
    if (v && AI_VOICE_OPTIONS.some((x) => x.id === v)) return v;
  } catch {
    // ignore
  }
  return 'Aoede';
}

export function setAiVoice(voice: string): void {
  try {
    window.localStorage.setItem(VOICE_KEY, voice);
  } catch {
    // ignore
  }
}

export async function checkAiTtsConfigured(): Promise<boolean> {
  if (isLocalDev()) return false;
  if (serverConfigured === true) return true;
  if (!statusPromise) {
    statusPromise = fetch('/api/tts', { cache: 'no-store', credentials: 'same-origin' })
      .then((res) => (res.ok ? (res.json() as Promise<{ configured?: boolean }>) : null))
      .then((data) => {
        if (!data) {
          statusPromise = null;
          return false;
        }
        serverConfigured = Boolean(data.configured);
        if (!serverConfigured) statusPromise = null;
        return serverConfigured;
      })
      .catch(() => {
        statusPromise = null;
        return false;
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

async function getOrFetchAudioUrl(
  text: string,
  voice: string,
  lang: AiTtsLang,
  signal: AbortSignal,
): Promise<string | null> {
  const key = `${lang}:${voice}:${text}`;
  const inMem = memBlobCache.get(key);
  if (inMem) return inMem;

  const cacheReqUrl = `/__tts_cache__/${encodeURIComponent(lang)}/${encodeURIComponent(voice)}/${encodeURIComponent(text)}`;
  try {
    if ('caches' in window) {
      const cache = await window.caches.open(CACHE_NAME);
      const hit = await cache.match(cacheReqUrl);
      if (hit) {
        const blob = await hit.blob();
        const url = URL.createObjectURL(blob);
        memBlobCache.set(key, url);
        return url;
      }
    }
  } catch {
    // ignore cache errors
  }

  const res = await fetch('/api/tts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin',
    signal,
    body: JSON.stringify({ text, voice, lang }),
  });

  if (!res.ok) return null;
  const blob = await res.blob();
  if (!blob.size) return null;

  try {
    if ('caches' in window) {
      const cache = await window.caches.open(CACHE_NAME);
      await cache.put(cacheReqUrl, new Response(blob, { headers: { 'Content-Type': blob.type || 'audio/wav' } }));
    }
  } catch {
    // ignore
  }

  const objUrl = URL.createObjectURL(blob);
  memBlobCache.set(key, objUrl);
  return objUrl;
}

function playFreshAudio(url: string, gen: number): Promise<'ended' | 'aborted' | 'error'> {
  return new Promise((resolve) => {
    if (gen !== getSpeechGen()) {
      resolve('aborted');
      return;
    }
    // 播放前清空系统语音，确保绝对单声道
    if ('speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
    // 先停掉旧 Audio 实例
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
        if (name === 'AbortError' || gen !== getSpeechGen()) {
          done('aborted');
        } else {
          done('error');
        }
      });
    }
  });
}

/** 作文/长句优选中文朗读 */
export function speakRichZh(text: string, fallbackRate = 0.94): void {
  const clean = String(text || '').trim();
  if (!clean) return;
  registerHooksOnce();

  if (!isAiTtsEnabled() || isLocalDev() || !navigator.onLine || clean.length > 450) {
    speakZh(clean, fallbackRate);
    return;
  }

  stopAllSpeech();
  const gen = getSpeechGen();
  const voice = getAiVoice();
  const key = `zh:${voice}:${clean}`;

  void (async () => {
    const configured = await checkAiTtsConfigured();
    if (gen !== getSpeechGen()) return;
    if (!configured) {
      speakZh(clean, fallbackRate);
      return;
    }

    const ctrl = new AbortController();
    inflightAbort = ctrl;
    let toastTimer: number | null = null;
    if (!memBlobCache.has(key)) {
      toastTimer = window.setTimeout(() => {
        if (gen === getSpeechGen()) showLoadingToast('zh');
      }, 240);
    }

    try {
      const url = await getOrFetchAudioUrl(clean, voice, 'zh', ctrl.signal);
      if (toastTimer !== null) window.clearTimeout(toastTimer);
      hideLoadingToast();
      if (gen !== getSpeechGen()) return;
      if (!url) {
        speakZh(clean, fallbackRate);
        return;
      }
      const status = await playFreshAudio(url, gen);
      if (status === 'error' && gen === getSpeechGen()) {
        speakZh(clean, fallbackRate);
      }
    } catch (err) {
      if (toastTimer !== null) window.clearTimeout(toastTimer);
      hideLoadingToast();
      const name = (err as { name?: string } | null)?.name;
      if (name !== 'AbortError' && gen === getSpeechGen()) {
        speakZh(clean, fallbackRate);
      }
    } finally {
      if (inflightAbort === ctrl) inflightAbort = null;
    }
  })();
}

/** 日语朗读（多段合并为单次 Gemini 请求，播放干净流畅） */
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
  const voice = getAiVoice();

  const rawTexts = parts
    .map((item) => (typeof item === 'string' ? item : item.text).trim())
    .filter(Boolean);
  if (!rawTexts.length) return;
  const combined = rawTexts.map((t) => (/[。！？!?]$/.test(t) ? t : `${t}。`)).join(' ');
  const key = `ja:${voice}:${combined}`;

  void (async () => {
    const configured = await checkAiTtsConfigured();
    if (gen !== getSpeechGen()) return;
    if (!configured) {
      speakJaParts(parts, rate, tried, gen, opts);
      return;
    }

    const ctrl = new AbortController();
    inflightAbort = ctrl;
    let toastTimer: number | null = null;
    if (!memBlobCache.has(key)) {
      toastTimer = window.setTimeout(() => {
        if (gen === getSpeechGen()) showLoadingToast('ja');
      }, 240);
    }

    try {
      const url = await getOrFetchAudioUrl(combined, voice, 'ja', ctrl.signal);
      if (toastTimer !== null) window.clearTimeout(toastTimer);
      hideLoadingToast();
      if (gen !== getSpeechGen()) return;
      if (!url) {
        speakJaParts(parts, rate, tried, gen, opts);
        return;
      }

      opts.onStep?.(0, parts[0]);
      const status = await playFreshAudio(url, gen);
      if (status === 'ended' && gen === getSpeechGen()) {
        opts.onDone?.();
      } else if (status === 'error' && gen === getSpeechGen()) {
        speakJaParts(parts, rate, tried, gen, opts);
      }
    } catch (err) {
      if (toastTimer !== null) window.clearTimeout(toastTimer);
      hideLoadingToast();
      const name = (err as { name?: string } | null)?.name;
      if (name !== 'AbortError' && gen === getSpeechGen()) {
        speakJaParts(parts, rate, tried, gen, opts);
      }
    } finally {
      if (inflightAbort === ctrl) inflightAbort = null;
    }
  })();
}
