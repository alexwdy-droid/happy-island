import { unlockAudioContext } from './sfx';

/** 统一多语种语音合成引擎（美式英语 / 中国大陆普通话 / 日语）+ iOS/iPadOS 手势解锁 */

export interface SpeechPart {
  text: string;
  rate?: number;
  gap?: number;
  step?: number;
}

export interface SpeechSeqOptions {
  gapMs?: number;
  onStep?: (index: number, item: string | SpeechPart) => void;
  onDone?: () => void;
}

const US_PREF = [
  /google us english/i,
  /microsoft (aria|jenny|guy|christopher|eric|michelle|ana|emma|andrew)/i,
  /(samantha|alex|allison|ava|nathan|tom)/i,
  /natural|neural/i,
];

let voicesCache: SpeechSynthesisVoice[] = [];
let speechGen = 0;
let gestureUnlocked = false;
const voiceTipsShown = new Set<string>();
const speechStoppers = new Set<() => void>();
const unlockHooks = new Set<() => void>();

export function getSpeechGen(): number {
  return speechGen;
}

export function bumpSpeechGen(): number {
  speechGen += 1;
  return speechGen;
}

export function registerSpeechStopper(fn: () => void): () => void {
  speechStoppers.add(fn);
  return () => {
    speechStoppers.delete(fn);
  };
}

export function registerUnlockHook(fn: () => void): () => void {
  unlockHooks.add(fn);
  return () => {
    unlockHooks.delete(fn);
  };
}

export function loadVoices(): void {
  if (!('speechSynthesis' in window)) return;
  try {
    voicesCache = window.speechSynthesis.getVoices() || [];
  } catch {
    // ignore
  }
}

export function unlockSpeech(): void {
  if ('speechSynthesis' in window) {
    try {
      window.speechSynthesis.resume();
    } catch {
      // ignore
    }
  }
  unlockAudioContext();
  unlockHooks.forEach((fn) => {
    try {
      fn();
    } catch {
      // ignore
    }
  });
}

export function initSpeechEngine(): void {
  if (gestureUnlocked) return;
  gestureUnlocked = true;
  if ('speechSynthesis' in window) {
    loadVoices();
    window.speechSynthesis.onvoiceschanged = loadVoices;
  }
  window.addEventListener('pointerdown', unlockSpeech, { passive: true });
  window.addEventListener('touchstart', unlockSpeech, { passive: true });
}

export function showVoiceTip(msg: string, key?: string): void {
  const k = key || msg;
  if (voiceTipsShown.has(k)) return;
  voiceTipsShown.add(k);
  const el = document.createElement('div');
  el.className = 'voice-tip';
  el.textContent = msg;
  document.body.appendChild(el);
  window.setTimeout(() => el.remove(), 4200);
}

