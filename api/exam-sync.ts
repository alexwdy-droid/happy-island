import { metric } from '@vercel/functions';
import { canRequestWriteSonData } from './_lib/auth.js';
import { ensureSchema, getSql, isDbConfigured, jsonResponse } from './_lib/db.js';

interface ExamRecordLike {
  id: string;
  finishedAt?: string;
  [key: string]: unknown;
}

interface ExamWrongLike {
  sig: string;
  wrongCount?: number;
  lastWrongAt?: string;
  [key: string]: unknown;
}

interface ExamDailyLike {
  streakDays?: number;
  lastDate?: string;
  doneDates?: string[];
}

interface ExamSyncBody {
  history?: ExamRecordLike[];
  wrongs?: ExamWrongLike[];
  deletedWrongMap?: Record<string, number>;
  dailyState?: ExamDailyLike;
}

function sanitizeDeletedMap(raw: unknown): Record<string, number> {
  if (!raw || typeof raw !== 'object') return {};
  const entries = Object.entries(raw as Record<string, unknown>)
    .map(([k, v]) => [String(k).slice(0, 90), Number(v) || 0] as const)
    .filter(([k, ts]) => Boolean(k) && ts > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 300);
  return Object.fromEntries(entries);
}

function mergeHistory(a: ExamRecordLike[], b: ExamRecordLike[]): ExamRecordLike[] {
  const map = new Map<string, ExamRecordLike>();
  for (const item of [...a, ...b]) {
    if (!item || typeof item !== 'object' || !item.id) continue;
    map.set(String(item.id), item);
  }
  return Array.from(map.values())
    .sort((x, y) => String(y.finishedAt || '').localeCompare(String(x.finishedAt || '')))
    .slice(0, 40);
}

function mergeWrongs(
  a: ExamWrongLike[],
  b: ExamWrongLike[],
  delA: Record<string, number>,
  delB: Record<string, number>,
): { wrongs: ExamWrongLike[]; deletedWrongMap: Record<string, number> } {
  const deletedWrongMap: Record<string, number> = { ...delA };
  for (const [k, ts] of Object.entries(delB)) {
    deletedWrongMap[k] = Math.max(deletedWrongMap[k] || 0, ts);
  }

  const map = new Map<string, ExamWrongLike>();
  for (const item of [...a, ...b]) {
    if (!item || typeof item !== 'object' || !item.sig) continue;
    const sig = String(item.sig);
    const prev = map.get(sig);
    if (!prev) {
      map.set(sig, item);
    } else {
      const prevTs = Date.parse(String(prev.lastWrongAt || '')) || 0;
      const curTs = Date.parse(String(item.lastWrongAt || '')) || 0;
      const newer = curTs >= prevTs ? item : prev;
      map.set(sig, {
        ...newer,
        wrongCount: Math.max(Number(prev.wrongCount || 1), Number(item.wrongCount || 1)),
      });
    }
  }

  const wrongs = Array.from(map.values())
    .filter((w) => {
      const delAt = deletedWrongMap[String(w.sig)] || 0;
      if (!delAt) return true;
      const wTs = Date.parse(String(w.lastWrongAt || '')) || 0;
      return wTs > delAt;
    })
    .sort((x, y) => String(y.lastWrongAt || '').localeCompare(String(x.lastWrongAt || '')))
    .slice(0, 80);

  return { wrongs, deletedWrongMap: sanitizeDeletedMap(deletedWrongMap) };
}

function mergeDaily(a: ExamDailyLike, b: ExamDailyLike): ExamDailyLike {
  const doneDates = Array.from(
    new Set([
      ...(Array.isArray(a?.doneDates) ? a.doneDates : []),
      ...(Array.isArray(b?.doneDates) ? b.doneDates : []),
    ]),
  )
    .filter((d) => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d))
    .sort()
    .slice(-90);
  const lastDate = doneDates[doneDates.length - 1] || '';
  let streakDays = 0;
  if (doneDates.length) {
    streakDays = 1;
    for (let i = doneDates.length - 1; i > 0; i--) {
      const cur = Date.parse(`${doneDates[i]}T00:00:00Z`);
      const prev = Date.parse(`${doneDates[i - 1]}T00:00:00Z`);
      if (cur - prev === 86400_000) streakDays += 1;
      else break;
    }
  }
  return { streakDays, lastDate, doneDates };
}

