import { metric } from '@vercel/functions';
import { canRequestWriteDadData } from './_lib/auth.js';
import { ensureSchema, getSql, isDbConfigured, jsonResponse } from './_lib/db.js';

interface VocabProgressRecordPayload {
  status: 'learning' | 'mastered';
  jlpt: 'N5' | 'N4' | 'N3' | 'N2' | 'N1';
  updatedAt: string;
}

interface VocabProgressPayload {
  learned?: Record<string, VocabProgressRecordPayload>;
  dailyGoal?: number;
  todayDate?: string;
  todayNewIds?: string[];
  streakDays?: number;
  lastStudyDate?: string;
  activeTier?: string;
  activeUnitByTier?: Record<string, number>;
}

interface SrsCardPayload {
  id: string;
  level?: string;
  kind?: string;
  jpRuby?: string;
  jpPlain?: string;
  zh?: string;
  note?: string;
  altRegister?: string;
  reps?: number;
  intervalDays?: number;
  ease?: number;
  dueAt?: number;
  addedAt?: number;
}

interface JpSyncPayload {
  courseDone?: string[];
  vocabProgress?: VocabProgressPayload;
  srsCards?: SrsCardPayload[];
  deletedSrsMap?: Record<string, number>;
}

const VALID_TIERS = new Set(['N5', 'N4', 'N3', 'N2', 'N1']);

function sanitizeStringArray(arr: unknown, maxLen: number, maxStr = 64): string[] {
  if (!Array.isArray(arr)) return [];
  const out: string[] = [];
  const seen = new Set<string>();
  for (const x of arr) {
    const s = String(x ?? '').trim().slice(0, maxStr);
    if (!s || seen.has(s)) continue;
    seen.add(s);
    out.push(s);
    if (out.length >= maxLen) break;
  }
  return out;
}

function sanitizeDeletedMap(raw: unknown): Record<string, number> {
  if (!raw || typeof raw !== 'object') return {};
  const entries = Object.entries(raw as Record<string, unknown>)
    .map(([k, v]) => [String(k).slice(0, 80), Number(v) || 0] as const)
    .filter(([k, ts]) => Boolean(k) && ts > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 300);
  return Object.fromEntries(entries);
}

function sanitizeLearnedMap(raw: unknown): Record<string, VocabProgressRecordPayload> {
  if (!raw || typeof raw !== 'object') return {};
  const out: Record<string, VocabProgressRecordPayload> = {};
  let count = 0;
  for (const [id, val] of Object.entries(raw as Record<string, unknown>)) {
    if (count >= 12000) break;
    const key = String(id || '').trim().slice(0, 64);
    if (!key || !val || typeof val !== 'object') continue;
    const rec = val as Partial<VocabProgressRecordPayload>;
    const jlpt =
      rec.jlpt && VALID_TIERS.has(rec.jlpt)
        ? (rec.jlpt as 'N5' | 'N4' | 'N3' | 'N2' | 'N1')
        : 'N5';
    out[key] = {
      status: rec.status === 'mastered' ? 'mastered' : 'learning',
      jlpt,
      updatedAt: typeof rec.updatedAt === 'string' ? rec.updatedAt.slice(0, 20) : '',
    };
    count += 1;
  }
  return out;
}

