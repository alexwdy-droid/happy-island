import { unlockAudioContext } from './sfx';

/** 统一多语种语音合成引擎（美式英语 / 中国大陆普通话智能选声与长文分句停顿 / 日语）+ iOS/iPadOS 手势解锁 */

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

export interface CloudTtsBridge {
  speakEn: (parts: SpeechPart[], rate?: number) => boolean;
  speakZh: (text: string, rate?: number) => boolean;
  speakZhSeq: (parts: Array<string | SpeechPart>, rate?: number, opts?: SpeechSeqOptions) => boolean;
  speakJaParts: (parts: Array<string | SpeechPart>, rate?: number, opts?: SpeechSeqOptions) => boolean;
}

const US_PREF = [
  /google us english/i,
  /microsoft (aria|jenny|guy|christopher|eric|michelle|ana|emma|andrew)/i,
  /(samantha|alex|allison|ava|nathan|tom)/i,
  /natural|neural/i,
];

const ZH_VOICE_PREF_KEY = 'hi-zh-voice';
const ZH_RATE_PREF_KEY = 'hi-zh-rate';

let voicesCache: SpeechSynthesisVoice[] = [];
let speechGen = 0;
let gestureUnlocked = false;
const voiceTipsShown = new Set<string>();
const speechStoppers = new Set<() => void>();
const unlockHooks = new Set<() => void>();
const voiceChangeListeners = new Set<() => void>();
let cloudBridge: CloudTtsBridge | null = null;

export function registerCloudTtsBridge(bridge: CloudTtsBridge): void {
  cloudBridge = bridge;
}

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

export function onVoicesChanged(fn: () => void): () => void {
  voiceChangeListeners.add(fn);
  return () => {
    voiceChangeListeners.delete(fn);
  };
}

