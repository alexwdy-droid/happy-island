import { metric } from '@vercel/functions';
import {
  checkParentPin,
  ensureSchema,
  EXCLUDED_PARENT_MODULES,
  getSql,
  isDbConfigured,
  jsonResponse,
} from './_lib/db.js';

type RangeKey = '7' | '30' | '90' | 'all';

function parseRange(raw: string | null): RangeKey {
  if (raw === '7' || raw === '30' || raw === '90' || raw === 'all') return raw;
  return '30';
}

function getBeijingTodayKey(): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const y = parts.find((p) => p.type === 'year')?.value || '2026';
  const m = parts.find((p) => p.type === 'month')?.value || '01';
  const d = parts.find((p) => p.type === 'day')?.value || '01';
  return `${y}-${m}-${d}`;
}

export async function GET(request: Request): Promise<Response> {
  const startMs = Date.now();
  const pin = checkParentPin(request);
  if (pin.required && !pin.ok) {
    return jsonResponse({ ok: false, requiresPin: true, configured: isDbConfigured() }, 401);
  }

  if (!isDbConfigured()) {
    return jsonResponse({ ok: true, configured: false, requiresPin: false });
  }

  const url = new URL(request.url);
  const range = parseRange(url.searchParams.get('range'));
  const daysNum = range === 'all' ? null : Number(range);

  try {
    await ensureSchema();
    const sql = getSql();
    const excluded = EXCLUDED_PARENT_MODULES;

    const statsQuery =
      daysNum === null
        ? sql`
            SELECT module, COUNT(*)::int AS count, COALESCE(SUM(stars), 0)::int AS stars
            FROM learning_events
            WHERE NOT (module = ANY(${excluded}::text[]))
            GROUP BY module
            ORDER BY count DESC
          `
        : sql`
            SELECT module, COUNT(*)::int AS count, COALESCE(SUM(stars), 0)::int AS stars
            FROM learning_events
            WHERE NOT (module = ANY(${excluded}::text[]))
              AND created_at >= NOW() - (${daysNum} * INTERVAL '1 day')
            GROUP BY module
            ORDER BY count DESC
          `;

    const rangeActiveDaysQuery =
      daysNum === null
        ? sql`
            SELECT COUNT(DISTINCT DATE(created_at AT TIME ZONE 'Asia/Shanghai'))::int AS active_days,
                   COUNT(*)::int AS total_events
            FROM learning_events
            WHERE NOT (module = ANY(${excluded}::text[]))
          `
        : sql`
            SELECT COUNT(DISTINCT DATE(created_at AT TIME ZONE 'Asia/Shanghai'))::int AS active_days,
                   COUNT(*)::int AS total_events
            FROM learning_events
            WHERE NOT (module = ANY(${excluded}::text[]))
              AND created_at >= NOW() - (${daysNum} * INTERVAL '1 day')
          `;

    const eventsQuery =
      daysNum === null
        ? sql`
            SELECT id, created_at, module, action, title, score, total, stars, detail
            FROM learning_events
            WHERE NOT (module = ANY(${excluded}::text[]))
            ORDER BY created_at DESC
            LIMIT 300
          `
        : sql`
            SELECT id, created_at, module, action, title, score, total, stars, detail
            FROM learning_events
            WHERE NOT (module = ANY(${excluded}::text[]))
              AND created_at >= NOW() - (${daysNum} * INTERVAL '1 day')
            ORDER BY created_at DESC
            LIMIT 300
          `;

    const dailyCalendarQuery = sql`
      SELECT
        TO_CHAR(DATE(created_at AT TIME ZONE 'Asia/Shanghai'), 'YYYY-MM-DD') AS day,
        COUNT(*) FILTER (WHERE action = 'visit')::int AS login_count,
        COUNT(*) FILTER (WHERE action <> 'visit')::int AS study_count,
        COALESCE(SUM(stars), 0)::int AS stars,
        ARRAY_AGG(DISTINCT module ORDER BY module) AS modules
      FROM learning_events
      WHERE NOT (module = ANY(${excluded}::text[]))
      GROUP BY DATE(created_at AT TIME ZONE 'Asia/Shanghai')
      ORDER BY day DESC
      LIMIT 730
    `;

    const [
      snapshotRows,
      recentEvents,
      wrongItems,
      statsRows,
      rangeRows,
      allTimeRows,
      todayRows,
      calendarRows,
    ] = await Promise.all([
      sql`SELECT stars, best_scores, essay_works, essay_favs, updated_at FROM progress_snapshots WHERE profile_id = 'dengdeng' LIMIT 1`,
      eventsQuery,
      sql`
        SELECT id, module, category, question, correct_answer, last_user_answer, wrong_count, mastered, last_wrong_at
        FROM wrong_items
        WHERE NOT (module = ANY(${excluded}::text[]))
        ORDER BY mastered ASC, wrong_count DESC, last_wrong_at DESC
        LIMIT 300
      `,
      statsQuery,
      rangeActiveDaysQuery,
      sql`
        SELECT COUNT(DISTINCT DATE(created_at AT TIME ZONE 'Asia/Shanghai'))::int AS total_active_days,
               COUNT(*)::int AS total_events_all
        FROM learning_events
        WHERE NOT (module = ANY(${excluded}::text[]))
      `,
      sql`
        SELECT COUNT(*)::int AS today_count,
               COUNT(*) FILTER (WHERE action <> 'visit')::int AS today_study_count,
               COALESCE(SUM(stars), 0)::int AS today_stars
        FROM learning_events
        WHERE NOT (module = ANY(${excluded}::text[]))
          AND DATE(created_at AT TIME ZONE 'Asia/Shanghai') = DATE(NOW() AT TIME ZONE 'Asia/Shanghai')
      `,
      dailyCalendarQuery,
    ]);

    const snap = snapshotRows[0] || {
      stars: 0,
      best_scores: {},
      essay_works: [],
      essay_favs: [],
      updated_at: null,
    };

    const unmasteredCount = wrongItems.filter((w) => !w.mastered).length;
    const masteredCount = wrongItems.filter((w) => w.mastered).length;

    const dailyCalendar = calendarRows.map((row) => ({
      day: String(row.day || ''),
      loginCount: Number(row.login_count || 0),
      studyCount: Number(row.study_count || 0),
      stars: Number(row.stars || 0),
      modules: Array.isArray(row.modules) ? row.modules.map((m: unknown) => String(m)) : [],
    }));

    metric('parent_dashboard.view', 1, { status: 'ok', range });
    metric('parent_dashboard.duration_ms', Date.now() - startMs);

    return jsonResponse({
      ok: true,
      configured: true,
      requiresPin: pin.required,
      range,
      serverToday: getBeijingTodayKey(),
      summary: {
        stars: Number(snap.stars || 0),
        todayCount: Number(todayRows[0]?.today_count || 0),
        todayStudyCount: Number(todayRows[0]?.today_study_count || 0),
        todayStars: Number(todayRows[0]?.today_stars || 0),
        rangeActiveDays: Number(rangeRows[0]?.active_days || 0),
        rangeEvents: Number(rangeRows[0]?.total_events || 0),
        totalActiveDays: Number(allTimeRows[0]?.total_active_days || 0),
        totalEventsAll: Number(allTimeRows[0]?.total_events_all || 0),
        unmasteredWrong: unmasteredCount,
        masteredWrong: masteredCount,
        updatedAt: snap.updated_at,
        bestScores: snap.best_scores || {},
        moduleStats: statsRows,
      },
      dailyCalendar,
      recentEvents,
      wrongItems,
      essayWorks: Array.isArray(snap.essay_works) ? snap.essay_works : [],
      essayFavs: Array.isArray(snap.essay_favs) ? snap.essay_favs : [],
    });
  } catch (err) {
    console.error('[api/parent GET] failed:', err);
    metric('parent_dashboard.view', 1, { status: 'error' });
    return jsonResponse({ ok: false, error: 'Failed to load parent dashboard' }, 500);
  }
}

