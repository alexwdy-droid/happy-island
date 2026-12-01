import { getSpeechGen, registerSpeechStopper, registerUnlockHook, stopAllSpeech } from './speech';

/** 按需播放 /audio/phonics/<key>.m4a（不再内联 383 KB Base64） */

export const PH_IPA_MAP: Record<string, string[]> = {
  'iː': ['iy'], 'ɪ': ['ih'], 'e': ['eh'], 'æ': ['ae'],
  'ɑː': ['aa'], 'ɑ': ['aa'], 'ɔː': ['ao'], 'ʊ': ['uh'],
  'uː': ['uw'], 'ʌ': ['ah'], 'ɜː': ['er'], 'ə': ['ax'],
  'eɪ': ['ey'], 'aɪ': ['ay'], 'ɔɪ': ['oy'], 'aʊ': ['aw'],
  'oʊ': ['ow'], 'ɪr': ['ir'], 'er': ['air'], 'ʊr': ['ur'],
  'p': ['p'], 't': ['t'], 'k': ['k'], 'f': ['f'], 'θ': ['th'],
  's': ['s'], 'ʃ': ['sh'], 'tʃ': ['ch'], 'tr': ['tr'], 'ts': ['ts'], 'h': ['hh'],
  'b': ['b'], 'd': ['d'], 'g': ['g'], 'v': ['v'], 'ð': ['dh'],
  'z': ['z'], 'ʒ': ['zh'], 'dʒ': ['jh'], 'dr': ['dr'], 'dz': ['dz'], 'r': ['r'],
  'm': ['m'], 'n': ['n'], 'ŋ': ['ng'], 'l': ['l'], 'j': ['y'], 'w': ['w'],
  'ŋk': ['ng', 'k'], 'kw': ['k', 'w'], 'ɑːr': ['aa', 'r'], 'ɜːr': ['er'], 'ɔːr': ['ao', 'r'], 'juː': ['y', 'uw'],
};

let phAudioEl: HTMLAudioElement | null = null;
const blobUrlCache = new Map<string, string>();
let hooksRegistered = false;

function ensureAudioEl(): HTMLAudioElement {
  if (!phAudioEl) {
    phAudioEl = new Audio();
    phAudioEl.setAttribute('playsinline', '');
  }
  return phAudioEl;
}

export function stopPhAudio(): void {
  if (phAudioEl) {
    phAudioEl.onended = null;
    phAudioEl.onerror = null;
    try {
      phAudioEl.pause();
    } catch {
      // ignore
    }
  }
  document.querySelectorAll('#phCvc .ph-lt.playing').forEach((el) => el.classList.remove('playing'));
}

function registerHooksOnce(): void {
  if (hooksRegistered) return;
  hooksRegistered = true;
  registerSpeechStopper(stopPhAudio);
  registerUnlockHook(() => {
    try {
      ensureAudioEl();
    } catch {
      // ignore
    }
  });
}

async function resolvePhonemeUrl(key: string): Promise<string> {
  const cached = blobUrlCache.get(key);
  if (cached) return cached;
  const directUrl = `/audio/phonics/${encodeURIComponent(key)}.m4a`;
  try {
    const res = await fetch(directUrl);
    if (res.ok) {
      const blob = await res.blob();
      const objUrl = URL.createObjectURL(blob);
      blobUrlCache.set(key, objUrl);
      return objUrl;
    }
  } catch {
    // 回退直链播放
  }
  return directUrl;
}

export interface PlayPhonemeOptions {
  gapMs?: number;
  onStep?: (idx: number) => void;
  onDone?: (gen: number) => void;
}

export function playPhonemeKeys(
  keys: Array<string | { k: string; gap?: number }>,
  opts: PlayPhonemeOptions = {},
): void {
  registerHooksOnce();
  const gapMs = opts.gapMs !== undefined ? opts.gapMs : 40;
  stopAllSpeech();
  const gen = getSpeechGen();
  const audio = ensureAudioEl();
  let i = 0;

  const step = () => {
    if (gen !== getSpeechGen()) return;
    if (i >= keys.length) {
      opts.onDone?.(gen);
      return;
    }
    const item = keys[i];
    const key = typeof item === 'string' ? item : item.k;
    const wait = typeof item === 'string' ? gapMs : item.gap !== undefined ? item.gap : gapMs;
    opts.onStep?.(i);
    i++;
    if (!key) {
      window.setTimeout(step, 40);
      return;
    }

    void resolvePhonemeUrl(key).then((src) => {
      if (gen !== getSpeechGen()) return;
      audio.onended = () => {
        if (gen !== getSpeechGen()) return;
        if (i < keys.length) window.setTimeout(step, wait);
        else opts.onDone?.(gen);
      };
      audio.onerror = () => {
        if (gen !== getSpeechGen()) return;
        window.setTimeout(step, 40);
      };
      audio.src = src;
      const p = audio.play();
      if (p && typeof p.catch === 'function') p.catch(() => {});
    });
  };

  step();
}

export function playIpa(ipaStr: string): void {
  if (!ipaStr) return;
  const parts = String(ipaStr)
    .split('/')
    .map((s) => s.trim())
    .filter(Boolean);
  const seq: Array<{ k: string; gap: number }> = [];
  parts.forEach((part, pi) => {
    const ks = PH_IPA_MAP[part];
    if (!ks) return;
    ks.forEach((k, ki) => {
      const isPartEnd = ki === ks.length - 1;
      seq.push({ k, gap: isPartEnd && pi < parts.length - 1 ? 360 : 20 });
    });
  });
  if (seq.length) playPhonemeKeys(seq, { gapMs: 20 });
}
