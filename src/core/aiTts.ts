import {
  getSpeechGen,
  registerCloudTtsBridge,
  registerSpeechStopper,
  registerUnlockHook,
  showVoiceTip,
  speakJaPartsLocal,
  speakSeqLocal,
  speakZhLocal,
  speakZhSeqLocal,
  stopAllSpeech,
  type SpeechPart,
  type SpeechSeqOptions,
} from './speech';

/**
 * 全站统一云端神经网络朗读引擎（优先 Google Cloud TTS / 微软 Azure，兼容 Gemini）：
 * - 统一接管全站 8 个学习岛的中文 / 美式英语 / 东京日语朗读，确保手机/iPad/电脑发音 100% 一致
 * - 内存 + Cache API 双层永久缓存，相同字词/假名/句子仅调一次 API，后续 0 延迟秒播且零消耗
 * - 启动时预热服务状态，消除首次点击探测延迟；断网或异常时自动平滑回退到本地语音
 */

export type AiTtsLang = 'zh' | 'ja' | 'en';
export type AiTtsProvider = 'google' | 'azure' | 'gemini' | null;

export interface AiVoiceOption {
  id: string;
  label: string;
}

export interface AiVoiceOverride {
  voices: Record<AiTtsLang, string>;
  pitch?: number;
}

const GOOGLE_VOICE_OPTIONS: Record<AiTtsLang, AiVoiceOption[]> = {
  zh: [
    { id: 'cmn-CN-Chirp3-HD-Aoede', label: '✨ 温柔女老师 (Aoede · 三语同声)' },
    { id: 'cmn-CN-Chirp3-HD-Leda', label: '✨ 活泼小姐姐 (Leda · 三语同声)' },
    { id: 'cmn-CN-Chirp3-HD-Kore', label: '✨ 清晰女老师 (Kore · 三语同声)' },
    { id: 'cmn-CN-Chirp3-HD-Puck', label: '✨ 阳光男老师 (Puck · 三语同声)' },
    { id: 'cmn-CN-Wavenet-A', label: '经典 WaveNet 女声 (A)' },
    { id: 'cmn-CN-Wavenet-B', label: '经典 WaveNet 男声 (B)' },
  ],
  ja: [
    { id: 'ja-JP-Chirp3-HD-Aoede', label: '✨ 温柔女老师 (Aoede · 三语同声)' },
    { id: 'ja-JP-Chirp3-HD-Leda', label: '✨ 活泼小姐姐 (Leda · 三语同声)' },
    { id: 'ja-JP-Chirp3-HD-Kore', label: '✨ 清晰女老师 (Kore · 三语同声)' },
    { id: 'ja-JP-Chirp3-HD-Puck', label: '✨ 阳光男老师 (Puck · 三语同声)' },
    { id: 'ja-JP-Neural2-B', label: '经典 Neural2 日语女声 (B)' },
    { id: 'ja-JP-Neural2-C', label: '经典 Neural2 日语男声 (C)' },
  ],
  en: [
    { id: 'en-US-Chirp3-HD-Aoede', label: '✨ 温柔女老师 (Aoede · 三语同声)' },
    { id: 'en-US-Chirp3-HD-Leda', label: '✨ 活泼小姐姐 (Leda · 三语同声)' },
    { id: 'en-US-Chirp3-HD-Kore', label: '✨ 清晰女老师 (Kore · 三语同声)' },
    { id: 'en-US-Chirp3-HD-Puck', label: '✨ 阳光男老师 (Puck · 三语同声)' },
    { id: 'en-US-Neural2-F', label: '经典 Neural2 美式女声 (F)' },
    { id: 'en-US-Neural2-D', label: '经典 Neural2 美式男声 (D)' },
  ],
};

