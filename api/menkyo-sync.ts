import { metric } from '@vercel/functions';
import { canRequestWriteDadData } from './_lib/auth.js';
import { ensureSchema, getSql, isDbConfigured, jsonResponse } from './_lib/db.js';

export interface MenkyoWrongRecord {
  wrongCount: number;
  streak: number;
  lastWrongAt: number;
  updatedAt: number;
  /** 若为 true 表示已连续答对 2 次移出错题本 */
  cleared?: boolean;
}

export interface MenkyoExamRecord {
  id: string;
  date: string;
  score: number;
  total: number;
  passed: boolean;
  durationSec: number;
  wrongIds: string[];
}

export interface MenkyoStatsRecord {
  answeredIds: string[];
  correctIds: string[];
  totalAnswered: number;
  totalCorrect: number;
  updatedAt: number;
}

export interface MenkyoSyncPayload {
  stats?: Partial<MenkyoStatsRecord>;
  wrongs?: Record<string, MenkyoWrongRecord>;
  flagged?: string[];
  exams?: MenkyoExamRecord[];
}

function sanitizeStringArray(arr: unknown, maxLen: number, maxStr = 32): string[] {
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

function sanitizeStats(raw: unknown): MenkyoStatsRecord {
  const obj = raw && typeof raw === 'object' ? (raw as Partial<MenkyoStatsRecord>) : {};
  const answeredIds = sanitizeStringArray(obj.answeredIds, 1200, 32);
  const correctIds = sanitizeStringArray(obj.correctIds, 1200, 32);
  const totalAnswered = Math.max(
    answeredIds.length,
    Number.isFinite(Number(obj.totalAnswered)) ? Math.max(0, Math.floor(Number(obj.totalAnswered))) : 0,
  );
  const totalCorrect = Math.max(
    correctIds.length,
    Number.isFinite(Number(obj.totalCorrect)) ? Math.max(0, Math.floor(Number(obj.totalCorrect))) : 0,
  );
  const updatedAt = Number.isFinite(Number(obj.updatedAt)) ? Number(obj.updatedAt) : 0;
  return { answeredIds, correctIds, totalAnswered, totalCorrect, updatedAt };
}

function sanitizeWrongs(raw: unknown): Record<string, MenkyoWrongRecord> {
  if (!raw || typeof raw !== 'object') return {};
  const out: Record<string, MenkyoWrongRecord> = {};
  let count = 0;
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    const id = String(k).trim().slice(0, 32);
    if (!id || !v || typeof v !== 'object') continue;
    const rec = v as Partial<MenkyoWrongRecord>;
    out[id] = {
      wrongCount: Math.max(1, Math.floor(Number(rec.wrongCount) || 1)),
      streak: Math.max(0, Math.floor(Number(rec.streak) || 0)),
      lastWrongAt: Number.isFinite(Number(rec.lastWrongAt)) ? Number(rec.lastWrongAt) : 0,
      updatedAt: Number.isFinite(Number(rec.updatedAt)) ? Number(rec.updatedAt) : 0,
      cleared: Boolean(rec.cleared),
    };
    count += 1;
    if (count >= 1200) break;
  }
  return out;
}

function sanitizeExams(raw: unknown): MenkyoExamRecord[] {
  if (!Array.isArray(raw)) return [];
  const out: MenkyoExamRecord[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const r = item as Partial<MenkyoExamRecord>;
    const id = String(r.id ?? '').trim().slice(0, 48);
    if (!id || seen.has(id)) continue;
    seen.add(id);
    const total = Math.max(1, Math.min(200, Math.floor(Number(r.total) || 50)));
    const score = Math.max(0, Math.min(total, Math.floor(Number(r.score) || 0)));
    out.push({
      id,
      date: String(r.date ?? '').slice(0, 32),
      score,
      total,
      passed: Boolean(r.passed),
      durationSec: Math.max(0, Math.min(7200, Math.floor(Number(r.durationSec) || 0))),
      wrongIds: sanitizeStringArray(r.wrongIds, 100, 32),
    });
    if (out.length >= 60) break;
  }
  return out;
}

function mergeStats(a: MenkyoStatsRecord, b: MenkyoStatsRecord): MenkyoStatsRecord {
  const answeredIds = Array.from(new Set([...a.answeredIds, ...b.answeredIds])).slice(0, 1200);
  const correctIds = Array.from(new Set([...a.correctIds, ...b.correctIds])).slice(0, 1200);
  return {
    answeredIds,
    correctIds,
    totalAnswered: Math.max(a.totalAnswered, b.totalAnswered, answeredIds.length),
    totalCorrect: Math.max(a.totalCorrect, b.totalCorrect, correctIds.length),
    updatedAt: Math.max(a.updatedAt, b.updatedAt, Date.now()),
  };
}

