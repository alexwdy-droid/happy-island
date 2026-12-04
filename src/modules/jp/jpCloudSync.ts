import type { SrsCard } from './jpSrs';
import type { JlptTier, VocabProgressState } from './jpVocabStore';

const DELETED_SRS_KEY = 'hi-jp-srs-deleted-v1';

export type JpCloudSyncStatus = 'local' | 'syncing' | 'synced' | 'offline';

export interface JpFullSyncState {
  courseDone: string[];
  vocabProgress: VocabProgressState;
  srsCards: SrsCard[];
  deletedSrsMap: Record<string, number>;
  updatedAt?: string | null;
}

function isLocalDev(): boolean {
  return window.location.hostname === '127.0.0.1' || window.location.hostname === 'localhost';
}

export function loadDeletedSrsMap(): Record<string, number> {
  try {
    const raw = window.localStorage.getItem(DELETED_SRS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, number>) : {};
  } catch {
    return {};
  }
}

export function saveDeletedSrsMap(map: Record<string, number>): void {
  try {
    const trimmed = Object.fromEntries(
      Object.entries(map)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 300),
    );
    window.localStorage.setItem(DELETED_SRS_KEY, JSON.stringify(trimmed));
  } catch {
    // ignore
  }
}

export function markSrsCardDeleted(id: string): Record<string, number> {
  const map = loadDeletedSrsMap();
  map[id] = Date.now();
  saveDeletedSrsMap(map);
  return map;
}

export function normalizeCloudVocab(raw: Partial<VocabProgressState> | undefined): VocabProgressState {
  const validTiers: JlptTier[] = ['N5', 'N4', 'N3', 'N2', 'N1'];
  const tier: JlptTier =
    raw?.activeTier && validTiers.includes(raw.activeTier) ? raw.activeTier : 'N5';
  return {
    learned: raw?.learned && typeof raw.learned === 'object' ? raw.learned : {},
    dailyGoal:
      typeof raw?.dailyGoal === 'number' && raw.dailyGoal >= 5 ? Math.floor(raw.dailyGoal) : 15,
    todayDate: typeof raw?.todayDate === 'string' ? raw.todayDate : '',
    todayNewIds: Array.isArray(raw?.todayNewIds) ? raw!.todayNewIds : [],
    streakDays: Number.isFinite(Number(raw?.streakDays)) ? Number(raw?.streakDays) : 0,
    lastStudyDate: typeof raw?.lastStudyDate === 'string' ? raw.lastStudyDate : '',
    activeTier: tier,
    activeUnitByTier: {
      N5: Number(raw?.activeUnitByTier?.N5 || 0),
      N4: Number(raw?.activeUnitByTier?.N4 || 0),
      N3: Number(raw?.activeUnitByTier?.N3 || 0),
      N2: Number(raw?.activeUnitByTier?.N2 || 0),
      N1: Number(raw?.activeUnitByTier?.N1 || 0),
    },
  };
}

/** 与云端 Neon Postgres 双向合并爸爸的日语馆进度（支持跨设备与离线恢复） */
export async function syncJpStateWithCloud(
  local: JpFullSyncState,
  opts?: { keepalive?: boolean },
): Promise<{ status: JpCloudSyncStatus; state?: JpFullSyncState }> {
  if (isLocalDev()) {
    return { status: 'local' };
  }
  if (!navigator.onLine) {
    return { status: 'offline' };
  }

  try {
    const res = await fetch('/api/jp-sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      cache: 'no-store',
      keepalive: Boolean(opts?.keepalive),
      body: JSON.stringify({
        courseDone: local.courseDone,
        vocabProgress: local.vocabProgress,
        srsCards: local.srsCards,
        deletedSrsMap: local.deletedSrsMap,
      }),
    });
    if (!res.ok) return { status: 'offline' };
    const json = (await res.json()) as {
      ok?: boolean;
      configured?: boolean;
      state?: {
        courseDone?: string[];
        vocabProgress?: Partial<VocabProgressState>;
        srsCards?: SrsCard[];
        deletedSrsMap?: Record<string, number>;
        updatedAt?: string | null;
      };
    };
    if (!json.ok) return { status: 'offline' };
    if (!json.configured || !json.state) return { status: 'local' };

    return {
      status: 'synced',
      state: {
        courseDone: Array.isArray(json.state.courseDone) ? json.state.courseDone : local.courseDone,
        vocabProgress: normalizeCloudVocab(json.state.vocabProgress),
        srsCards: Array.isArray(json.state.srsCards) ? json.state.srsCards : local.srsCards,
        deletedSrsMap:
          json.state.deletedSrsMap && typeof json.state.deletedSrsMap === 'object'
            ? json.state.deletedSrsMap
            : local.deletedSrsMap,
        updatedAt: json.state.updatedAt || null,
      },
    };
  } catch {
    return { status: 'offline' };
  }
}