function sanitizeVocabProgress(raw: unknown): Required<VocabProgressPayload> {
  const p = raw && typeof raw === 'object' ? (raw as VocabProgressPayload) : {};
  const learned = sanitizeLearnedMap(p.learned);
  const dailyGoal =
    Number.isFinite(Number(p.dailyGoal)) && Number(p.dailyGoal) >= 5 && Number(p.dailyGoal) <= 100
      ? Math.floor(Number(p.dailyGoal))
      : 15;
  const todayDate = typeof p.todayDate === 'string' ? p.todayDate.slice(0, 10) : '';
  const todayNewIds = sanitizeStringArray(p.todayNewIds, 300, 64);
  const streakDays = Number.isFinite(Number(p.streakDays)) ? Math.max(0, Math.floor(Number(p.streakDays))) : 0;
  const lastStudyDate = typeof p.lastStudyDate === 'string' ? p.lastStudyDate.slice(0, 10) : '';
  const activeTier =
    typeof p.activeTier === 'string' && VALID_TIERS.has(p.activeTier) ? p.activeTier : 'N5';
  const rawUnits =
    p.activeUnitByTier && typeof p.activeUnitByTier === 'object' ? p.activeUnitByTier : {};
  const activeUnitByTier: Record<string, number> = {
    N5: Math.max(0, Math.floor(Number(rawUnits.N5) || 0)),
    N4: Math.max(0, Math.floor(Number(rawUnits.N4) || 0)),
    N3: Math.max(0, Math.floor(Number(rawUnits.N3) || 0)),
    N2: Math.max(0, Math.floor(Number(rawUnits.N2) || 0)),
    N1: Math.max(0, Math.floor(Number(rawUnits.N1) || 0)),
  };
  return {
    learned,
    dailyGoal,
    todayDate,
    todayNewIds,
    streakDays,
    lastStudyDate,
    activeTier,
    activeUnitByTier,
  };
}

const VALID_LEVELS = new Set(['L1', 'L2', 'L3']);
const VALID_KINDS = new Set(['sentence', 'speaking', 'kanji', 'grammar', 'custom']);

function sanitizeSrsCards(raw: unknown): SrsCardPayload[] {
  if (!Array.isArray(raw)) return [];
  const out: SrsCardPayload[] = [];
  const seen = new Set<string>();
  const now = Date.now();
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const c = item as SrsCardPayload;
    const id = String(c.id || '').trim().slice(0, 80);
    if (!id || seen.has(id)) continue;
    seen.add(id);
    const level = typeof c.level === 'string' && VALID_LEVELS.has(c.level) ? c.level : 'L1';
    const kind = typeof c.kind === 'string' && VALID_KINDS.has(c.kind) ? c.kind : 'sentence';
    out.push({
      id,
      level,
      kind,
      jpRuby: String(c.jpRuby || '').slice(0, 320),
      jpPlain: String(c.jpPlain || '').slice(0, 200),
      zh: String(c.zh || '').slice(0, 200),
      note: c.note ? String(c.note).slice(0, 240) : undefined,
      altRegister: c.altRegister ? String(c.altRegister).slice(0, 200) : undefined,
      reps: Number.isFinite(Number(c.reps)) ? Math.max(0, Math.floor(Number(c.reps))) : 0,
      intervalDays: Number.isFinite(Number(c.intervalDays)) ? Math.max(0, Number(c.intervalDays)) : 0,
      ease: Number.isFinite(Number(c.ease)) ? Number(c.ease) : 2.3,
      dueAt: Number.isFinite(Number(c.dueAt)) ? Number(c.dueAt) : now,
      addedAt: Number.isFinite(Number(c.addedAt)) ? Number(c.addedAt) : now,
    });
    if (out.length >= 600) break;
  }
  return out;
}