export function loadVoices(): void {
  if (!('speechSynthesis' in window)) return;
  try {
    voicesCache = window.speechSynthesis.getVoices() || [];
    voiceChangeListeners.forEach((fn) => {
      try {
        fn();
      } catch {
        // ignore
      }
    });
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
  // iOS / iPadOS WebKit 仅认可 touchend / click 为有效媒体解锁手势，使用捕获阶段确保先于按钮点击逻辑完成解锁
  window.addEventListener('touchend', unlockSpeech, { passive: true, capture: true });
  window.addEventListener('click', unlockSpeech, { passive: true, capture: true });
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

export function stopExternalAudio(): void {
  speechStoppers.forEach((fn) => {
    try {
      fn();
    } catch {
      // ignore
    }
  });
}

export function stopAllSpeech(): void {
  speechGen += 1;
  stopExternalAudio();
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

function scoreZhVoice(v: SpeechSynthesisVoice): number {
  const name = v.name || '';
  const lang = v.lang || '';
  let n = 0;
  if (/^zh[-_]?CN/i.test(lang) || /^cmn[-_]?CN/i.test(lang)) n += 50;
  if (/cmn[-_]?Hans|zh[-_]Hans/i.test(lang)) n += 25;

  // 第一梯队：神经网络 / 在线自然人声（微软晓晓/晓伊 Natural、Google 普通话）
  if (/microsoft.*(xiaoxiao|xiaoyi|yunxi|yunyang|xiaochen|xiaohan).*online|natural|neural/i.test(name)) n += 130;
  if (/google\s*普通话|google.*chinese/i.test(name)) n += 115;

  // 第二梯队：Apple Siri / Premium / Enhanced 高清本地语音
  if (/siri|premium|enhanced|增强|高品质/i.test(name)) n += 95;

  // 第三梯队：云端在线语音通常比系统基础离线语音更自然
  if (v.localService === false) n += 45;

  // 常见友好中文女声微加分（本地兜底时优先亲切女老师）
  if (/xiaoxiao|xiaoyi|yue|lili|ting-?ting|普通话|简体/i.test(name)) n += 22;
  else if (/yunxi|yunyang/i.test(name)) n += 12;

  // 惩罚明显机械感/趣味变声的旧版语音
  if (/compact|eloquence|reed|sandy|shelley|grandpa|grandma|eddy|flo|rocko|whisper|zarvox|trinoids|bubbles|boing|bells|cellos|wobble|bahh|superstar/i.test(name)) {
    n -= 45;
  }
  return n;
}

/** 列出当前设备全部可用的中国大陆普通话语音（按自然度从高到低排序） */
export function getZhVoices(): SpeechSynthesisVoice[] {
  if (!voicesCache.length) loadVoices();
  const bad = /yue|HK|TW|MO|Cantonese|粤|國語|台湾|臺灣|香港/i;
  const mainland = voicesCache.filter((v) => {
    const tag = `${v.lang || ''} ${v.name || ''}`;
    if (bad.test(tag)) return false;
    return /^(zh[-_]?CN|cmn[-_]?Hans|cmn[-_]?CN|zh[-_]Hans)/i.test(v.lang || '');
  });
  return mainland.slice().sort((a, b) => scoreZhVoice(b) - scoreZhVoice(a));
}

export function getPreferredZhVoiceName(): string {
  try {
    return window.localStorage.getItem(ZH_VOICE_PREF_KEY) || '';
  } catch {
    return '';
  }
}

export function setPreferredZhVoiceName(name: string): void {
  try {
    if (name) window.localStorage.setItem(ZH_VOICE_PREF_KEY, name);
    else window.localStorage.removeItem(ZH_VOICE_PREF_KEY);
  } catch {
    // ignore
  }
}

export function getZhSpeechRate(): number {
  try {
    const raw = parseFloat(window.localStorage.getItem(ZH_RATE_PREF_KEY) || '');
    if (Number.isFinite(raw) && raw >= 0.7 && raw <= 1.3) return raw;
  } catch {
    // ignore
  }
  return 0.96;
}

export function setZhSpeechRate(rate: number): void {
  try {
    window.localStorage.setItem(ZH_RATE_PREF_KEY, String(rate));
  } catch {
    // ignore
  }
}

export function pickZhVoice(): SpeechSynthesisVoice | null {
  const list = getZhVoices();
  if (!list.length) return null;
  const preferred = getPreferredZhVoiceName();
  if (preferred) {
    const exact = list.find((v) => v.name === preferred);
    if (exact) return exact;
  }
  return list[0];
}

function pickJaVoice(): SpeechSynthesisVoice | null {
  if (!voicesCache.length) loadVoices();
  const pool = voicesCache.filter((v) => /^ja/i.test(v.lang || ''));
  if (!pool.length) return null;
  const score = (v: SpeechSynthesisVoice): number => {
    let n = 0;
    const name = v.name || '';
    if (/natural|neural|online/i.test(name)) n += 90;
    if (/google/i.test(name)) n += 75;
    if (/siri|premium|enhanced/i.test(name)) n += 65;
    if (/nanami|keita|aria|haruka|yui|serina|daichi|asuna|nozomi/i.test(name)) n += 30;
    if (/kyoko|misaki|otoya|takumi|hikari|ryo|aoi|sakura|jun/i.test(name)) n += 15;
    if (v.localService === false) n += 25;
    if (/compact|eloquence|reed|sandy|shelley/i.test(name)) n -= 40;
    return n;
  };
  return pool.slice().sort((a, b) => score(b) - score(a))[0];
}

/** 将长中文文本按段落/句号/长逗号拆分为自然短句并赋予合适呼吸停顿，消除机械连读与 Chrome 长文截断 */
function splitZhIntoNaturalChunks(raw: string): Array<{ text: string; pauseMs: number }> {
  const cleaned = raw.replace(/\r\n/g, '\n').trim();
  if (!cleaned) return [];

  const chunks: Array<{ text: string; pauseMs: number }> = [];
  const paragraphs = cleaned.split(/\n+/).map((p) => p.trim()).filter(Boolean);

  for (let pi = 0; pi < paragraphs.length; pi++) {
    const para = paragraphs[pi];
    // 按句末标点切分，保留标点语调
    const sentences = para.match(/[^。！？!?；;]+[。！？!?；;]?/g) || [para];
    for (let si = 0; si < sentences.length; si++) {
      const sent = sentences[si].trim();
      if (!sent) continue;
      const isParaEnd = si === sentences.length - 1 && pi < paragraphs.length - 1;
      const sentencePause = isParaEnd ? 520 : 340;

      if (sent.length <= 36) {
        chunks.push({ text: sent, pauseMs: sentencePause });
      } else {
        // 超过 36 字的长句按逗号/顿号/冒号轻度分气口
        const clauses = sent.match(/[^，,、：:]+[，,、：:]?/g) || [sent];
        let buf = '';
        for (let ci = 0; ci < clauses.length; ci++) {
          const part = clauses[ci].trim();
          if (!part) continue;
          if (buf && buf.length + part.length > 34) {
            chunks.push({ text: buf, pauseMs: 170 });
            buf = part;
          } else {
            buf += part;
          }
        }
        if (buf) {
          chunks.push({ text: buf, pauseMs: sentencePause });
        }
      }
    }
  }
  return chunks;
}

export function speakSeqLocal(parts: SpeechPart[], rate?: number): void {
  if (!('speechSynthesis' in window)) {
    showVoiceTip('当前浏览器不支持语音朗读，请更换 Chrome / Safari / Edge 再试', 'unsupported');
    return;
  }
  const gen = ++speechGen;
  stopExternalAudio();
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

export function speakSeq(parts: SpeechPart[], rate?: number): void {
  if (cloudBridge && cloudBridge.speakEn(parts, rate)) return;
  speakSeqLocal(parts, rate);
}

export function speakZhLocal(text: string, rate?: number, tried?: boolean, prevGen?: number): void {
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
        if (gen === speechGen) speakZhLocal(text, rate, true, gen);
      }, 350);
      return;
    }
    showVoiceTip('没有找到中国大陆普通话语音，请到系统设置里添加「中文（简体，中国大陆）」语音后再试', 'zh');
    return;
  }
  if (gen !== speechGen) return;

  const userRate = getZhSpeechRate();
  // 短字词尊重模块传入语速（如汉字/拼音慢读 0.8），长句/作文则使用更自然的用户偏好语速
  const isLongText = text.length > 24 || /[\n。！？!?]/.test(text);
  const finalRate = isLongText ? userRate : (rate || userRate);
  const finalPitch = isLongText ? 1.03 : 1;

  try {
    stopExternalAudio();
    window.speechSynthesis.cancel();
    unlockSpeech();

    if (!isLongText) {
      const u = new SpeechSynthesisUtterance(text);
      u.voice = v;
      u.lang = 'zh-CN';
      u.rate = finalRate;
      u.pitch = finalPitch;
      u.volume = 1;
      window.speechSynthesis.speak(u);
      return;
    }

    const chunks = splitZhIntoNaturalChunks(text);
    if (!chunks.length) return;
    let idx = 0;
    const speakNext = () => {
      if (gen !== speechGen || idx >= chunks.length) return;
      const chunk = chunks[idx++];
      try {
        const u = new SpeechSynthesisUtterance(chunk.text);
        u.voice = v;
        u.lang = 'zh-CN';
        u.rate = finalRate;
        u.pitch = finalPitch;
        u.volume = 1;
        u.onend = () => {
          if (gen === speechGen && idx < chunks.length) {
            window.setTimeout(speakNext, chunk.pauseMs);
          }
        };
        u.onerror = (ev) => {
          if (gen !== speechGen || (ev && (ev.error === 'canceled' || ev.error === 'interrupted'))) return;
          if (idx < chunks.length) window.setTimeout(speakNext, 180);
        };
        window.speechSynthesis.speak(u);
      } catch {
        // ignore
      }
    };
    // 给 cancel() 留出极短缓冲，避免 Safari/Chrome 吞掉第一句开头
    window.setTimeout(speakNext, 40);
  } catch {
    // ignore
  }
}

