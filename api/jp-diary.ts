import { metric } from '@vercel/functions';
import { canRequestWriteDadData } from './_lib/auth.js';
import { ensureSchema, getSql, isDbConfigured, jsonResponse } from './_lib/db.js';

export interface DiaryCorrectionItem {
  original: string;
  revised: string;
  reason: string;
  category: string;
}

export interface DiaryCorrectionResult {
  corrected: string;
  naturalVersion: string;
  zhTranslation?: string;
  summary: string;
  corrections: DiaryCorrectionItem[];
  checkedAt: string;
  style?: 'polite' | 'casual';
}

export interface JpDiaryPayload {
  id?: string;
  diaryDate?: string;
  title?: string;
  mood?: string;
  content?: string;
  correction?: DiaryCorrectionResult | null;
}

function sanitizeCorrection(raw: unknown): DiaryCorrectionResult | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Partial<DiaryCorrectionResult>;
  const corrected = typeof r.corrected === 'string' ? r.corrected.trim().slice(0, 6000) : '';
  const naturalVersion = typeof r.naturalVersion === 'string' ? r.naturalVersion.trim().slice(0, 6000) : '';
  const zhTranslation = typeof r.zhTranslation === 'string' ? r.zhTranslation.trim().slice(0, 6000) : '';
  const summary = typeof r.summary === 'string' ? r.summary.trim().slice(0, 1000) : '';
  const checkedAt = typeof r.checkedAt === 'string' ? r.checkedAt.slice(0, 40) : new Date().toISOString();
  const style = r.style === 'casual' ? 'casual' : 'polite';
  const rawList = Array.isArray(r.corrections) ? r.corrections : [];
  const corrections: DiaryCorrectionItem[] = rawList
    .slice(0, 40)
    .map((item) => {
      const it = item && typeof item === 'object' ? (item as Partial<DiaryCorrectionItem>) : {};
      return {
        original: typeof it.original === 'string' ? it.original.trim().slice(0, 400) : '',
        revised: typeof it.revised === 'string' ? it.revised.trim().slice(0, 400) : '',
        reason: typeof it.reason === 'string' ? it.reason.trim().slice(0, 500) : '',
        category: typeof it.category === 'string' ? it.category.trim().slice(0, 40) : '语法',
      };
    })
    .filter((it) => it.original || it.revised || it.reason);

  if (!corrected && !naturalVersion && !zhTranslation && !summary && corrections.length === 0) return null;
  return {
    corrected,
    naturalVersion,
    ...(zhTranslation ? { zhTranslation } : {}),
    summary,
    corrections,
    checkedAt,
    style,
  };
}

function formatDateYmd(raw: unknown): string {
  const s = typeof raw === 'string' ? raw.trim().slice(0, 10) : '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  return new Date().toISOString().slice(0, 10);
}

export async function GET(): Promise<Response> {
  const start = Date.now();
  if (!isDbConfigured()) {
    return jsonResponse({ configured: false, diaries: [] });
  }
  try {
    await ensureSchema();
    const sql = getSql();
    const rows = await sql`
      SELECT id, diary_date, title, mood, content, correction, created_at, updated_at
      FROM dad_jp_diaries
      ORDER BY diary_date DESC, updated_at DESC
      LIMIT 300
    `;
    const diaries = rows.map((row) => ({
      id: String(row.id),
      diaryDate: String(row.diary_date),
      title: String(row.title ?? ''),
      mood: String(row.mood ?? ''),
      content: String(row.content ?? ''),
      correction: (row.correction as DiaryCorrectionResult | null) ?? null,
      createdAt: row.created_at ? new Date(String(row.created_at)).toISOString() : new Date().toISOString(),
      updatedAt: row.updated_at ? new Date(String(row.updated_at)).toISOString() : new Date().toISOString(),
    }));
    metric('api.jp_diary.duration_ms', Date.now() - start, { method: 'GET', status: 'ok' });
    return jsonResponse({ configured: true, diaries });
  } catch (err) {
    console.error('[jp-diary] GET error:', err);
    metric('api.jp_diary.duration_ms', Date.now() - start, { method: 'GET', status: 'error' });
    return jsonResponse({ configured: true, error: 'Failed to load diaries' }, 500);
  }
}

