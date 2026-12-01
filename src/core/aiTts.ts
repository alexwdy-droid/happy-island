import { getSpeechGen, registerSpeechStopper, registerUnlockHook, speakZh, stopAllSpeech } from './speech';

/**
 * Gemini 真人老师 AI 朗读客户端：
 * - 通过同域 /api/tts 中转（Key 绝不进浏览器、国内免代理可直连）
 * - 内存 + Cache API 双层缓存，同一句话反复点击 0 延迟、不重复消耗 API 额度
 * - 离线、未配置 GEMINI_API_KEY 或超时失败时，自动无感降级到本地分句朗读
 */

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
const CACHE_NAME = 'island-ai-tts-v1';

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
  if (serverConfigured !== null) return serverConfigured;
  if (!statusPromise) {
    statusPromise = fetch('/api/tts', { cache: 'no-store', credentials: 'same-origin' })
      .then((res) => (res.ok ? (res.json() as Promise<{ configured?: boolean }>) : { configured: false }))
      .then((data) => {
        serverConfigured = Boolean(data.configured);
        return serverConfigured;
      })
      .catch(() => {
        serverConfigured = false;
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

function showLoadingToast(): void {
  hideLoadingToast();
  const el = document.createElement('div');
  el.className = 'voice-tip';
  el.textContent = '🎙️ AI 语文老师正在准备朗读...';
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
  if (audioEl) {
    audioEl.onended = null;
    audioEl.onerror = null;
    try {
      audioEl.pause();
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

async function getOrFetchAudioUrl(text: string, voice: string, signal: AbortSignal): Promise<string | null> {
  const key = `${voice}:${text}`;
  const inMem = memBlobCache.get(key);
  if (inMem) return inMem;

  const cacheReqUrl = `/__tts_cache__/${encodeURIComponent(voice)}/${encodeURIComponent(text)}`;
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
    body: JSON.stringify({ text, voice }),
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

/**
 * 作文/长句优选朗读入口：
 * 1. 若已启用 AI 老师朗读且在线、文本在 450 字内 → 调用 Gemini TTS（带双层缓存）
 * 2. 否则或出错 → 自动无缝降级为本地智能分句朗读 speakZh
 */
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
  const key = `${voice}:${clean}`;

  void (async () => {
    const configured = await checkAiTtsConfigured();
    if (gen !== getSpeechGen()) return;
    if (!configured) {
      speakZh(clean, fallbackRate);
      return;
    }

    const ctrl = new AbortController();
    inflightAbort = ctrl;
    const isCached = memBlobCache.has(key);
    let toastTimer: number | null = null;
    if (!isCached) {
      toastTimer = window.setTimeout(() => {
        if (gen === getSpeechGen()) showLoadingToast();
      }, 280);
    }

    try {
      const url = await getOrFetchAudioUrl(clean, voice, ctrl.signal);
      if (toastTimer !== null) window.clearTimeout(toastTimer);
      hideLoadingToast();
      if (gen !== getSpeechGen()) return;
      if (!url) {
        speakZh(clean, fallbackRate);
        return;
      }

      const audio = ensureAudio();
      audio.onended = () => {
        audio.onended = null;
      };
      audio.onerror = () => {
        if (gen === getSpeechGen()) speakZh(clean, fallbackRate);
      };
      audio.src = url;
      const playPromise = audio.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          if (gen === getSpeechGen()) speakZh(clean, fallbackRate);
        });
      }
    } catch {
      if (toastTimer !== null) window.clearTimeout(toastTimer);
      hideLoadingToast();
      if (gen === getSpeechGen()) {
        speakZh(clean, fallbackRate);
      }
    } finally {
      if (inflightAbort === ctrl) inflightAbort = null;
    }
  })();
}