export function stopAllSpeech(): void {
  speechGen += 1;
  speechStoppers.forEach((fn) => {
    try {
      fn();
    } catch {
      // ignore
    }
  });
  document.querySelectorAll('#kaDetail .ka-step.playing').forEach((el) => el.classList.remove('playing'));
  if ('speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }
}

function pickEnVoice(): SpeechSynthesisVoice | null {
  if (!voicesCache.length) loadVoices();
  const vs = voicesCache;
  if (!vs.length) return null;
  const us = vs.filter((v) => /^en[-_]?US$/i.test(v.lang) || /en-US/i.test(v.lang));
  const pool = us.length ? us : vs.filter((v) => /^en/i.test(v.lang));
  if (!pool.length) return null;
  for (let i = 0; i < US_PREF.length; i++) {
    const hit = pool.find((v) => US_PREF[i].test(v.name));
    if (hit) return hit;
  }
  const cloud = pool.find((v) => v.localService === false);
  return cloud || pool[0];
}

function pickZhVoice(): SpeechSynthesisVoice | null {
  if (!voicesCache.length) loadVoices();
  const vs = voicesCache;
  const bad = /yue|HK|TW|MO|Cantonese|粤|國語|台湾|臺灣|香港/i;
  const mainland = vs.filter((v) => {
    const tag = `${v.lang || ''} ${v.name || ''}`;
    if (bad.test(tag)) return false;
    return /^(zh[-_]?CN|cmn[-_]?Hans|cmn[-_]?CN|zh[-_]Hans)/i.test(v.lang || '');
  });
  if (!mainland.length) return null;
  const score = (v: SpeechSynthesisVoice): number => {
    let n = 0;
    if (/^zh[-_]?CN/i.test(v.lang) || /^cmn[-_]?CN/i.test(v.lang)) n += 50;
    if (/cmn[-_]?Hans|zh[-_]Hans/i.test(v.lang)) n += 25;
    if (/xiaoxiao|xiaoyi|yunxi|yunyang|huihui|yaoyao|kangkang|nanan|ting-?ting|google 普通话|lili|mandarin|普通话|简体/i.test(v.name)) n += 20;
    if (/natural|neural|online|premium/i.test(v.name)) n += 8;
    return n;
  };
  return mainland.slice().sort((a, b) => score(b) - score(a))[0];
}

function pickJaVoice(): SpeechSynthesisVoice | null {
  if (!voicesCache.length) loadVoices();
  const pool = voicesCache.filter((v) => /^ja/i.test(v.lang || ''));
  if (!pool.length) return null;
  const score = (v: SpeechSynthesisVoice): number => {
    let n = 0;
    const name = v.name || '';
    if (/google/i.test(name)) n += 50;
    if (/nanami|keita|aria|haruka|yui|serina|daichi|asuna|nozomi/i.test(name)) n += 30;
    if (/kyoko|misaki|otoya|takumi|hikari|ryo|aoi|sakura|jun/i.test(name)) n += 15;
    if (/natural|neural|online|premium|enhanced/i.test(name)) n += 15;
    if (v.localService === false) n += 10;
    return n;
  };
  return pool.slice().sort((a, b) => score(b) - score(a))[0];
}

export function speakSeq(parts: SpeechPart[], rate?: number): void {
  if (!('speechSynthesis' in window)) {
    showVoiceTip('当前浏览器不支持语音朗读，请更换 Chrome / Safari / Edge 再试', 'unsupported');
    return;
  }
  const gen = ++speechGen;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // ignore
  }
  unlockSpeech();
  let idx = 0;
  const next = () => {
    if (gen !== speechGen || idx >= parts.length) return;
    const item = parts[idx++];
    try {
      const u = new SpeechSynthesisUtterance(item.text);
      u.lang = 'en-US';
      u.rate = item.rate || rate || 0.9;
      u.pitch = 1;
      u.volume = 1;
      const v = pickEnVoice();
      if (v) {
        u.voice = v;
        if (v.lang) u.lang = v.lang;
      }
      u.onend = () => {
        if (gen === speechGen) window.setTimeout(next, 240);
      };
      u.onerror = (ev) => {
        if (gen !== speechGen || (ev && (ev.error === 'canceled' || ev.error === 'interrupted'))) return;
        window.setTimeout(next, 240);
      };
      window.speechSynthesis.speak(u);
    } catch {
      // ignore
    }
  };
  next();
}

export function speakZh(text: string, rate?: number, tried?: boolean, prevGen?: number): void {
  if (!('speechSynthesis' in window)) {
    showVoiceTip('当前浏览器不支持语音朗读，请更换 Chrome / Safari / Edge 再试', 'unsupported');
    return;
  }
  const gen = prevGen !== undefined ? prevGen : ++speechGen;
  const v = pickZhVoice();
  if (!v) {
    if (!tried && !voicesCache.length) {
      loadVoices();
      window.setTimeout(() => {
        if (gen === speechGen) speakZh(text, rate, true, gen);
      }, 350);
      return;
    }
    showVoiceTip('没有找到中国大陆普通话语音，请到系统设置里添加「中文（简体，中国大陆）」语音后再试', 'zh');
    return;
  }
  if (gen !== speechGen) return;
  try {
    window.speechSynthesis.cancel();
    unlockSpeech();
    const u = new SpeechSynthesisUtterance(text);
    u.voice = v;
    u.lang = 'zh-CN';
    u.rate = rate || 0.9;
    u.pitch = 1;
    u.volume = 1;
    window.speechSynthesis.speak(u);
  } catch {
    // ignore
  }
}

