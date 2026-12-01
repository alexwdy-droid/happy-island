import { metric } from '@vercel/functions';
import { checkParentPin, ensureSchema, getSql, isDbConfigured, jsonResponse } from './_lib/db.js';

export async function GET(request: Request): Promise<Response> {
  const startMs = Date.now();
  const pin = checkParentPin(request);
  if (pin.required && !pin.ok) {
    return jsonResponse({ ok: false, requiresPin: true, configured: isDbConfigured() }, 401);
  }

  if (!isDbConfigured()) {
    return jsonResponse({ ok: true, configured: false, requiresPin: false });
  }

  try {
    await ensureSchema();
    const sql = getSql();

    const [snapshotRows, recentEvents, wrongItems, statsRows, activeDaysRows, todayRows] = await Promise.all([
      sql`SELECT stars, best_scores, essay_works, essay_favs, updated_at FROM progress_snapshots WHERE profile_id = 'dengdeng' LIMIT 1`,
      sql`
        SELECT id, created_at, module, action, title, score, total, stars, detail
        FROM learning_events
        ORDER BY created_at DESC
        LIMIT 60
      `,
      sql`
        SELECT id, module, category, question, correct_answer, last_user_answer, wrong_count, mastered, last_wrong_at
        FROM wrong_items
        ORDER BY mastered ASC, wrong_count DESC, last_wrong_at DESC
        LIMIT 200
      `,
      sql`
        SELECT module, COUNT(*)::int AS count, COALESCE(SUM(stars), 0)::int AS stars
        FROM learning_events
        WHERE created_at >= NOW() - INTERVAL '7 days'
        GROUP BY module
        ORDER BY count DESC
      `,
      sql`
        SELECT COUNT(DISTINCT DATE(created_at AT TIME ZONE 'Asia/Shanghai'))::int AS active_days
        FROM learning_events
        WHERE created_at >= NOW() - INTERVAL '7 days'
      `,
      sql`
        SELECT COUNT(*)::int AS today_count, COALESCE(SUM(stars), 0)::int AS today_stars
        FROM learning_events
        WHERE DATE(created_at AT TIME ZONE 'Asia/Shanghai') = DATE(NOW() AT TIME ZONE 'Asia/Shanghai')
      `,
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

    metric('parent_dashboard.view', 1, { status: 'ok' });
    metric('parent_dashboard.duration_ms', Date.now() - startMs);

    return jsonResponse({
      ok: true,
      configured: true,
      requiresPin: pin.required,
      summary: {
        stars: Number(snap.stars || 0),
        todayCount: Number(todayRows[0]?.today_count || 0),
        todayStars: Number(todayRows[0]?.today_stars || 0),
        activeDays7d: Number(activeDaysRows[0]?.active_days || 0),
        unmasteredWrong: unmasteredCount,
        masteredWrong: masteredCount,
        updatedAt: snap.updated_at,
        bestScores: snap.best_scores || {},
        moduleStats7d: statsRows,
      },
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