function mergeVocabProgress(
  existing: Required<VocabProgressPayload>,
  incoming: Required<VocabProgressPayload>,
): Required<VocabProgressPayload> {
  const learned: Record<string, VocabProgressRecordPayload> = { ...existing.learned };
  for (const [id, rec] of Object.entries(incoming.learned)) {
    const prev = learned[id];
    if (!prev) {
      learned[id] = rec;
    } else if (rec.status === 'mastered' && prev.status !== 'mastered') {
      learned[id] = rec;
    } else if (rec.updatedAt >= prev.updatedAt) {
      learned[id] = rec;
    }
  }

  let todayDate = existing.todayDate;
  let todayNewIds = existing.todayNewIds;
  if (incoming.todayDate > existing.todayDate) {
    todayDate = incoming.todayDate;
    todayNewIds = incoming.todayNewIds;
  } else if (incoming.todayDate === existing.todayDate) {
    todayNewIds = Array.from(new Set([...existing.todayNewIds, ...incoming.todayNewIds])).slice(0, 300);
  }

  let lastStudyDate = existing.lastStudyDate;
  let streakDays = existing.streakDays;
  if (incoming.lastStudyDate > existing.lastStudyDate) {
    lastStudyDate = incoming.lastStudyDate;
    streakDays = Math.max(incoming.streakDays, existing.streakDays);
  } else if (incoming.lastStudyDate === existing.lastStudyDate) {
    streakDays = Math.max(existing.streakDays, incoming.streakDays);
  }

  const activeUnitByTier: Record<string, number> = {
    N5: Math.max(existing.activeUnitByTier.N5 || 0, incoming.activeUnitByTier.N5 || 0),
    N4: Math.max(existing.activeUnitByTier.N4 || 0, incoming.activeUnitByTier.N4 || 0),
    N3: Math.max(existing.activeUnitByTier.N3 || 0, incoming.activeUnitByTier.N3 || 0),
    N2: Math.max(existing.activeUnitByTier.N2 || 0, incoming.activeUnitByTier.N2 || 0),
    N1: Math.max(existing.activeUnitByTier.N1 || 0, incoming.activeUnitByTier.N1 || 0),
  };

  return {
    learned,
    dailyGoal: incoming.dailyGoal || existing.dailyGoal || 15,
    todayDate,
    todayNewIds,
    streakDays,
    lastStudyDate,
    activeTier: incoming.activeTier || existing.activeTier || 'N5',
    activeUnitByTier,
  };
}

function cardTimestamp(c: SrsCardPayload): number {
  return Math.max(Number(c.addedAt || 0), Number(c.dueAt || 0));
}

function mergeSrs(
  existingCards: SrsCardPayload[],
  incomingCards: SrsCardPayload[],
  existingDel: Record<string, number>,
  incomingDel: Record<string, number>,
): { srsCards: SrsCardPayload[]; deletedSrsMap: Record<string, number> } {
  const deletedSrsMap: Record<string, number> = { ...existingDel };
  for (const [id, ts] of Object.entries(incomingDel)) {
    deletedSrsMap[id] = Math.max(deletedSrsMap[id] || 0, ts);
  }

  const cardMap = new Map<string, SrsCardPayload>();
  for (const c of existingCards) cardMap.set(c.id, c);
  for (const c of incomingCards) {
    const prev = cardMap.get(c.id);
    if (!prev) {
      cardMap.set(c.id, c);
    } else {
      const prevReps = prev.reps || 0;
      const nextReps = c.reps || 0;
      const prevDue = prev.dueAt || 0;
      const nextDue = c.dueAt || 0;
      if (nextReps > prevReps || (nextReps === prevReps && nextDue >= prevDue)) {
        cardMap.set(c.id, c);
      }
    }
  }

  const srsCards = Array.from(cardMap.values())
    .filter((c) => {
      const delAt = deletedSrsMap[c.id] || 0;
      if (!delAt) return true;
      return Number(c.addedAt || 0) > delAt || cardTimestamp(c) > delAt + 3600_000;
    })
    .slice(0, 600);

  return { srsCards, deletedSrsMap: sanitizeDeletedMap(deletedSrsMap) };
}

export async function GET(): Promise<Response> {
  if (!isDbConfigured()) {
    return jsonResponse({ ok: true, configured: false });
  }
  try {
    await ensureSchema();
    const sql = getSql();
    const rows = await sql`
      SELECT course_done, vocab_progress, srs_cards, deleted_srs_map, updated_at
      FROM dad_jp_state
      WHERE profile_id = 'dad'
      LIMIT 1
    `;
    const row = rows[0];
    return jsonResponse({
      ok: true,
      configured: true,
      state: {
        courseDone: sanitizeStringArray(row?.course_done, 60, 32),
        vocabProgress: sanitizeVocabProgress(row?.vocab_progress),
        srsCards: sanitizeSrsCards(row?.srs_cards),
        deletedSrsMap: sanitizeDeletedMap(row?.deleted_srs_map),
        updatedAt: row?.updated_at || null,
      },
    });
  } catch (err) {
    console.error('[api/jp-sync GET] failed:', err);
    return jsonResponse({ ok: false, error: 'Failed to load jp progress' }, 500);
  }
}