export async function POST(request: Request): Promise<Response> {
  if (!isDbConfigured()) {
    return jsonResponse({ ok: true, configured: false });
  }
  const gate = canRequestWriteSonData(request);

  let body: ExamSyncBody = {};
  if (gate.allowed) {
    try {
      body = (await request.json()) as ExamSyncBody;
    } catch {
      return jsonResponse({ ok: false, error: 'Invalid JSON' }, 400);
    }
  }

  try {
    await ensureSchema();
    const sql = getSql();
    const rows = await sql`
      SELECT history, wrongs, deleted_wrong_map, daily_state
      FROM dengdeng_exam_state
      WHERE profile_id = 'dengdeng'
      LIMIT 1
    `;
    const row = rows[0];

    // 爸爸/预览模式仅只读返回云端最新记录，绝不写入或污染儿子考试库
    if (!gate.allowed) {
      return jsonResponse({
        ok: true,
        configured: true,
        readOnly: true,
        role: gate.role,
        state: {
          history: Array.isArray(row?.history) ? (row.history as ExamRecordLike[]) : [],
          wrongs: Array.isArray(row?.wrongs) ? (row.wrongs as ExamWrongLike[]) : [],
          deletedWrongMap: sanitizeDeletedMap(row?.deleted_wrong_map),
          dailyState:
            row?.daily_state && typeof row.daily_state === 'object'
              ? (row.daily_state as ExamDailyLike)
              : { streakDays: 0, lastDate: '', doneDates: [] },
        },
      });
    }

    const history = mergeHistory(
      Array.isArray(row?.history) ? (row.history as ExamRecordLike[]) : [],
      Array.isArray(body.history) ? body.history : [],
    );
    const { wrongs, deletedWrongMap } = mergeWrongs(
      Array.isArray(row?.wrongs) ? (row.wrongs as ExamWrongLike[]) : [],
      Array.isArray(body.wrongs) ? body.wrongs : [],
      sanitizeDeletedMap(row?.deleted_wrong_map),
      sanitizeDeletedMap(body.deletedWrongMap),
    );
    const dailyState = mergeDaily(
      row?.daily_state && typeof row.daily_state === 'object' ? (row.daily_state as ExamDailyLike) : {},
      body.dailyState && typeof body.dailyState === 'object' ? body.dailyState : {},
    );

    await sql`
      INSERT INTO dengdeng_exam_state (profile_id, history, wrongs, deleted_wrong_map, daily_state, updated_at)
      VALUES (
        'dengdeng',
        ${JSON.stringify(history)}::jsonb,
        ${JSON.stringify(wrongs)}::jsonb,
        ${JSON.stringify(deletedWrongMap)}::jsonb,
        ${JSON.stringify(dailyState)}::jsonb,
        NOW()
      )
      ON CONFLICT (profile_id) DO UPDATE SET
        history = EXCLUDED.history,
        wrongs = EXCLUDED.wrongs,
        deleted_wrong_map = EXCLUDED.deleted_wrong_map,
        daily_state = EXCLUDED.daily_state,
        updated_at = NOW()
    `;

    metric('exam_sync.save', 1, { status: 'ok' });
    return jsonResponse({
      ok: true,
      configured: true,
      state: { history, wrongs, deletedWrongMap, dailyState },
    });
  } catch (err) {
    console.error('[api/exam-sync POST] failed:', err);
    return jsonResponse({ ok: false, error: 'Failed to sync exam state' }, 500);
  }
}
