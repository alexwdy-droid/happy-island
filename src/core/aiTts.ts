import {
  getSpeechGen,
  registerSpeechStopper,
  registerUnlockHook,
  showVoiceTip,
  speakJaParts,
  speakZh,
  stopAllSpeech,
  type SpeechPart,
  type SpeechSeqOptions,
} from './speech';

/**
 * Gemini 真人老师 AI 朗读客户端（支持中文 & 日语）：
 * - 同步手势预热 audioEl，彻底解决首次点击等待期间 NotAllowedError 误回退旧声音
 * - 日语多段合并单次请求，大幅提速并避免触发 Gemini 免费版频率限制
 * - 开启 AI 朗读模式时，严禁静默混出旧系统语音；仅在离线/未配 Key/用户关闭 AI 开关时走本地语音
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

// 极短 1 样本静音 WAV（用于点击瞬间同步解锁 Safari / Chrome 异步音频播放权限）
const SILENT_WAV_DATA_URI =
  'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';

let serverConfigured: boolean | null = null;
let statusPromise: Promise<boolean> | null = null;
let audioEl: HTMLAudioElement | null = null;
let audioPrimed = false;
let inflightAbort: AbortController | null = null;
let hooksRegistered = false;
const memBlobCache = new Map<string, string>();
let loadingToastEl: HTMLDivElement | null = null;
let activePlayResolve: ((result: 'ended' | 'aborted' | 'error') => void) | null = null;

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

function showEphemeralTip(msg: string): void {
  const el = document.createElement('div');
  el.className = 'voice-tip';
  el.textContent = msg;
  document.body.appendChild(el);
  window.setTimeout(() => el.remove(), 3200);
}

function ensureAudio(): HTMLAudioElement {
  if (!audioEl) {
    audioEl = new Audio();
    audioEl.setAttribute('playsinline', '');
  }
  return audioEl;
}

/** 必须在用户点击同步调用栈内触发一次静音播放，解锁 iOS/Safari/Chrome 异步 audio.play() */
function primeAudioElement(): void {
  if (audioPrimed) return;
  try {
    const audio = ensureAudio();
    audio.muted = true;
    audio.src = SILENT_WAV_DATA_URI;
    const p = audio.play();
    if (p && typeof p.then === 'function') {
      p.then(() => {
        audio.pause();
        audio.muted = false;
        audioPrimed = true;
      }).catch(() => {
        audio.muted = false;
      });
    } else {
      audio.muted = false;
      audioPrimed = true;
    }
  } catch {
    // ignore
  }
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
    primeAudioElement();
  });
}

type FetchAudioResult =
  | { ok: true; url: string }
  | { ok: false; reason: 'unconfigured' | 'rate_limited' | 'error' };

async function getOrFetchAudioUrl(
  text: string,
  voice: string,
  lang: AiTtsLang,
  signal: AbortSignal,
): Promise<FetchAudioResult> {
  const key = `${lang}:${voice}:${text}`;
  const inMem = memBlobCache.get(key);
  if (inMem) return { ok: true, url: inMem };

  const cacheReqUrl = `/__tts_cache__/${encodeURIComponent(lang)}/${encodeURIComponent(voice)}/${encodeURIComponent(text)}`;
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
    // ignore cache API errors
  }

  const res = await fetch('/api/tts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin',
    signal,
    body: JSON.stringify({ text, voice, lang }),
  });

  if (res.status === 503) return { ok: false, reason: 'unconfigured' };
  if (res.status === 429) return { ok: false, reason: 'rate_limited' };
  if (!res.ok) return { ok: false, reason: 'error' };

  const blob = await res.blob();
  if (!blob.size) return { ok: false, reason: 'error' };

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
  return { ok: true, url: objUrl };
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
    audio.muted = false;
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

function handleAiFailure(reason: 'unconfigured' | 'rate_limited' | 'error', fallback: () => void): void {
  if (reason === 'unconfigured') {
    fallback();
    return;
  }
  if (reason === 'rate_limited') {
    showEphemeralTip('⏳ 免费版 AI 语音点太快啦，请稍等几秒再听（或关闭顶部 AI 开关用本地语音）');
    return;
  }
  showVoiceTip('⚠️ AI 语音暂时繁忙，请稍后再试（或点击顶部按钮切换本地语音）', 'ai-tts-busy');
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
  primeAudioElement();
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
      }, 220);
    }

    try {
      const result = await getOrFetchAudioUrl(clean, voice, 'zh', ctrl.signal);
      if (toastTimer !== null) window.clearTimeout(toastTimer);
      hideLoadingToast();
      if (gen !== getSpeechGen()) return;
      if (!result.ok) {
        handleAiFailure(result.reason, () => speakZh(clean, fallbackRate));
        return;
      }
      const status = await playAudioUrl(result.url, gen);
      if (status === 'error' && gen === getSpeechGen()) {
        showEphemeralTip('🔊 请再点一次播放 AI 语音');
      }
    } catch (err) {
      if (toastTimer !== null) window.clearTimeout(toastTimer);
      hideLoadingToast();
      const name = (err as { name?: string } | null)?.name;
      if (name !== 'AbortError' && gen === getSpeechGen()) {
        handleAiFailure('error', () => speakZh(clean, fallbackRate));
      }
    } finally {
      if (inflightAbort === ctrl) inflightAbort = null;
    }
  })();
}

/**
 * 日语朗读（优先 Gemini 东京标准日语）：
 * - 将多段词句（如 ['あ', 'あ', 'あめ']）合并为单次 /api/tts 请求，响应提速 3 倍且不触发限流
 * - 绝不在 AI 模式下静默混出旧系统语音
 */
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
  primeAudioElement();
  const gen = getSpeechGen();
  const voice = getAiVoice();

  // 合并成一条自然带停顿的日语文本，一次请求完成（大幅提速、不混音、不限流）
  const rawTexts = parts
    .map((item) => (typeof item === 'string' ? item : item.text).trim())
    .filter(Boolean);
  if (!rawTexts.length) return;
  const combined = rawTexts
    .map((t) => (/[。！？!?]$/.test(t) ? t : `${t}。`))
    .join(' ');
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
      }, 220);
    }

    try {
      const result = await getOrFetchAudioUrl(combined, voice, 'ja', ctrl.signal);
      if (toastTimer !== null) window.clearTimeout(toastTimer);
      hideLoadingToast();
      if (gen !== getSpeechGen()) return;
      if (!result.ok) {
        handleAiFailure(result.reason, () => speakJaParts(parts, rate, tried, gen, opts));
        return;
      }

      opts.onStep?.(0, parts[0]);
      const status = await playAudioUrl(result.url, gen);
      if (status === 'ended' && gen === getSpeechGen()) {
        opts.onDone?.();
      } else if (status === 'error' && gen === getSpeechGen()) {
        showEphemeralTip('🔊 请再点一次播放 AI 日语语音');
      }
    } catch (err) {
      if (toastTimer !== null) window.clearTimeout(toastTimer);
      hideLoadingToast();
      const name = (err as { name?: string } | null)?.name;
      if (name !== 'AbortError' && gen === getSpeechGen()) {
        handleAiFailure('error', () => speakJaParts(parts, rate, tried, gen, opts));
      }
    } finally {
      if (inflightAbort === ctrl) inflightAbort = null;
    }
  })();
}