function mergeWrongs(
  a: Record<string, MenkyoWrongRecord>,
  b: Record<string, MenkyoWrongRecord>,
): Record<string, MenkyoWrongRecord> {
  const out: Record<string, MenkyoWrongRecord> = { ...a };
  for (const [id, rec] of Object.entries(b)) {
    const prev = out[id];
    if (!prev || rec.updatedAt >= prev.updatedAt) {
      out[id] = {
        ...rec,
        wrongCount: Math.max(prev?.wrongCount || 0, rec.wrongCount),
      };
    }
  }
  return out;
}

function mergeExams(a: MenkyoExamRecord[], b: MenkyoExamRecord[]): MenkyoExamRecord[] {
  const map = new Map<string, MenkyoExamRecord>();
  for (const item of [...a, ...b]) {
    if (!map.has(item.id)) map.set(item.id, item);
  }
  return Array.from(map.values())
    .sort((x, y) => (y.date || '').localeCompare(x.date || ''))
    .slice(0, 60);
}

export async function GET(): Promise<Response> {
  if (!isDbConfigured()) {
    return jsonResponse({ ok: true, configured: false });
  }
  try {
    await ensureSchema();
    const sql = getSql();
    const rows = await sql`
      SELECT stats, wrongs, flagged, exams, updated_at
      FROM dad_menkyo_state
      WHERE profile_id = 'dad'
      LIMIT 1
    `;
    const row = rows[0];
    return jsonResponse({
      ok: true,
      configured: true,
      state: {
        stats: sanitizeStats(row?.stats),
        wrongs: sanitizeWrongs(row?.wrongs),
        flagged: sanitizeStringArray(row?.flagged, 600, 32),
        exams: sanitizeExams(row?.exams),
        updatedAt: row?.updated_at || null,
      },
    });
  } catch (err) {
    console.error('[api/menkyo-sync GET] failed:', err);
    return jsonResponse({ ok: false, error: 'Failed to load menkyo progress' }, 500);
  }
}

export async function POST(request: Request): Promise<Response> {
  const startMs = Date.now();
  if (!isDbConfigured()) {
    return jsonResponse({ ok: true, configured: false });
  }
  const gate = canRequestWriteDadData(request);

  let body: MenkyoSyncPayload = {};
  if (gate.allowed) {
    try {
      body = (await request.json()) as MenkyoSyncPayload;
    } catch {
      return jsonResponse({ ok: false, error: 'Invalid JSON' }, 400);
    }
  }

  try {
    await ensureSchema();
    const sql = getSql();
    const rows = await sql`
      SELECT stats, wrongs, flagged, exams, updated_at
      FROM dad_menkyo_state
      WHERE profile_id = 'dad'
      LIMIT 1
    `;
    const row = rows[0];
    const existingStats = sanitizeStats(row?.stats);
    const existingWrongs = sanitizeWrongs(row?.wrongs);
    const existingFlagged = sanitizeStringArray(row?.flagged, 600, 32);
    const existingExams = sanitizeExams(row?.exams);

    if (!gate.allowed) {
      return jsonResponse({
        ok: true,
        configured: true,
        readOnly: true,
        role: gate.role,
        state: {
          stats: existingStats,
          wrongs: existingWrongs,
          flagged: existingFlagged,
          exams: existingExams,
          updatedAt: row?.updated_at || null,
        },
      });
    }

    const mergedStats = mergeStats(existingStats, sanitizeStats(body.stats));
    const mergedWrongs = mergeWrongs(existingWrongs, sanitizeWrongs(body.wrongs));
    const mergedFlagged = Array.from(
      new Set([...existingFlagged, ...sanitizeStringArray(body.flagged, 600, 32)]),
    ).slice(0, 600);
    const mergedExams = mergeExams(existingExams, sanitizeExams(body.exams));

    const saved = await sql`
      INSERT INTO dad_menkyo_state (profile_id, stats, wrongs, flagged, exams, updated_at)
      VALUES (
        'dad',
        ${JSON.stringify(mergedStats)}::jsonb,
        ${JSON.stringify(mergedWrongs)}::jsonb,
        ${JSON.stringify(mergedFlagged)}::jsonb,
        ${JSON.stringify(mergedExams)}::jsonb,
        NOW()
      )
      ON CONFLICT (profile_id) DO UPDATE SET
        stats = EXCLUDED.stats,
        wrongs = EXCLUDED.wrongs,
        flagged = EXCLUDED.flagged,
        exams = EXCLUDED.exams,
        updated_at = NOW()
      RETURNING updated_at
    `;

    metric('menkyo_sync.save', 1, { status: 'ok' });
    metric('menkyo_sync.duration_ms', Date.now() - startMs);

    return jsonResponse({
      ok: true,
      configured: true,
      state: {
        stats: mergedStats,
        wrongs: mergedWrongs,
        flagged: mergedFlagged,
        exams: mergedExams,
        updatedAt: saved[0]?.updated_at || new Date().toISOString(),
      },
    });
  } catch (err) {
    console.error('[api/menkyo-sync POST] failed:', err);
    metric('menkyo_sync.save', 1, { status: 'error' });
    return jsonResponse({ ok: false, error: 'Failed to save menkyo progress' }, 500);
  }
}