export function speakZhSeq(parts: Array<string | SpeechPart>, rate?: number, opts: SpeechSeqOptions = {}): void {
  if (!('speechSynthesis' in window)) {
    showVoiceTip('当前浏览器不支持语音朗读，请更换 Chrome / Safari / Edge 再试', 'unsupported');
    return;
  }
  const v = pickZhVoice();
  if (!v) {
    showVoiceTip('没有找到中国大陆普通话语音，请到系统设置里添加「中文（简体，中国大陆）」语音后再试', 'zh');
    return;
  }
  stopAllSpeech();
  const gen = speechGen;
  unlockSpeech();
  let i = 0;
  const next = () => {
    if (gen !== speechGen) return;
    if (i >= parts.length) {
      opts.onDone?.();
      return;
    }
    const item = parts[i];
    const txt = typeof item === 'string' ? item : item.text;
    opts.onStep?.(i, item);
    i++;
    try {
      const u = new SpeechSynthesisUtterance(txt);
      u.voice = v;
      u.lang = 'zh-CN';
      u.rate = rate || 0.88;
      u.pitch = 1;
      u.volume = 1;
      u.onend = () => {
        if (gen === speechGen) window.setTimeout(next, opts.gapMs || 320);
      };
      u.onerror = (ev) => {
        if (gen !== speechGen || (ev && (ev.error === 'canceled' || ev.error === 'interrupted'))) return;
        window.setTimeout(next, opts.gapMs || 320);
      };
      window.speechSynthesis.speak(u);
    } catch {
      // ignore
    }
  };
  next();
}

export function speakJaParts(
  parts: Array<string | SpeechPart>,
  rate?: number,
  tried?: boolean,
  prevGen?: number,
  opts: SpeechSeqOptions = {},
): void {
  if (!('speechSynthesis' in window)) {
    showVoiceTip('当前浏览器不支持语音朗读，请更换 Chrome / Safari / Edge 再试', 'unsupported');
    return;
  }
  const gen = prevGen !== undefined ? prevGen : ++speechGen;
  const v = pickJaVoice();
  if (!v) {
    if (!tried && !voicesCache.length) {
      loadVoices();
      window.setTimeout(() => {
        if (gen === speechGen) speakJaParts(parts, rate, true, gen, opts);
      }, 350);
      return;
    }
    showVoiceTip('没有找到日语语音，可在系统设置里添加日语（日本）语音后再听', 'ja');
    return;
  }
  if (gen !== speechGen) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // ignore
  }
  unlockSpeech();
  const gap = opts.gapMs !== undefined ? opts.gapMs : 260;
  let i = 0;
  const next = () => {
    if (gen !== speechGen) return;
    if (i >= parts.length) {
      opts.onDone?.();
      return;
    }
    try {
      const idxNow = i;
      const item = parts[i];
      const text = typeof item === 'string' ? item : item.text;
      const itemRate = typeof item === 'object' && item.rate ? item.rate : rate || 0.8;
      const itemGap = typeof item === 'object' && item.gap !== undefined ? item.gap : gap;
      opts.onStep?.(idxNow, item);
      i++;
      const u = new SpeechSynthesisUtterance(text);
      u.voice = v;
      u.lang = 'ja-JP';
      u.rate = itemRate;
      u.pitch = 1.05;
      u.volume = 1;
      u.onend = () => {
        if (gen === speechGen) window.setTimeout(next, itemGap);
      };
      u.onerror = (ev) => {
        if (gen !== speechGen || (ev && (ev.error === 'canceled' || ev.error === 'interrupted'))) return;
        window.setTimeout(next, itemGap);
      };
      window.speechSynthesis.speak(u);
    } catch {
      // ignore
    }
  };
  window.setTimeout(next, 90);
}

export function speakJa(text: string, rate?: number, tried?: boolean): void {
  speakJaParts([text], rate, tried);
}