const AZURE_VOICE_OPTIONS: Record<AiTtsLang, AiVoiceOption[]> = {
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
  en: [
    { id: 'en-US-JennyNeural', label: 'Jenny · 美式女老师' },
    { id: 'en-US-AriaNeural', label: 'Aria · 美式自然女声' },
    { id: 'en-US-GuyNeural', label: 'Guy · 美式男老师' },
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
const CACHE_NAME = 'island-ai-tts-v7';
const SILENT_WAV =
  'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';

let cachedStatus: TtsStatus | null = null;
let statusPromise: Promise<TtsStatus> | null = null;
let sharedAudio: HTMLAudioElement | null = null;
let sharedAudioUnlocked = false;
let sharedAudioUnlocking = false;
let activeAudio: HTMLAudioElement | null = null;
let activeHtmlAbort: (() => void) | null = null;
let ttsAudioCtx: AudioContext | null = null;
let webAudioUnlocked = false;
let activeWebSource: AudioBufferSourceNode | null = null;
let inflightAbort: AbortController | null = null;
let hooksRegistered = false;
const memAudioCache = new Map<string, CachedAudioItem>();
const inflightFetchMap = new Map<string, Promise<FetchAudioRes>>();
let loadingToastEl: HTMLDivElement | null = null;
let loadingToastLang: AiTtsLang | null = null;
let loadingToastTimer: number | null = null;
let activeVoiceOverride: AiVoiceOverride | null = null;

interface CachedAudioItem {
  url: string;
  buf?: ArrayBuffer;
}

function setPlaybackAudioSession(): void {
  try {
    const nav = navigator as Navigator & { audioSession?: { type: string } };
    if (nav.audioSession && nav.audioSession.type !== 'playback') {
      nav.audioSession.type = 'playback';
    }
  } catch {
    // ignore unsupported browsers
  }
}

function ensureSharedAudio(): HTMLAudioElement | null {
  if (typeof window === 'undefined' || typeof Audio === 'undefined') return null;
  if (!sharedAudio) {
    sharedAudio = new Audio();
    sharedAudio.setAttribute('playsinline', '');
    sharedAudio.preload = 'auto';
  }
  return sharedAudio;
}

function ensureTtsAudioCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  setPlaybackAudioSession();
  if (!ttsAudioCtx) {
    const AC =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ttsAudioCtx = new AC();
  }
  return ttsAudioCtx;
}

/** 在 touchend / click 有效手势中播一帧静音 Buffer，把 iOS Safari AudioContext 真正唤醒至 running */
function unlockWebAudioInGesture(): void {
  const ac = ensureTtsAudioCtx();
  if (!ac) return;
  if (ac.state === 'suspended') {
    void ac.resume().catch(() => {});
  }
  if (webAudioUnlocked && ac.state === 'running') return;
  try {
    const buf = ac.createBuffer(1, 1, 22050);
    const src = ac.createBufferSource();
    src.buffer = buf;
    src.connect(ac.destination);
    src.start(0);
    if (ac.state === 'running') {
      webAudioUnlocked = true;
    }
  } catch {
    // ignore
  }
}

/** 首次有效触屏（touchend / click）时解锁共享 Audio 与 Web Audio，消除 iOS Safari 异步播音拦截 */
function unlockCloudAudioOnce(): void {
  unlockWebAudioInGesture();
  if (sharedAudioUnlocked || sharedAudioUnlocking) return;
  const audio = ensureSharedAudio();
  if (!audio || activeAudio === audio) return;
  sharedAudioUnlocking = true;
  try {
    audio.src = SILENT_WAV;
    const p = audio.play();
    if (p && typeof p.then === 'function') {
      p.then(() => {
        sharedAudioUnlocking = false;
        sharedAudioUnlocked = true;
        if (activeAudio !== audio && audio.src === SILENT_WAV) {
          audio.pause();
        }
      }).catch(() => {
        sharedAudioUnlocking = false;
      });
    } else {
      sharedAudioUnlocking = false;
      sharedAudioUnlocked = true;
    }
  } catch {
    sharedAudioUnlocking = false;
  }
}

/** 在用户点击同步调用栈内立刻预热 Web Audio 与共享 Audio（供紧随其后的异步 fetch 音频直接播放） */
function primeSharedAudioForClick(): void {
  unlockWebAudioInGesture();
  if (!sharedAudioUnlocked && !sharedAudioUnlocking) {
    unlockCloudAudioOnce();
  }
}

/** 为独立模块（如宝宝启蒙屋）设置临时专属音色与音调，离开模块传 null 即刻恢复哥哥的全局设置 */
export function setAiVoiceOverride(override: AiVoiceOverride | null): void {
  activeVoiceOverride = override;
}

function isLocalDev(): boolean {
  return window.location.hostname === '127.0.0.1' || window.location.hostname === 'localhost';
}

export function getAiVoiceOptions(provider: AiTtsProvider, lang: AiTtsLang): AiVoiceOption[] {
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

function voicePrefKey(provider: AiTtsProvider, lang: AiTtsLang): string {
  return `hi-ai-voice-v2-${provider || 'default'}-${lang}`;
}

const GOOGLE_LOCALE_PREFIX: Record<AiTtsLang, string> = {
  zh: 'cmn-CN',
  ja: 'ja-JP',
  en: 'en-US',
};

export function getAiVoice(provider: AiTtsProvider, lang: AiTtsLang): string {
  const opts = getAiVoiceOptions(provider, lang);
  try {
    const v = window.localStorage.getItem(voicePrefKey(provider, lang));
    if (v && opts.some((x) => x.id === v)) return v;
  } catch {
    // ignore
  }
  return opts[0].id;
}

const GOOGLE_CLASSIC_FEMALE: Record<AiTtsLang, string> = {
  zh: 'cmn-CN-Wavenet-A',
  ja: 'ja-JP-Neural2-B',
  en: 'en-US-Neural2-F',
};

const GOOGLE_CLASSIC_MALE: Record<AiTtsLang, string> = {
  zh: 'cmn-CN-Wavenet-B',
  ja: 'ja-JP-Neural2-C',
  en: 'en-US-Neural2-D',
};

export function setAiVoice(provider: AiTtsProvider, lang: AiTtsLang, voice: string): void {
  try {
    window.localStorage.setItem(voicePrefKey(provider, lang), voice);
    if (provider === 'google') {
      // 切换 Google Chirp 3: HD 角色时，自动同步中/日/英三语为同一位老师声线
      const chirpMatch = /-Chirp3-HD-([A-Za-z]+)$/.exec(voice);
      if (chirpMatch) {
        const persona = chirpMatch[1];
        (['zh', 'ja', 'en'] as AiTtsLang[]).forEach((l) => {
          const synced = `${GOOGLE_LOCALE_PREFIX[l]}-Chirp3-HD-${persona}`;
          if (GOOGLE_VOICE_OPTIONS[l].some((x) => x.id === synced)) {
            window.localStorage.setItem(voicePrefKey('google', l), synced);
          }
        });
      } else {
        // 切换经典 WaveNet / Neural2 音色时，也按同性别同步中/日/英三语
        const isClassicMale =
          voice === 'cmn-CN-Wavenet-B' ||
          voice === 'cmn-CN-Wavenet-C' ||
          voice === 'ja-JP-Neural2-C' ||
          voice === 'ja-JP-Neural2-D' ||
          voice === 'en-US-Neural2-D';
        const map = isClassicMale ? GOOGLE_CLASSIC_MALE : GOOGLE_CLASSIC_FEMALE;
        (['zh', 'ja', 'en'] as AiTtsLang[]).forEach((l) => {
          if (l !== lang) {
            window.localStorage.setItem(voicePrefKey('google', l), map[l]);
          }
        });
      }
    }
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

function clearLoadingToastTimer(): void {
  if (loadingToastTimer !== null) {
    window.clearTimeout(loadingToastTimer);
    loadingToastTimer = null;
  }
}

function hideLoadingToast(): void {
  clearLoadingToastTimer();
  if (loadingToastEl) {
    loadingToastEl.remove();
    loadingToastEl = null;
    loadingToastLang = null;
  }
}

function showLoadingToast(lang: AiTtsLang): void {
  if (loadingToastEl && loadingToastLang === lang) return;
  hideLoadingToast();
  const el = document.createElement('div');
  el.className = 'voice-tip';
  el.textContent =
    lang === 'ja'
      ? '🎙️ 正在加载日语发音...'
      : lang === 'en'
        ? '🎙️ 正在加载美式英语发音...'
        : '🎙️ 正在加载高清普通话朗读...';
  document.body.appendChild(el);
  loadingToastEl = el;
  loadingToastLang = lang;
}

function scheduleLoadingToast(lang: AiTtsLang, gen: number): void {
  clearLoadingToastTimer();
  loadingToastTimer = window.setTimeout(() => {
    loadingToastTimer = null;
    if (gen === getSpeechGen()) showLoadingToast(lang);
  }, 700);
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
  if (activeWebSource) {
    const src = activeWebSource;
    activeWebSource = null;
    src.onended = null;
    try {
      src.stop();
    } catch {
      // ignore
    }
  }
  if (activeHtmlAbort) {
    const abortFn = activeHtmlAbort;
    activeHtmlAbort = null;
    abortFn();
  }
  if (activeAudio) {
    const a = activeAudio;
    activeAudio = null;
    a.onended = null;
    a.onerror = null;
    a.onplaying = null;
    try {
      a.pause();
      if (a.readyState > 0) a.currentTime = 0;
    } catch {
      // ignore
    }
  }
}

function registerHooksOnce(): void {
  if (hooksRegistered) return;
  hooksRegistered = true;
  registerSpeechStopper(stopAiTts);
  registerUnlockHook(unlockCloudAudioOnce);
}

type FetchAudioRes = { ok: true; item: CachedAudioItem } | { ok: false; status: number };

/** 统一生成缓存键：Google Chirp3-HD 服务端忽略语速与音调，归一为同一键避免同词重复请求 */
function buildAudioCacheMeta(
  text: string,
  voice: string,
  lang: AiTtsLang,
  provider: AiTtsProvider,
  rate?: number,
  pitch?: number,
): { key: string; cacheReqUrl: string } {
  const isChirp = provider === 'google' && voice.includes('Chirp3-HD');
  const rateTag = isChirp ? 'chirp' : typeof rate === 'number' ? rate.toFixed(2) : 'def';
  const pitchTag = !isChirp && typeof pitch === 'number' && pitch !== 0 ? `p${pitch.toFixed(1)}` : 'p0';
  const key = `${provider}:${lang}:${voice}:${rateTag}:${pitchTag}:${text}`;
  const cacheReqUrl = `/__tts_cache__/${encodeURIComponent(provider || 'ai')}/${encodeURIComponent(lang)}/${encodeURIComponent(voice)}/${encodeURIComponent(`${rateTag}_${pitchTag}`)}/${encodeURIComponent(text)}`;
  return { key, cacheReqUrl };
}

async function getOrFetchAudioUrl(
  text: string,
  voice: string,
  lang: AiTtsLang,
  provider: AiTtsProvider,
  _signal: AbortSignal | undefined,
  rate?: number,
  pitch?: number,
  onNetworkStart?: () => void,
): Promise<FetchAudioRes> {
  const { key, cacheReqUrl } = buildAudioCacheMeta(text, voice, lang, provider, rate, pitch);
  const inMem = memAudioCache.get(key);
  if (inMem) return { ok: true, item: inMem };

  const existing = inflightFetchMap.get(key);
  if (existing) {
    onNetworkStart?.();
    return existing;
  }

  const task: Promise<FetchAudioRes> = (async () => {
    try {
      if ('caches' in window) {
        const cache = await window.caches.open(CACHE_NAME);
        const hit = await cache.match(cacheReqUrl);
        if (hit) {
          const buf = await hit.arrayBuffer();
          if (buf.byteLength > 0) {
            const blob = new Blob([buf], { type: hit.headers.get('Content-Type') || 'audio/mpeg' });
            const item: CachedAudioItem = { url: URL.createObjectURL(blob), buf };
            memAudioCache.set(key, item);
            return { ok: true, item };
          }
        }
      }
    } catch {
      // ignore
    }

    onNetworkStart?.();

    const res = await fetch('/api/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify({
        text,
        voice,
        lang,
        rate,
        ...(typeof pitch === 'number' && pitch !== 0 ? { pitch } : {}),
      }),
    });

    if (!res.ok) return { ok: false, status: res.status };
    const isFallback = res.headers.get('X-TTS-Fallback') === '1';
    const contentType = res.headers.get('Content-Type') || 'audio/mpeg';
    const buf = await res.arrayBuffer();
    if (!buf.byteLength) return { ok: false, status: 502 };

    const blob = new Blob([buf], { type: contentType });
    const item: CachedAudioItem = { url: URL.createObjectURL(blob), buf };
    // 即使触发服务端降级音色，也写入本次会话内存缓存，防止用户再点同一词时反复加载
    memAudioCache.set(key, item);

    if (!isFallback) {
      try {
        if ('caches' in window) {
          const cache = await window.caches.open(CACHE_NAME);
          await cache.put(
            cacheReqUrl,
            new Response(buf.slice(0), { headers: { 'Content-Type': contentType } }),
          );
        }
      } catch {
        // ignore
      }
    }
    return { ok: true, item };
  })();

  inflightFetchMap.set(key, task);
  try {
    return await task;
  } finally {
    if (inflightFetchMap.get(key) === task) {
      inflightFetchMap.delete(key);
    }
  }
}

/** 带超时的 AudioContext.resume，避免 iOS Safari 在手势外挂死 */
async function resumeAudioCtxWithTimeout(ac: AudioContext, timeoutMs = 350): Promise<boolean> {
  if (ac.state === 'running') return true;
  try {
    await Promise.race([
      ac.resume(),
      new Promise<void>((resolve) => window.setTimeout(resolve, timeoutMs)),
    ]);
  } catch {
    // ignore
  }
  return (ac.state as AudioContextState) === 'running';
}

/** Web Audio 解码直播：不依赖 <audio> 手势绑定，在 iOS Safari 异步 fetch 之后也能 100% 稳定出声 */
async function playViaWebAudio(item: CachedAudioItem, gen: number): Promise<'ended' | 'aborted' | 'error'> {
  const ac = ensureTtsAudioCtx();
  if (!ac) return 'error';
  try {
    const running = await resumeAudioCtxWithTimeout(ac, 350);
    if (gen !== getSpeechGen()) return 'aborted';
    if (!running) return 'error';

    let rawBuf = item.buf;
    if (!rawBuf) {
      const resp = await fetch(item.url);
      rawBuf = await resp.arrayBuffer();
      item.buf = rawBuf;
    }
    if (gen !== getSpeechGen()) return 'aborted';
    const decoded = await ac.decodeAudioData(rawBuf.slice(0));
    if (gen !== getSpeechGen()) return 'aborted';

    return await new Promise<'ended' | 'aborted' | 'error'>((resolve) => {
      if (gen !== getSpeechGen()) {
        resolve('aborted');
        return;
      }
      if (activeWebSource) {
        const old = activeWebSource;
        activeWebSource = null;
        old.onended = null;
        try {
          old.stop();
        } catch {
          // ignore
        }
      }
      const source = ac.createBufferSource();
      source.buffer = decoded;
      source.connect(ac.destination);
      activeWebSource = source;
      source.onended = () => {
        if (activeWebSource === source) activeWebSource = null;
        resolve(gen !== getSpeechGen() ? 'aborted' : 'ended');
      };
      source.start(0);
    });
  } catch {
    return gen !== getSpeechGen() ? 'aborted' : 'error';
  }
}

async function playFreshAudio(item: CachedAudioItem, gen: number): Promise<'ended' | 'aborted' | 'error'> {
  if (gen !== getSpeechGen()) return 'aborted';
  if ('speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }
  if (activeWebSource) {
    const oldSrc = activeWebSource;
    activeWebSource = null;
    oldSrc.onended = null;
    try {
      oldSrc.stop();
    } catch {
      // ignore
    }
  }

  // 若共享 <audio> 尚未确认解锁而 Web Audio 已处于 running，直接走 Web Audio 避免 iOS Safari 无谓阻塞
  if (!sharedAudioUnlocked && ttsAudioCtx && ttsAudioCtx.state === 'running') {
    const waStatus = await playViaWebAudio(item, gen);
    if (waStatus === 'ended' || waStatus === 'aborted') return waStatus;
    if (gen !== getSpeechGen()) return 'aborted';
  }

  const audio = ensureSharedAudio();
  if (!audio) {
    return playViaWebAudio(item, gen);
  }

  const htmlStatus = await new Promise<'ended' | 'aborted' | 'blocked' | 'error'>((resolve) => {
    if (gen !== getSpeechGen()) {
      resolve('aborted');
      return;
    }
    audio.onended = null;
    audio.onerror = null;
    audio.onplaying = null;
    try {
      audio.pause();
    } catch {
      // ignore
    }

    let settled = false;
    let startWatch: number | null = window.setTimeout(() => {
      startWatch = null;
      if (!settled && audio.paused) {
        try {
          audio.pause();
        } catch {
          // ignore
        }
        done('blocked');
      }
    }, 1200);

    const done = (status: 'ended' | 'aborted' | 'blocked' | 'error') => {
      if (settled) return;
      settled = true;
      if (startWatch !== null) {
        window.clearTimeout(startWatch);
        startWatch = null;
      }
      if (activeHtmlAbort === abortMe) activeHtmlAbort = null;
      if (activeAudio === audio) activeAudio = null;
      audio.onended = null;
      audio.onerror = null;
      audio.onplaying = null;
      resolve(status);
    };

    const abortMe = () => done('aborted');
    activeHtmlAbort = abortMe;
    activeAudio = audio;

    audio.onplaying = () => {
      sharedAudioUnlocked = true;
      if (startWatch !== null) {
        window.clearTimeout(startWatch);
        startWatch = null;
      }
    };
    audio.onended = () => {
      sharedAudioUnlocked = true;
      done('ended');
    };
    audio.onerror = () => done(gen !== getSpeechGen() ? 'aborted' : 'error');

    try {
      audio.src = item.url;
      const p = audio.play();
      if (p && typeof p.catch === 'function') {
        p.catch((err: unknown) => {
          const name = (err as { name?: string } | null)?.name;
          if (name === 'AbortError' || gen !== getSpeechGen()) done('aborted');
          else if (name === 'NotAllowedError') done('blocked');
          else done('error');
        });
      }
    } catch {
      done('error');
    }
  });

  if (htmlStatus === 'ended' || htmlStatus === 'aborted') {
    return htmlStatus;
  }
  if (gen !== getSpeechGen()) return 'aborted';
  // iOS Safari 拒绝或静默卡住异步 <audio>.play() 时，直接走 Web Audio 解码播云端 MP3，保证 100% 首击即响
  return playViaWebAudio(item, gen);
}

function canUseGlobalCloud(): boolean {
  return isAiTtsEnabled() && !isLocalDev() && navigator.onLine;
}

/** 通用单段云端朗读 */
function speakCloudSingle(
  text: string,
  lang: AiTtsLang,
  fallback: () => void,
  opts?: { allowGemini?: boolean; rate?: number; onDone?: () => void },
): boolean {
  const clean = String(text || '').trim();
  if (!clean || !canUseGlobalCloud() || clean.length > 500) return false;
  // 若已探测过且确定只有高限流 Gemini，非显式模块直接交还本地，避免白消耗 10 次/天额度
  if (!opts?.allowGemini && cachedStatus && cachedStatus.provider === 'gemini') return false;
  if (cachedStatus && !cachedStatus.configured) return false;

  registerHooksOnce();
  stopAllSpeech();
  primeSharedAudioForClick();
  const gen = getSpeechGen();

  // 快速路径：状态已知且已命中内存缓存时，在用户点击同步调用栈内直接起播（0ms 零延迟、永不弹加载提示）
  if (cachedStatus?.configured && (opts?.allowGemini || cachedStatus.provider !== 'gemini')) {
    const voice =
      cachedStatus.provider === 'google' && activeVoiceOverride?.voices[lang]
        ? activeVoiceOverride.voices[lang]
        : getAiVoice(cachedStatus.provider, lang);
    const pitch = cachedStatus.provider === 'google' ? activeVoiceOverride?.pitch : undefined;
    const { key } = buildAudioCacheMeta(clean, voice, lang, cachedStatus.provider, opts?.rate, pitch);
    const memHit = memAudioCache.get(key);
    if (memHit) {
      void playFreshAudio(memHit, gen).then((status) => {
        if (status === 'ended' && gen === getSpeechGen()) {
          opts?.onDone?.();
        } else if (status === 'error' && gen === getSpeechGen()) {
          fallback();
        }
      });
      return true;
    }
  }

  void (async () => {
    const st = cachedStatus?.configured ? cachedStatus : await getAiTtsStatus();
    if (gen !== getSpeechGen()) return;
    if (!st.configured || (!opts?.allowGemini && st.provider === 'gemini')) {
      fallback();
      return;
    }

    const voice =
      st.provider === 'google' && activeVoiceOverride?.voices[lang]
        ? activeVoiceOverride.voices[lang]
        : getAiVoice(st.provider, lang);
    const pitch = st.provider === 'google' ? activeVoiceOverride?.pitch : undefined;
    const ctrl = new AbortController();
    inflightAbort = ctrl;

    try {
      const res = await getOrFetchAudioUrl(
        clean,
        voice,
        lang,
        st.provider,
        ctrl.signal,
        opts?.rate,
        pitch,
        () => {
          if (gen === getSpeechGen()) scheduleLoadingToast(lang, gen);
        },
      );
      if (gen === getSpeechGen()) hideLoadingToast();
      if (gen !== getSpeechGen()) return;
      if (!res.ok) {
        if (res.status === 429) {
          showVoiceTip('⚠️ 云端语音配额繁忙，已临时切换本地朗读', 'ai-429');
        }
        fallback();
        return;
      }
      const status = await playFreshAudio(res.item, gen);
      if (status === 'ended' && gen === getSpeechGen()) {
        opts?.onDone?.();
      } else if (status === 'error' && gen === getSpeechGen()) {
        fallback();
      }
    } catch (err) {
      if (gen === getSpeechGen()) hideLoadingToast();
      const name = (err as { name?: string } | null)?.name;
      if (name !== 'AbortError' && gen === getSpeechGen()) fallback();
    } finally {
      if (inflightAbort === ctrl) inflightAbort = null;
    }
  })();

  return true;
}

/** 作文/长句优选中文朗读 */
export function speakRichZh(text: string, fallbackRate = 0.94): void {
  const handled = speakCloudSingle(text, 'zh', () => speakZhLocal(text, fallbackRate), {
    allowGemini: true,
    rate: fallbackRate,
  });
  if (!handled) speakZhLocal(text, fallbackRate);
}

/** 跨语种串行朗读（如宝宝点读卡：等中文真正播完停顿 350ms 再播英文/日语，不掐断且预取下一句） */
export function speakCloudChain(
  steps: Array<{ lang: AiTtsLang; text: string; rate?: number }>,
  gapMs = 350,
): void {
  const cleanSteps = steps
    .map((s) => ({ ...s, text: String(s.text || '').trim() }))
    .filter((s) => Boolean(s.text));
  if (!cleanSteps.length) return;

  const fallbackLocal = (idx: number) => {
    const s = cleanSteps[idx];
    if (!s) return;
    if (s.lang === 'zh') speakZhLocal(s.text, s.rate ?? 0.9);
    else if (s.lang === 'en') speakSeqLocal([{ text: s.text, rate: s.rate ?? 0.88 }], s.rate ?? 0.88);
    else speakJaPartsLocal([s.text], s.rate ?? 0.88);
  };

  if (!canUseGlobalCloud() || (cachedStatus && (!cachedStatus.configured || cachedStatus.provider === 'gemini'))) {
    fallbackLocal(0);
    return;
  }

  registerHooksOnce();
  stopAllSpeech();
  primeSharedAudioForClick();
  const gen = getSpeechGen();

  void (async () => {
    const st = await getAiTtsStatus();
    if (gen !== getSpeechGen()) return;
    if (!st.configured || st.provider === 'gemini') {
      fallbackLocal(0);
      return;
    }

    const ctrl = new AbortController();
    inflightAbort = ctrl;

    const resolveVoice = (lang: AiTtsLang) =>
      st.provider === 'google' && activeVoiceOverride?.voices[lang]
        ? activeVoiceOverride.voices[lang]
        : getAiVoice(st.provider, lang);
    const pitch = st.provider === 'google' ? activeVoiceOverride?.pitch : undefined;

    try {
      let nextPromise: Promise<FetchAudioRes> | null = null;
      for (let i = 0; i < cleanSteps.length; i++) {
        if (gen !== getSpeechGen()) return;
        const s = cleanSteps[i];
        const voice = resolveVoice(s.lang);
        const curPromise: Promise<FetchAudioRes> =
          nextPromise || getOrFetchAudioUrl(s.text, voice, s.lang, st.provider, ctrl.signal, s.rate, pitch);
        nextPromise = null;

        if (i + 1 < cleanSteps.length) {
          const ns = cleanSteps[i + 1];
          const nVoice = resolveVoice(ns.lang);
          nextPromise = getOrFetchAudioUrl(ns.text, nVoice, ns.lang, st.provider, ctrl.signal, ns.rate, pitch).catch(
            () => ({ ok: false, status: 0 }) as FetchAudioRes,
          );
        }

        const res = await curPromise;
        if (gen !== getSpeechGen()) return;
        if (!res.ok) {
          fallbackLocal(i);
          return;
        }
        const status = await playFreshAudio(res.item, gen);
        if (status === 'aborted' || gen !== getSpeechGen()) return;
        if (status === 'error') {
          fallbackLocal(i);
          return;
        }
        if (i < cleanSteps.length - 1 && gapMs > 0) {
          await new Promise((r) => window.setTimeout(r, gapMs));
        }
      }
    } catch (err) {
      const name = (err as { name?: string } | null)?.name;
      if (name !== 'AbortError' && gen === getSpeechGen()) fallbackLocal(0);
    } finally {
      if (inflightAbort === ctrl) inflightAbort = null;
    }
  })();
}

/** 分步高亮连读（数学口诀表 / 日语四步教学：边播边预取下一句，保留每步高亮，零卡顿） */
/** 在不打断云端连读序列的前提下，仅对单句做本地朗读兜底，播完后继续由云端读者接管下一句 */
function playLocalSingleInSeq(lang: 'zh' | 'ja', text: string, rate: number, gen: number): Promise<void> {
  if (typeof window === 'undefined' || !('speechSynthesis' in window) || !text.trim()) {
    return Promise.resolve();
  }
  return new Promise<void>((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      resolve();
    };
    try {
      const u = new SpeechSynthesisUtterance(text);
      u.lang = lang === 'ja' ? 'ja-JP' : 'zh-CN';
      u.rate = rate;
      u.onend = finish;
      u.onerror = finish;
      if (gen !== getSpeechGen()) {
        finish();
        return;
      }
      window.speechSynthesis.speak(u);
      // 防止个别浏览器漏触发 onend 导致序列卡死
      window.setTimeout(finish, Math.min(20000, Math.max(4000, text.length * 420)));
    } catch {
      finish();
    }
  });
}

function speakCloudSeq(
  lang: 'zh' | 'ja',
  parts: Array<string | SpeechPart>,
  rate: number | undefined,
  opts: SpeechSeqOptions,
  fallback: (remaining: Array<string | SpeechPart>) => void,
): boolean {
  if (!parts.length || !canUseGlobalCloud()) return false;
  if (cachedStatus && (!cachedStatus.configured || cachedStatus.provider === 'gemini')) return false;

  registerHooksOnce();
  stopAllSpeech();
  primeSharedAudioForClick();
  const gen = getSpeechGen();

  void (async () => {
    const st = await getAiTtsStatus();
    if (gen !== getSpeechGen()) return;
    if (!st.configured || st.provider === 'gemini') {
      fallback(parts);
      return;
    }

    const voice =
      st.provider === 'google' && activeVoiceOverride?.voices[lang]
        ? activeVoiceOverride.voices[lang]
        : getAiVoice(st.provider, lang);
    const pitch = st.provider === 'google' ? activeVoiceOverride?.pitch : undefined;
    const ctrl = new AbortController();
    inflightAbort = ctrl;
    const defaultGapMs = opts.gapMs !== undefined ? opts.gapMs : 260;

    const rateOf = (item: string | SpeechPart) => {
      const r = typeof item === 'object' && item.rate ? item.rate : rate || (lang === 'ja' ? 0.9 : 0.92);
      return lang === 'ja' ? Math.max(0.85, r) : r;
    };

    try {
      let nextPromise: Promise<FetchAudioRes> | null = null;
      let consecutiveFailures = 0;
      for (let i = 0; i < parts.length; i++) {
        if (gen !== getSpeechGen()) return;
        const item = parts[i];
        const txt = (typeof item === 'string' ? item : item.text).trim();
        if (!txt) {
          nextPromise = null;
          continue;
        }

        const curRate = rateOf(item);
        const curPromise: Promise<FetchAudioRes> =
          nextPromise || getOrFetchAudioUrl(txt, voice, lang, st.provider, ctrl.signal, curRate, pitch);
        nextPromise = null;

        // 预取下一句（若与当前完全相同，直接复用同一个请求，不发重复请求）
        if (i + 1 < parts.length) {
          const nextItem = parts[i + 1];
          const nextTxt = (typeof nextItem === 'string' ? nextItem : nextItem.text).trim();
          const nextRate = rateOf(nextItem);
          if (nextTxt) {
            if (nextTxt === txt && nextRate === curRate) {
              nextPromise = curPromise;
            } else {
              nextPromise = getOrFetchAudioUrl(nextTxt, voice, lang, st.provider, ctrl.signal, nextRate, pitch).catch(
                () => ({ ok: false, status: 0 }) as FetchAudioRes,
              );
            }
          }
        }

        opts.onStep?.(i, item);
        let res = await curPromise;
        if (gen !== getSpeechGen()) return;

        // 单句偶发网络抖动或限流时先重试 1 次，避免立刻切回本地语音导致中途“换读者”
        if (!res.ok) {
          await new Promise((r) => window.setTimeout(r, 320));
          if (gen !== getSpeechGen()) return;
          res = await getOrFetchAudioUrl(txt, voice, lang, st.provider, ctrl.signal, curRate, pitch).catch(
            () => ({ ok: false, status: 0 }) as FetchAudioRes,
          );
          if (gen !== getSpeechGen()) return;
        }

        let playedCloud = false;
        if (res.ok) {
          const status = await playFreshAudio(res.item, gen);
          if (status === 'aborted' || gen !== getSpeechGen()) return;
          if (status === 'ended') {
            playedCloud = true;
            consecutiveFailures = 0;
          }
        }

        if (!playedCloud) {
          consecutiveFailures += 1;
          // 连续 3 句都失败（如真正断网）才整段降级到本地语音；否则仅这一句本地兜底，下一句继续用云端读者
          if (consecutiveFailures >= 3) {
            fallback(parts.slice(i));
            return;
          }
          await playLocalSingleInSeq(lang, txt, curRate, gen);
          if (gen !== getSpeechGen()) return;
        }

        if (i < parts.length - 1) {
          const itemGap = typeof item === 'object' && item.gap !== undefined ? item.gap : defaultGapMs;
          await new Promise((r) => window.setTimeout(r, itemGap));
        }
      }
      if (gen === getSpeechGen()) opts.onDone?.();
    } catch (err) {
      const name = (err as { name?: string } | null)?.name;
      if (name !== 'AbortError' && gen === getSpeechGen()) fallback(parts);
    } finally {
      if (inflightAbort === ctrl) inflightAbort = null;
    }
  })();

  return true;
}

/** 数学口诀表等分步高亮中文连读（保留每步高亮，同时走 Google 统一音色 + 缓存） */
function speakCloudZhSeq(parts: Array<string | SpeechPart>, rate?: number, opts: SpeechSeqOptions = {}): boolean {
  return speakCloudSeq('zh', parts, rate, opts, (remaining) => speakZhSeqLocal(remaining, rate, opts));
}

/** 英文单/多段朗读（26 字母 / 单词 / 短句 / 音标例词） */
function speakCloudEn(parts: SpeechPart[], rate?: number): boolean {
  if (!parts.length || !canUseGlobalCloud()) return false;
  if (cachedStatus && (!cachedStatus.configured || cachedStatus.provider === 'gemini')) return false;

  const texts = parts.map((p) => p.text.trim()).filter(Boolean);
  if (!texts.length) return false;
  const combined = texts.map((t) => (/[.!?]$/.test(t) ? t : `${t}.`)).join(' ');
  const effRate = rate || parts[0]?.rate || 0.92;

  return speakCloudSingle(combined, 'en', () => speakSeqLocal(parts, rate), {
    allowGemini: false,
    rate: effRate,
  });
}

/** 日语朗读（带分步高亮时走预取连读同步高亮；否则合并单次请求） */
export function speakRichJaParts(
  parts: Array<string | SpeechPart>,
  rate?: number,
  tried?: boolean,
  prevGen?: number,
  opts: SpeechSeqOptions = {},
): void {
  if (!parts || !parts.length) return;
  const rawTexts = parts
    .map((item) => (typeof item === 'string' ? item : item.text).trim())
    .filter(Boolean);
  if (!rawTexts.length) return;

  // 若需要分步卡片高亮（如日语四步跟读）且云端为 Google/Azure，走分步预取连读以精确同步每步高亮
  if (parts.length > 1 && opts.onStep && (!cachedStatus || cachedStatus.provider !== 'gemini')) {
    const seqHandled = speakCloudSeq('ja', parts, rate, opts, (remaining) =>
      speakJaPartsLocal(remaining, rate, tried, prevGen, opts),
    );
    if (seqHandled) return;
  }

  const combined = rawTexts.map((t) => (/[。！？!?]$/.test(t) ? t : `${t}。`)).join(' ');

  const handled = speakCloudSingle(
    combined,
    'ja',
    () => speakJaPartsLocal(parts, rate, tried, prevGen, opts),
    {
      allowGemini: true,
      rate: Math.max(0.85, rate || 0.9),
      onDone: opts.onDone,
    },
  );
  if (handled) {
    opts.onStep?.(0, parts[0]);
  } else {
    speakJaPartsLocal(parts, rate, tried, prevGen, opts);
  }
}

/** 后台静默预热指定文本的云端音频缓存（不打断当前播音，不弹加载提示） */
export function prefetchAiAudio(lang: AiTtsLang, text: string, rate?: number): void {
  const clean = String(text || '').trim();
  if (!clean || !canUseGlobalCloud() || clean.length > 500) return;
  if (cachedStatus && (!cachedStatus.configured || cachedStatus.provider === 'gemini')) return;
  void (async () => {
    const st = await getAiTtsStatus();
    if (!st.configured || st.provider === 'gemini') return;
    const voice =
      st.provider === 'google' && activeVoiceOverride?.voices[lang]
        ? activeVoiceOverride.voices[lang]
        : getAiVoice(st.provider, lang);
    const pitch = st.provider === 'google' ? activeVoiceOverride?.pitch : undefined;
    const effRate = lang === 'ja' ? Math.max(0.85, rate || 0.9) : rate || 0.92;
    await getOrFetchAudioUrl(clean, voice, lang, st.provider, undefined, effRate, pitch).catch(
      () => undefined,
    );
  })();
}

/** 启动时挂载全站统一语音桥接，并后台预热云端状态 */
export function initAiTtsBridge(): void {
  registerHooksOnce();
  registerCloudTtsBridge({
    speakEn: (parts, rate) => speakCloudEn(parts, rate),
    speakZh: (text, rate) =>
      speakCloudSingle(text, 'zh', () => speakZhLocal(text, rate), {
        allowGemini: false,
        rate: rate || 0.94,
      }),
    speakZhSeq: (parts, rate, opts) => speakCloudZhSeq(parts, rate, opts),
    speakJaParts: (parts, rate, opts) => {
      if (!canUseGlobalCloud()) return false;
      if (cachedStatus && !cachedStatus.configured) return false;
      speakRichJaParts(parts, rate, false, undefined, opts);
      return true;
    },
  });
  void getAiTtsStatus();
}
