import { getInt, getJson, STORAGE_KEYS } from './storage';

/**
 * 孩子端无感学习上报器：
 * - 自动合并防抖上报到 /api/telemetry（不卡顿界面）
 * - 支持离线暂存队列（localStorage['hi-sync-queue']），网络恢复自动补传
 * - 自动同步总星星、各科最高分、作文作品集和好词收藏
 */

export interface LearningEventPayload {
  module: string;
  action: string;
  title: string;
  score?: number | null;
  total?: number | null;
  stars?: number;
  detail?: string;
  createdAt?: string;
}

export interface WrongItemPayload {
  module: string;
  category?: string;
  question: string;
  correctAnswer: string;
  userAnswer?: string;
}

interface PendingQueue {
  events: LearningEventPayload[];
  wrongs: WrongItemPayload[];
  dirtySnapshot: boolean;
}

const QUEUE_KEY = 'hi-sync-queue';
const MAX_QUEUE = 60;

/** 非儿子小学学习模块（爸爸的日语馆、妹妹启蒙屋与巧虎影院），不纳入家长看板统计 */
export const EXCLUDED_PARENT_MODULES = new Set(['jp', 'baby', 'shimajiro']);

export function isSonTrackedModule(module: string): boolean {
  return Boolean(module) && !EXCLUDED_PARENT_MODULES.has(module);
}

let flushTimer: number | null = null;
let flushing = false;
let initialized = false;

function isLocalDev(): boolean {
  return window.location.hostname === '127.0.0.1' || window.location.hostname === 'localhost';
}

function loadQueue(): PendingQueue {
  const q = getJson<Partial<PendingQueue>>(QUEUE_KEY, {});
  return {
    events: Array.isArray(q.events)
      ? q.events.filter((ev) => ev && isSonTrackedModule(ev.module))
      : [],
    wrongs: Array.isArray(q.wrongs)
      ? q.wrongs.filter((w) => w && isSonTrackedModule(w.module))
      : [],
    dirtySnapshot: Boolean(q.dirtySnapshot),
  };
}

function saveQueue(q: PendingQueue): void {
  try {
    window.localStorage.setItem(
      QUEUE_KEY,
      JSON.stringify({
        events: q.events.slice(-MAX_QUEUE),
        wrongs: q.wrongs.slice(-MAX_QUEUE),
        dirtySnapshot: q.dirtySnapshot,
      }),
    );
  } catch {
    // ignore storage errors
  }
}

function collectLocalSnapshot() {
  const bestScores: Record<string, number> = {};
  try {
    const fixedKeys = [
      STORAGE_KEYS.ABC_BEST,
      STORAGE_KEYS.PY_BEST,
      STORAGE_KEYS.KATA_BEST,
      STORAGE_KEYS.ES_QUIZ_BEST,
    ];
    for (const k of fixedKeys) {
      const v = getInt(k, 0);
      if (v > 0) bestScores[k] = v;
    }
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (k && k.startsWith('math-best-')) {
        const v = getInt(k, 0);
        if (v > 0) bestScores[k] = v;
      }
    }
  } catch {
    // ignore
  }

  return {
    stars: getInt(STORAGE_KEYS.STARS, 0),
    bestScores,
    essayWorks: getJson<unknown[]>(STORAGE_KEYS.ES_WORKS, []),
    essayFavs: getJson<unknown[]>(STORAGE_KEYS.ES_FAVS, []),
  };
}

function scheduleFlush(delayMs = 1400): void {
  if (isLocalDev()) return;
  if (flushTimer !== null) window.clearTimeout(flushTimer);
  flushTimer = window.setTimeout(() => {
    flushTimer = null;
    void flushTelemetry();
  }, delayMs);
}

export async function flushTelemetry(useKeepalive = false): Promise<void> {
  if (isLocalDev() || flushing || !navigator.onLine) return;
  const q = loadQueue();
  if (!q.events.length && !q.wrongs.length && !q.dirtySnapshot) return;

  const batchEvents = q.events.slice(0, 25);
  const batchWrongs = q.wrongs.slice(0, 25);
  const includeSnap = q.dirtySnapshot;

  const payload = {
    events: batchEvents,
    wrongs: batchWrongs,
    snapshot: includeSnap ? collectLocalSnapshot() : undefined,
  };

  flushing = true;
  try {
    const res = await fetch('/api/telemetry', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      keepalive: useKeepalive,
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      const latest = loadQueue();
      latest.events = latest.events.slice(batchEvents.length);
      latest.wrongs = latest.wrongs.slice(batchWrongs.length);
      if (includeSnap) latest.dirtySnapshot = false;
      saveQueue(latest);
      if (latest.events.length || latest.wrongs.length) {
        scheduleFlush(600);
      }
    }
  } catch {
    // 离线或弱网时保留队列，等待下次联网自动重传
  } finally {
    flushing = false;
  }
}

export function recordEvent(ev: LearningEventPayload): void {
  if (!isSonTrackedModule(ev.module)) return;
  const q = loadQueue();
  q.events.push({
    ...ev,
    createdAt: ev.createdAt || new Date().toISOString(),
  });
  q.dirtySnapshot = true;
  saveQueue(q);
  scheduleFlush(ev.action.includes('finish') || ev.action === 'essay-save' ? 300 : 1500);
}

export function recordWrong(item: WrongItemPayload): void {
  if (!isSonTrackedModule(item.module)) return;
  const q = loadQueue();
  q.wrongs.push(item);
  saveQueue(q);
  scheduleFlush(1000);
}

export function syncSnapshot(): void {
  const q = loadQueue();
  q.dirtySnapshot = true;
  saveQueue(q);
  scheduleFlush(1500);
}

export function initTelemetrySync(): void {
  if (initialized) return;
  initialized = true;
  window.addEventListener('online', () => {
    void flushTelemetry();
  });
  window.addEventListener('pagehide', () => {
    void flushTelemetry(true);
  });
  // 页面打开时顺手补传上次未同步的离线数据
  scheduleFlush(2500);
}
