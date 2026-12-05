import {
  canRecordSonProgress,
  getActingAsHeader,
  setFamilyRole,
  subscribeFamilyProfile,
  type FamilyRole,
} from './profile';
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

export interface DadMission {
  id: string;
  date: string;
  title: string;
  note: string;
  targetModule: string;
  rewardStars: number;
  completedAt: string | null;
  updatedAt: string;
}

interface PendingQueue {
  events: LearningEventPayload[];
  wrongs: WrongItemPayload[];
  dirtySnapshot: boolean;
  pendingStarsDelta: number;
  pendingCompleteMissionId?: string;
}

const QUEUE_KEY = 'hi-sync-queue';
const MISSION_CACHE_KEY = 'hi-dad-mission-v1';
const MAX_QUEUE = 60;

/** 非儿子小学学习模块（爸爸的日语馆、妹妹启蒙屋与巧虎动画影院），不纳入家长看板统计 */
export const EXCLUDED_PARENT_MODULES = new Set(['jp', 'menkyo', 'baby', 'shimajiro']);

export function isSonTrackedModule(module: string): boolean {
  return Boolean(module) && !EXCLUDED_PARENT_MODULES.has(module);
}

let flushTimer: number | null = null;
let flushing = false;
let initialized = false;
let lastStarPullAt = 0;
let starApplier: ((nextStars: number) => void) | null = null;
const missionListeners = new Set<(m: DadMission | null) => void>();

export function registerStarApplier(fn: (nextStars: number) => void): void {
  starApplier = fn;
}