export async function POST(request: Request): Promise<Response> {
  const start = Date.now();
  if (!canRequestWriteDadData(request)) {
    return jsonResponse({ ok: false, error: 'forbidden_role' }, 403);
  }
  if (!isDbConfigured()) {
    return jsonResponse({ configured: false, ok: false }, 200);
  }
  try {
    const body = (await request.json().catch(() => ({}))) as JpDiaryPayload;
    const content = typeof body.content === 'string' ? body.content.trim().slice(0, 6000) : '';
    if (!content) {
      return jsonResponse({ ok: false, error: 'empty_content' }, 400);
    }
    const id =
      typeof body.id === 'string' && body.id.trim()
        ? body.id.trim().slice(0, 64)
        : `diary_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const diaryDate = formatDateYmd(body.diaryDate);
    const title = typeof body.title === 'string' ? body.title.trim().slice(0, 120) : '';
    const mood = typeof body.mood === 'string' ? body.mood.trim().slice(0, 32) : '';
    const correction = sanitizeCorrection(body.correction);

    await ensureSchema();
    const sql = getSql();
    const rows = await sql`
      INSERT INTO dad_jp_diaries (id, diary_date, title, mood, content, correction, created_at, updated_at)
      VALUES (${id}, ${diaryDate}, ${title}, ${mood}, ${content}, ${correction ? JSON.stringify(correction) : null}::jsonb, NOW(), NOW())
      ON CONFLICT (id) DO UPDATE SET
        diary_date = EXCLUDED.diary_date,
        title = EXCLUDED.title,
        mood = EXCLUDED.mood,
        content = EXCLUDED.content,
        correction = EXCLUDED.correction,
        updated_at = NOW()
      RETURNING id, diary_date, title, mood, content, correction, created_at, updated_at
    `;
    const row = rows[0];
    metric('api.jp_diary.duration_ms', Date.now() - start, { method: 'POST', status: 'ok' });
    return jsonResponse({
      configured: true,
      ok: true,
      diary: {
        id: String(row.id),
        diaryDate: String(row.diary_date),
        title: String(row.title ?? ''),
        mood: String(row.mood ?? ''),
        content: String(row.content ?? ''),
        correction: (row.correction as DiaryCorrectionResult | null) ?? null,
        createdAt: row.created_at ? new Date(String(row.created_at)).toISOString() : new Date().toISOString(),
        updatedAt: row.updated_at ? new Date(String(row.updated_at)).toISOString() : new Date().toISOString(),
      },
    });
  } catch (err) {
    console.error('[jp-diary] POST error:', err);
    metric('api.jp_diary.duration_ms', Date.now() - start, { method: 'POST', status: 'error' });
    return jsonResponse({ configured: true, ok: false, error: 'Failed to save diary' }, 500);
  }
}

export async function DELETE(request: Request): Promise<Response> {
  const start = Date.now();
  if (!canRequestWriteDadData(request)) {
    return jsonResponse({ ok: false, error: 'forbidden_role' }, 403);
  }
  if (!isDbConfigured()) {
    return jsonResponse({ configured: false, ok: false }, 200);
  }
  try {
    const url = new URL(request.url);
    let id = (url.searchParams.get('id') || '').trim().slice(0, 64);
    if (!id) {
      const body = (await request.json().catch(() => ({}))) as { id?: string };
      id = typeof body.id === 'string' ? body.id.trim().slice(0, 64) : '';
    }
    if (!id) {
      return jsonResponse({ ok: false, error: 'missing_id' }, 400);
    }
    await ensureSchema();
    const sql = getSql();
    await sql`DELETE FROM dad_jp_diaries WHERE id = ${id}`;
    metric('api.jp_diary.duration_ms', Date.now() - start, { method: 'DELETE', status: 'ok' });
    return jsonResponse({ configured: true, ok: true, id });
  } catch (err) {
    console.error('[jp-diary] DELETE error:', err);
    metric('api.jp_diary.duration_ms', Date.now() - start, { method: 'DELETE', status: 'error' });
    return jsonResponse({ configured: true, ok: false, error: 'Failed to delete diary' }, 500);
  }
}