export function speakZh(text: string, rate?: number, tried?: boolean, prevGen?: number): void {
  if (!tried && prevGen === undefined && cloudBridge && cloudBridge.speakZh(text, rate)) return;
  speakZhLocal(text, rate, tried, prevGen);
}

export function speakZhSeqLocal(parts: Array<string | SpeechPart>, rate?: number, opts: SpeechSeqOptions = {}): void {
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

export function speakZhSeq(parts: Array<string | SpeechPart>, rate?: number, opts: SpeechSeqOptions = {}): void {
  if (cloudBridge && cloudBridge.speakZhSeq(parts, rate, opts)) return;
  speakZhSeqLocal(parts, rate, opts);
}

export function speakJaPartsLocal(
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
        if (gen === speechGen) speakJaPartsLocal(parts, rate, true, gen, opts);
      }, 350);
      return;
    }
    showVoiceTip('没有找到日语语音，可在系统设置里添加日语（日本）语音后再听', 'ja');
    return;
  }
  if (gen !== speechGen) return;
  stopExternalAudio();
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
      u.rate = Math.max(0.86, itemRate);
      u.pitch = 1;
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

/**
 * 清洗日语朗读文本中用于区分、强调、词缀占位或对话分隔的连字符/破折号，
 * 避免云端/本地 TTS 将 `--` 等读作 "minus"；严格保留片假名长音符 `ー` (U+30FC) 与数字前单个负号。
 */
export function sanitizeJaSpeechText(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return trimmed;
  const cleaned = trimmed
    // 1. 开头连续 2 个及以上的连字符/破折号/波浪号（如 `--単語`、`――いいえ`）直接移除
    .replace(/^[-－−–—―─～〜~]{2,}\s*/, '')
    // 2. 开头单个连字符/破折号/波浪号（后接数字时保留负号，如 `-5度`）
    .replace(/^[-－−–—―─～〜~](?!\d)\s*/, '')
    // 3. 结尾的连字符/破折号/波浪号直接移除
    .replace(/\s*[-－−–—―─～〜~]+$/, '')
    // 4. 句中连续 2 个及以上的连字符/破折号替换为空格停顿（如 `ですか。――いいえ` -> `ですか。 いいえ`）
    .replace(/\s*[-－−–—―─]{2,}\s*/g, ' ')
    .trim();
  return cleaned || trimmed;
}

export function speakJaParts(
  parts: Array<string | SpeechPart>,
  rate?: number,
  tried?: boolean,
  prevGen?: number,
  opts: SpeechSeqOptions = {},
): void {
  const sanitizedParts = parts.map((item) =>
    typeof item === 'string'
      ? sanitizeJaSpeechText(item)
      : { ...item, text: sanitizeJaSpeechText(item.text) },
  );
  if (!tried && prevGen === undefined && cloudBridge && cloudBridge.speakJaParts(sanitizedParts, rate, opts)) return;
  speakJaPartsLocal(sanitizedParts, rate, tried, prevGen, opts);
}

export function speakJa(text: string, rate?: number, tried?: boolean): void {
  speakJaParts([text], rate, tried);
}
