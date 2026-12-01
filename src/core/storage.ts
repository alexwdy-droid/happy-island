/** 统一本地存储层：100% 兼容原单文件全部 localStorage 键名，并预留云同步扩展口 */

export const STORAGE_KEYS = {
  STARS: 'abc-stars',
  ABC_BEST: 'abc-best',
  ES_FAVS: 'es-favs',
  ES_QUIZ_BEST: 'es-quiz-best',
  ES_WORKS: 'es-works',
  KATA_BEST: 'kata-best',
  PY_BEST: 'py-best',
  PY_FULL_COUNT: 'py-full-count',
  PY_GIFT_TIMES: 'py-gift-times',
} as const;

export function getItem(key: string, fallback = ''): string {
  try {
    const v = window.localStorage.getItem(key);
    return v === null ? fallback : v;
  } catch {
    return fallback;
  }
}

export function setItem(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // ignore storage quota / privacy mode errors
  }
}

export function getInt(key: string, fallback = 0): number {
  const n = parseInt(getItem(key, String(fallback)), 10);
  return Number.isNaN(n) ? fallback : n;
}

export function setInt(key: string, value: number): void {
  setItem(key, String(value));
}

export function getJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function setJson<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore
  }
}
