import {
  getSpeechGen,
  registerSpeechStopper,
  registerUnlockHook,
  speakJaParts,
  speakZh,
  stopAllSpeech,
  type SpeechPart,
  type SpeechSeqOptions,
} from './speech';

/**
 * Gemini 真人老师 AI 朗读客户端（支持中文 & 日语）：
 * - 通过同域 /api/tts 中转（Key 绝不进浏览器、国内免代理可直连）
 * - 内存 + Cache API 双层缓存，同一句话/假名反复点击 0 延迟、不重复消耗 API 额度
 * - 离线、未配置 GEMINI_API_KEY 或超时失败时，自动无感降级到本地语音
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
let audioEl: HTMLAudioElement | null = null;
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
          // 瞬时网络波动不永久锁死 false，允许下次重试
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

function ensureAudio(): HTMLAudioElement {
  if (!audioEl) {
    audioEl = new Audio();
    audioEl.setAttribute('playsinline', '');
  }
  return audioEl;
}

let activePlayResolve: ((result: 'ended' | 'aborted' | 'error') => void) | null = null;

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
  if (activePlayResolve) {
    const resolve = activePlayResolve;
    activePlayResolve = null;
    resolve('aborted');
  }
  if (audioEl) {
    audioEl.onended = null;
    audioEl.onerror = null;
    try {
      audioEl.pause();
      audioEl.currentTime = 0;
    } catch {
      // ignore
    }
  }
}

function registerHooksOnce(): void {
  if (hooksRegistered) return;
  hooksRegistered = true;
  registerSpeechStopper(stopAiTts);
  registerUnlockHook(() => {
    try {
      ensureAudio();
    } catch {
      // ignore
    }
  });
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
    // ignore cache API errors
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

function playAudioUrl(url: string, gen: number): Promise<'ended' | 'aborted' | 'error'> {
  return new Promise((resolve) => {
    if (gen !== getSpeechGen()) {
      resolve('aborted');
      return;
    }
    // 播放 AI 音频前再次强制清空系统朗读队列，彻底杜绝双声叠加
    if ('speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
    if (activePlayResolve) {
      const prev = activePlayResolve;
      activePlayResolve = null;
      prev('aborted');
    }

    const audio = ensureAudio();
    const finish = (status: 'ended' | 'aborted' | 'error') => {
      if (activePlayResolve === finish) activePlayResolve = null;
      audio.onended = null;
      audio.onerror = null;
      resolve(status);
    };
    activePlayResolve = finish;

    audio.onended = () => finish('ended');
    audio.onerror = () => finish(gen !== getSpeechGen() ? 'aborted' : 'error');
    audio.src = url;
    const p = audio.play();
    if (p && typeof p.catch === 'function') {
      p.catch((err: unknown) => {
        const name = (err as { name?: string } | null)?.name;
        if (name === 'AbortError' || gen !== getSpeechGen()) {
          finish('aborted');
        } else {
          finish('error');
        }
      });
    }
  });
}

/** 作文/长句优选中文朗读（优先 Gemini AI 老师，失败自动降级本地 speakZh） */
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
      }, 280);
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
      const status = await playAudioUrl(url, gen);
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

/** 日语分段朗读（优先 Gemini 东京标准日语，带假名/例词本地永久缓存与步骤高亮回调，失败自动降级本地 speakJaParts） */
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
  const defaultGap = opts.gapMs !== undefined ? opts.gapMs : 260;

  void (async () => {
    const configured = await checkAiTtsConfigured();
    if (gen !== getSpeechGen()) return;
    if (!configured) {
      speakJaParts(parts, rate, tried, gen, opts);
      return;
    }

    const ctrl = new AbortController();
    inflightAbort = ctrl;

    try {
      for (let i = 0; i < parts.length; i++) {
        if (gen !== getSpeechGen()) return;
        const item = parts[i];
        const text = (typeof item === 'string' ? item : item.text).trim();
        if (!text) continue;
        const itemGap = typeof item === 'object' && item.gap !== undefined ? item.gap : defaultGap;
        const key = `ja:${voice}:${text}`;

        let toastTimer: number | null = null;
        if (!memBlobCache.has(key)) {
          toastTimer = window.setTimeout(() => {
            if (gen === getSpeechGen()) showLoadingToast('ja');
          }, 280);
        }

        const url = await getOrFetchAudioUrl(text, voice, 'ja', ctrl.signal);
        if (toastTimer !== null) window.clearTimeout(toastTimer);
        hideLoadingToast();
        if (gen !== getSpeechGen()) return;
        if (!url) {
          speakJaParts(parts.slice(i), rate, tried, gen, opts);
          return;
        }

        opts.onStep?.(i, item);
        const status = await playAudioUrl(url, gen);
        if (status === 'aborted' || gen !== getSpeechGen()) return;
        if (status === 'error') {
          speakJaParts(parts.slice(i), rate, tried, gen, opts);
          return;
        }
        if (i < parts.length - 1 && itemGap > 0) {
          await new Promise((r) => window.setTimeout(r, itemGap));
        }
      }
      if (gen === getSpeechGen()) opts.onDone?.();
    } catch (err) {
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