export function getCachedDadMission(): DadMission | null {
  try {
    const raw = window.localStorage.getItem(MISSION_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<DadMission> | null;
    if (!parsed || typeof parsed !== 'object' || !parsed.id || !parsed.title) return null;
    return parsed as DadMission;
  } catch {
    return null;
  }
}

function setCachedDadMission(next: DadMission | null): void {
  try {
    if (next) {
      window.localStorage.setItem(MISSION_CACHE_KEY, JSON.stringify(next));
    } else {
      window.localStorage.removeItem(MISSION_CACHE_KEY);
    }
  } catch {
    // ignore storage errors
  }
  for (const fn of missionListeners) {
    try {
      fn(next);
    } catch {
      // ignore listener errors
    }
  }
}

export function subscribeDadMission(fn: (m: DadMission | null) => void): () => void {
  missionListeners.add(fn);
  return () => {
    missionListeners.delete(fn);
  };
}

function isLocalDev(): boolean {
  return window.location.hostname === '127.0.0.1' || window.location.hostname === 'localhost';
}

function loadQueue(): PendingQueue {
  const q = getJson<Partial<PendingQueue>>(QUEUE_KEY, {});
  const delta =
    typeof q.pendingStarsDelta === 'number' && Number.isFinite(q.pendingStarsDelta) && q.pendingStarsDelta > 0
      ? Math.floor(q.pendingStarsDelta)
      : 0;
  return {
    events: Array.isArray(q.events)
      ? q.events.filter((ev) => ev && isSonTrackedModule(ev.module))
      : [],
    wrongs: Array.isArray(q.wrongs)
      ? q.wrongs.filter((w) => w && isSonTrackedModule(w.module))
      : [],
    dirtySnapshot: Boolean(q.dirtySnapshot),
    pendingStarsDelta: delta,
    pendingCompleteMissionId:
      typeof q.pendingCompleteMissionId === 'string' && q.pendingCompleteMissionId.trim()
        ? q.pendingCompleteMissionId.trim()
        : undefined,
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
        pendingStarsDelta: Math.max(0, Math.floor(q.pendingStarsDelta || 0)),
        pendingCompleteMissionId: q.pendingCompleteMissionId || undefined,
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

function clearPendingQueue(): void {
  try {
    window.localStorage.removeItem(QUEUE_KEY);
  } catch {
    // ignore
  }
}

function scheduleFlush(delayMs = 1400): void {
  if (isLocalDev() || !canRecordSonProgress()) return;
  if (flushTimer !== null) window.clearTimeout(flushTimer);
  flushTimer = window.setTimeout(() => {
    flushTimer = null;
    void flushTelemetry();
  }, delayMs);
}

export async function pullCloudStars(force = false): Promise<DadMission | null> {
  if (isLocalDev() || !navigator.onLine) return getCachedDadMission();
  const now = Date.now();
  if (!force && now - lastStarPullAt < 20_000) return getCachedDadMission();
  lastStarPullAt = now;
  try {
    const res = await fetch('/api/telemetry', {
      method: 'GET',
      cache: 'no-store',
      credentials: 'same-origin',
    });
    if (!res.ok) return getCachedDadMission();
    const data = (await res.json()) as {
      ok?: boolean;
      configured?: boolean;
      role?: FamilyRole | null;
      stars?: number;
      dadMission?: DadMission | null;
    };
    if (data.ok && data.role) {
      setFamilyRole(data.role);
    }
    const q = loadQueue();
    if (data.ok && data.configured && typeof data.stars === 'number' && Number.isFinite(data.stars)) {
      const pending = canRecordSonProgress() ? q.pendingStarsDelta : 0;
      starApplier?.(Math.max(0, Math.floor(data.stars)) + pending);
    }
    if (data.ok && data.configured && 'dadMission' in data) {
      let mission = data.dadMission ?? null;
      // 若本地已离线点完成该任务，保持已完成展示直到补传落库
      if (
        canRecordSonProgress() &&
        mission &&
        q.pendingCompleteMissionId &&
        mission.id === q.pendingCompleteMissionId &&
        !mission.completedAt
      ) {
        mission = { ...mission, completedAt: new Date().toISOString() };
      }
      setCachedDadMission(mission);
      return mission;
    }
  } catch {
    // 离线时静默保留本地显示
  }
  return getCachedDadMission();
}

export async function refreshDadMission(): Promise<DadMission | null> {
  return pullCloudStars(true);
}

export function completeDadMission(mission: DadMission): void {
  if (!canRecordSonProgress()) return;
  const nowIso = new Date().toISOString();
  const completed: DadMission = {
    ...mission,
    completedAt: mission.completedAt || nowIso,
    updatedAt: nowIso,
  };
  setCachedDadMission(completed);

  const q = loadQueue();
  q.pendingCompleteMissionId = mission.id;
  q.events.push({
    module: isSonTrackedModule(mission.targetModule) ? mission.targetModule : 'exam',
    action: 'mission-finish',
    title: `完成爸爸任务：${mission.title}`,
    stars: mission.rewardStars,
    detail: mission.note || '首页打卡完成爸爸的每日小任务',
    createdAt: nowIso,
  });
  q.dirtySnapshot = true;
  saveQueue(q);
  scheduleFlush(250);
}

export async function flushTelemetry(useKeepalive = false): Promise<void> {
  if (isLocalDev() || flushing || !navigator.onLine || !canRecordSonProgress()) return;
  const q = loadQueue();
  if (
    !q.events.length &&
    !q.wrongs.length &&
    !q.dirtySnapshot &&
    q.pendingStarsDelta <= 0 &&
    !q.pendingCompleteMissionId
  ) {
    return;
  }

  const batchEvents = q.events.slice(0, 25);
  const batchWrongs = q.wrongs.slice(0, 25);
  const batchStarsDelta = Math.min(500, q.pendingStarsDelta);
  const batchCompleteMissionId = q.pendingCompleteMissionId;
  const includeSnap = q.dirtySnapshot || batchStarsDelta > 0;

  const payload = {
    events: batchEvents,
    wrongs: batchWrongs,
    starsDelta: batchStarsDelta,
    completeMissionId: batchCompleteMissionId,
    snapshot: includeSnap ? collectLocalSnapshot() : undefined,
  };

  flushing = true;
  try {
    const res = await fetch('/api/telemetry', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getActingAsHeader() },
      credentials: 'same-origin',
      keepalive: useKeepalive,
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      const resp = (await res.json().catch(() => ({}))) as {
        configured?: boolean;
        ignored?: boolean;
        stars?: number;
        dadMission?: DadMission | null;
      };
      if (resp.ignored) {
        clearPendingQueue();
        return;
      }
      const latest = loadQueue();
      latest.events = latest.events.slice(batchEvents.length);
      latest.wrongs = latest.wrongs.slice(batchWrongs.length);
      latest.pendingStarsDelta = Math.max(0, latest.pendingStarsDelta - batchStarsDelta);
      if (includeSnap) latest.dirtySnapshot = false;
      if (batchCompleteMissionId && latest.pendingCompleteMissionId === batchCompleteMissionId) {
        latest.pendingCompleteMissionId = undefined;
      }
      saveQueue(latest);

      if (resp.configured && typeof resp.stars === 'number' && Number.isFinite(resp.stars)) {
        lastStarPullAt = Date.now();
        starApplier?.(Math.max(0, Math.floor(resp.stars)) + latest.pendingStarsDelta);
      }
      if (resp.configured && 'dadMission' in resp) {
        setCachedDadMission(resp.dadMission ?? null);
      }

      if (
        latest.events.length ||
        latest.wrongs.length ||
        latest.pendingStarsDelta > 0 ||
        latest.pendingCompleteMissionId
      ) {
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
  if (!canRecordSonProgress()) return;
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
  if (!canRecordSonProgress()) return;
  if (!isSonTrackedModule(item.module)) return;
  const q = loadQueue();
  q.wrongs.push(item);
  saveQueue(q);
  scheduleFlush(1000);
}

export function recordStarsDelta(delta: number): void {
  if (!canRecordSonProgress()) return;
  const n = Math.floor(delta);
  if (n <= 0) return;
  const q = loadQueue();
  q.pendingStarsDelta += n;
  q.dirtySnapshot = true;
  saveQueue(q);
  scheduleFlush(900);
}

export function syncSnapshot(): void {
  if (!canRecordSonProgress()) return;
  const q = loadQueue();
  q.dirtySnapshot = true;
  saveQueue(q);
  scheduleFlush(1500);
}

export function initTelemetrySync(): void {
  if (initialized) return;
  initialized = true;
  subscribeFamilyProfile(() => {
    if (!canRecordSonProgress()) {
      clearPendingQueue();
    }
  });
  window.addEventListener('online', () => {
    void flushTelemetry().finally(() => void pullCloudStars(true));
  });
  window.addEventListener('pagehide', () => {
    void flushTelemetry(true);
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      void pullCloudStars();
    }
  });
  // 页面打开时先对齐云端星星余额（同步家长兑换/清零与角色），再补传上次离线数据
  window.setTimeout(() => {
    void pullCloudStars(true);
  }, 400);
  scheduleFlush(2200);
}