export async function POST(request: Request): Promise<Response> {
  const startMs = Date.now();
  if (!isDbConfigured()) {
    return jsonResponse({ ok: true, configured: false });
  }
  const gate = canRequestWriteDadData(request);

  let body: JpSyncPayload = {};
  if (gate.allowed) {
    try {
      body = (await request.json()) as JpSyncPayload;
    } catch {
      return jsonResponse({ ok: false, error: 'Invalid JSON' }, 400);
    }
  }

  try {
    await ensureSchema();
    const sql = getSql();

    const rows = await sql`
      SELECT course_done, vocab_progress, srs_cards, deleted_srs_map, updated_at
      FROM dad_jp_state
      WHERE profile_id = 'dad'
      LIMIT 1
    `;
    const row = rows[0];

    const existingCourse = sanitizeStringArray(row?.course_done, 60, 32);
    const existingVocab = sanitizeVocabProgress(row?.vocab_progress);
    const existingCards = sanitizeSrsCards(row?.srs_cards);
    const existingDel = sanitizeDeletedMap(row?.deleted_srs_map);

    // 非爸爸账号仅只读返回云端快照，绝不覆盖爸爸的日语学习历史
    if (!gate.allowed) {
      return jsonResponse({
        ok: true,
        configured: true,
        readOnly: true,
        role: gate.role,
        state: {
          courseDone: existingCourse,
          vocabProgress: existingVocab,
          srsCards: existingCards,
          deletedSrsMap: existingDel,
          updatedAt: row?.updated_at || null,
        },
      });
    }

    const incomingCourse = sanitizeStringArray(body.courseDone, 60, 32);
    const mergedCourse = Array.from(new Set([...existingCourse, ...incomingCourse])).sort();

    const incomingVocab = sanitizeVocabProgress(body.vocabProgress);
    const mergedVocab = mergeVocabProgress(existingVocab, incomingVocab);

    const incomingCards = sanitizeSrsCards(body.srsCards);
    const incomingDel = sanitizeDeletedMap(body.deletedSrsMap);
    const { srsCards: mergedCards, deletedSrsMap: mergedDel } = mergeSrs(
      existingCards,
      incomingCards,
      existingDel,
      incomingDel,
    );

    const saved = await sql`
      INSERT INTO dad_jp_state (profile_id, course_done, vocab_progress, srs_cards, deleted_srs_map, updated_at)
      VALUES (
        'dad',
        ${JSON.stringify(mergedCourse)}::jsonb,
        ${JSON.stringify(mergedVocab)}::jsonb,
        ${JSON.stringify(mergedCards)}::jsonb,
        ${JSON.stringify(mergedDel)}::jsonb,
        NOW()
      )
      ON CONFLICT (profile_id) DO UPDATE SET
        course_done = EXCLUDED.course_done,
        vocab_progress = EXCLUDED.vocab_progress,
        srs_cards = EXCLUDED.srs_cards,
        deleted_srs_map = EXCLUDED.deleted_srs_map,
        updated_at = NOW()
      RETURNING updated_at
    `;

    metric('jp_sync.save', 1, { status: 'ok' });
    metric('jp_sync.duration_ms', Date.now() - startMs);

    return jsonResponse({
      ok: true,
      configured: true,
      state: {
        courseDone: mergedCourse,
        vocabProgress: mergedVocab,
        srsCards: mergedCards,
        deletedSrsMap: mergedDel,
        updatedAt: saved[0]?.updated_at || new Date().toISOString(),
      },
    });
  } catch (err) {
    console.error('[api/jp-sync POST] failed:', err);
    metric('jp_sync.save', 1, { status: 'error' });
    return jsonResponse({ ok: false, error: 'Failed to save jp progress' }, 500);
  }
}