export async function PATCH(request: Request): Promise<Response> {
  const pin = checkParentPin(request);
  if (pin.required && !pin.ok) {
    return jsonResponse({ ok: false, requiresPin: true }, 401);
  }
  if (!isDbConfigured()) {
    return jsonResponse({ ok: false, configured: false }, 503);
  }

  let body: { id?: number; mastered?: boolean };
  try {
    body = (await request.json()) as { id?: number; mastered?: boolean };
  } catch {
    return jsonResponse({ ok: false, error: 'Invalid JSON' }, 400);
  }

  const id = Number(body.id);
  if (!Number.isInteger(id) || id <= 0) {
    return jsonResponse({ ok: false, error: 'Invalid wrong item id' }, 400);
  }
  const mastered = Boolean(body.mastered);

  try {
    await ensureSchema();
    const sql = getSql();
    await sql`UPDATE wrong_items SET mastered = ${mastered} WHERE id = ${id}`;
    metric('parent_dashboard.wrong_toggle', 1, { mastered: String(mastered) });
    return jsonResponse({ ok: true, id, mastered });
  } catch (err) {
    console.error('[api/parent PATCH] failed:', err);
    return jsonResponse({ ok: false, error: 'Update failed' }, 500);
  }
}

export async function DELETE(request: Request): Promise<Response> {
  const pin = checkParentPin(request);
  if (pin.required && !pin.ok) {
    return jsonResponse({ ok: false, requiresPin: true }, 401);
  }
  if (!isDbConfigured()) {
    return jsonResponse({ ok: false, configured: false }, 503);
  }

  const url = new URL(request.url);
  const clearMastered = url.searchParams.get('clearMastered') === '1';
  const id = Number(url.searchParams.get('id'));

  try {
    await ensureSchema();
    const sql = getSql();
    if (clearMastered) {
      await sql`DELETE FROM wrong_items WHERE mastered = TRUE`;
      metric('parent_dashboard.wrong_clear_mastered', 1);
      return jsonResponse({ ok: true, cleared: 'mastered' });
    }
    if (!Number.isInteger(id) || id <= 0) {
      return jsonResponse({ ok: false, error: 'Invalid id' }, 400);
    }
    await sql`DELETE FROM wrong_items WHERE id = ${id}`;
    metric('parent_dashboard.wrong_delete', 1);
    return jsonResponse({ ok: true, deleted: id });
  } catch (err) {
    console.error('[api/parent DELETE] failed:', err);
    return jsonResponse({ ok: false, error: 'Delete failed' }, 500);
  }
}
