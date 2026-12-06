import { metric } from '@vercel/functions';
import { getVerifiedRequestRole } from './_lib/auth.js';
import {
  checkParentPin,
  ensureSchema,
  EXCLUDED_PARENT_MODULES,
  getSql,
  isDbConfigured,
  jsonResponse,
  type DadMission,
  type StarRedemptionEntry,
} from './_lib/db.js';

function authorizeParent(request: Request): { required: boolean; ok: boolean } {
  const role = getVerifiedRequestRole(request);
  if (role === 'dad' || role === 'mom') {
    return { required: false, ok: true };
  }
  return checkParentPin(request);
}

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
  const pin = authorizeParent(request);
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
      dadJpRows,
      dadMenkyoRows,
      familySummaryRows,
      familyModuleRows,
      familyRecentRows,
    ] = await Promise.all([
      sql`
        SELECT stars, stars_epoch, star_redemptions, dad_mission, best_scores, essay_works, essay_favs, updated_at
        FROM progress_snapshots
        WHERE profile_id = 'dengdeng'
        LIMIT 1
      `,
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
      sql`
        SELECT course_done, vocab_progress, srs_cards, updated_at
        FROM dad_jp_state
        WHERE profile_id = 'dad'
        LIMIT 1
      `,
      sql`
        SELECT stats, exams, updated_at
        FROM dad_menkyo_state
        WHERE profile_id = 'dad'
        LIMIT 1
      `,
      sql`
        SELECT
          role,
          COUNT(*)::int AS total_events,
          COUNT(DISTINCT DATE(created_at AT TIME ZONE 'Asia/Shanghai'))::int AS active_days,
          MAX(created_at) AS last_active_at
        FROM family_activity_logs
        WHERE role IN ('dad', 'mom')
        GROUP BY role
      `,
      sql`
        SELECT role, module, COUNT(*)::int AS count
        FROM family_activity_logs
        WHERE role IN ('dad', 'mom')
        GROUP BY role, module
        ORDER BY role, count DESC
      `,
      sql`
        SELECT role, created_at, module, action, title
        FROM (
          SELECT
            role, created_at, module, action, title,
            ROW_NUMBER() OVER (PARTITION BY role ORDER BY created_at DESC) AS rn
          FROM family_activity_logs
          WHERE role IN ('dad', 'mom')
        ) t
        WHERE rn <= 3
        ORDER BY role, created_at DESC
      `,
    ]);

    const snap = snapshotRows[0] || {
      stars: 0,
      stars_epoch: 0,
      star_redemptions: [],
      dad_mission: null,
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

    // 组装爸爸与妈妈的轻量记录卡片
    const dadJpRow = dadJpRows[0];
    const jpCourseDone = Array.isArray(dadJpRow?.course_done) ? dadJpRow.course_done.length : 0;
    const jpVocabObj =
      dadJpRow?.vocab_progress && typeof dadJpRow.vocab_progress === 'object'
        ? (dadJpRow.vocab_progress as Record<string, unknown>)
        : {};
    const jpLearnedMap =
      jpVocabObj.learned && typeof jpVocabObj.learned === 'object'
        ? (jpVocabObj.learned as Record<string, { status?: string }>)
        : {};
    const jpLearnedEntries = Object.values(jpLearnedMap);
    const jpVocabTotal = jpLearnedEntries.length;
    const jpVocabMastered = jpLearnedEntries.filter((x) => x?.status === 'mastered').length;
    const jpStreakDays = Number(jpVocabObj.streakDays || 0);
    const jpSrsCount = Array.isArray(dadJpRow?.srs_cards) ? dadJpRow.srs_cards.length : 0;
    const jpUpdatedAt = dadJpRow?.updated_at ? String(dadJpRow.updated_at) : null;

    const dadMenkyoRow = dadMenkyoRows[0];
    const menkyoStats =
      dadMenkyoRow?.stats && typeof dadMenkyoRow.stats === 'object'
        ? (dadMenkyoRow.stats as Record<string, unknown>)
        : {};
    const menkyoAnswered = Number(menkyoStats.totalAnswered || 0);
    const menkyoCorrect = Number(menkyoStats.totalCorrect || 0);
    const menkyoExams = Array.isArray(dadMenkyoRow?.exams)
      ? (dadMenkyoRow.exams as Array<{ score?: number; total?: number; passed?: boolean }>)
      : [];
    const menkyoPassed = menkyoExams.filter((e) => e?.passed).length;
    const menkyoUpdatedAt = dadMenkyoRow?.updated_at ? String(dadMenkyoRow.updated_at) : null;

    const buildRoleActivity = (role: 'dad' | 'mom') => {
      const sum = familySummaryRows.find((r) => r.role === role);
      const mods = familyModuleRows
        .filter((r) => r.role === role)
        .slice(0, 4)
        .map((r) => ({ module: String(r.module || ''), count: Number(r.count || 0) }));
      const recent = familyRecentRows
        .filter((r) => r.role === role)
        .map((r) => ({
          createdAt: String(r.created_at || ''),
          module: String(r.module || ''),
          action: String(r.action || ''),
          title: String(r.title || ''),
        }));
      return {
        totalEvents: Number(sum?.total_events || 0),
        activeDays: Number(sum?.active_days || 0),
        lastActiveAt: sum?.last_active_at ? String(sum.last_active_at) : null,
        topModules: mods,
        recent,
      };
    };

    const dadActivity = buildRoleActivity('dad');
    const momActivity = buildRoleActivity('mom');
    const dadTimestamps = [dadActivity.lastActiveAt, jpUpdatedAt, menkyoUpdatedAt].filter(
      (t): t is string => Boolean(t),
    );
    dadTimestamps.sort((a, b) => Date.parse(b) - Date.parse(a));

    const familyCards = {
      dad: {
        ...dadActivity,
        lastActiveAt: dadTimestamps[0] || null,
        jp: {
          courseDone: jpCourseDone,
          vocabTotal: jpVocabTotal,
          vocabMastered: jpVocabMastered,
          streakDays: jpStreakDays,
          srsCount: jpSrsCount,
          updatedAt: jpUpdatedAt,
        },
        menkyo: {
          totalAnswered: menkyoAnswered,
          accuracy: menkyoAnswered > 0 ? Math.round((menkyoCorrect / menkyoAnswered) * 100) : 0,
          examCount: menkyoExams.length,
          examPassed: menkyoPassed,
          updatedAt: menkyoUpdatedAt,
        },
      },
      mom: momActivity,
    };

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
        starsEpoch: Number(snap.stars_epoch || 0),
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
      starRedemptions: Array.isArray(snap.star_redemptions) ? snap.star_redemptions : [],
      dadMission: snap.dad_mission && typeof snap.dad_mission === 'object' ? snap.dad_mission : null,
      dailyCalendar,
      recentEvents,
      wrongItems,
      essayWorks: Array.isArray(snap.essay_works) ? snap.essay_works : [],
      essayFavs: Array.isArray(snap.essay_favs) ? snap.essay_favs : [],
      familyCards,
    });
  } catch (err) {
    console.error('[api/parent GET] failed:', err);
    metric('parent_dashboard.view', 1, { status: 'error' });
    return jsonResponse({ ok: false, error: 'Failed to load parent dashboard' }, 500);
  }
}

/** 家长管理操作：兑换/清零星星 或 远程布置/清除儿子今日小任务 */
export async function POST(request: Request): Promise<Response> {
  const pin = authorizeParent(request);
  if (pin.required && !pin.ok) {
    return jsonResponse({ ok: false, requiresPin: true }, 401);
  }
  if (!isDbConfigured()) {
    return jsonResponse({ ok: false, configured: false }, 503);
  }

  let body: {
    action?: string;
    amount?: number;
    note?: string;
    title?: string;
    targetModule?: string;
    rewardStars?: number;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return jsonResponse({ ok: false, error: 'Invalid JSON' }, 400);
  }

  // 分支 A：远程布置或清除「爸爸的今日小任务」
  if (body.action === 'set-mission' || body.action === 'clear-mission') {
    try {
      await ensureSchema();
      const sql = getSql();
      if (body.action === 'clear-mission') {
        await sql`
          INSERT INTO progress_snapshots (profile_id, dad_mission, updated_at)
          VALUES ('dengdeng', NULL, NOW())
          ON CONFLICT (profile_id) DO UPDATE SET
            dad_mission = NULL,
            updated_at = NOW()
        `;
        return jsonResponse({ ok: true, dadMission: null });
      }
      const title = String(body.title ?? '').trim().slice(0, 120);
      if (!title) {
        return jsonResponse({ ok: false, error: '请填写任务内容' }, 400);
      }
      const note = String(body.note ?? '').trim().slice(0, 140);
      const targetModule = String(body.targetModule ?? '').trim().slice(0, 24);
      const rewardStars = Math.min(
        30,
        Math.max(1, Math.floor(Number(body.rewardStars) || 5)),
      );
      const nowIso = new Date().toISOString();
      const mission: DadMission = {
        id: `ms-${Date.now()}`,
        date: getBeijingTodayKey(),
        title,
        note,
        targetModule,
        rewardStars,
        completedAt: null,
        updatedAt: nowIso,
      };
      await sql`
        INSERT INTO progress_snapshots (profile_id, dad_mission, updated_at)
        VALUES ('dengdeng', ${JSON.stringify(mission)}::jsonb, NOW())
        ON CONFLICT (profile_id) DO UPDATE SET
          dad_mission = EXCLUDED.dad_mission,
          updated_at = NOW()
      `;
      metric('parent_dashboard.mission_set', 1);
      return jsonResponse({ ok: true, dadMission: mission });
    } catch (err) {
      console.error('[api/parent POST mission] failed:', err);
      return jsonResponse({ ok: false, error: '保存任务失败' }, 500);
    }
  }

  const action = body.action === 'reset' ? 'reset' : body.action === 'deduct' ? 'deduct' : null;
  if (!action) {
    return jsonResponse({ ok: false, error: 'Invalid action' }, 400);
  }

  const rawAmount = typeof body.amount === 'number' && Number.isFinite(body.amount)
    ? Math.floor(body.amount)
    : 0;
  if (action === 'deduct' && rawAmount <= 0) {
    return jsonResponse({ ok: false, error: 'Deduction amount must be positive' }, 400);
  }
  const note = String(body.note ?? '').trim().slice(0, 80);

  try {
    await ensureSchema();
    const sql = getSql();
    const rows = await sql`
      SELECT stars, stars_epoch, star_redemptions
      FROM progress_snapshots
      WHERE profile_id = 'dengdeng'
      LIMIT 1
    `;
    const curStars = Math.max(0, Number(rows[0]?.stars || 0));
    const curEpoch = Math.max(0, Number(rows[0]?.stars_epoch || 0));
    const prevList: StarRedemptionEntry[] = Array.isArray(rows[0]?.star_redemptions)
      ? (rows[0].star_redemptions as StarRedemptionEntry[])
      : [];

    const deductAmount = action === 'reset' ? curStars : Math.min(curStars, rawAmount);
    const nextStars = Math.max(0, curStars - deductAmount);
    const nextEpoch = curEpoch + 1;

    const entry: StarRedemptionEntry = {
      id: `rd-${Date.now()}`,
      redeemedAt: new Date().toISOString(),
      action,
      amount: deductAmount,
      before: curStars,
      after: nextStars,
      note: note || (action === 'reset' ? '发放奖励 · 全部清零' : `发放奖励 · 兑换 ${deductAmount} 颗星`),
    };
    const nextList = [entry, ...prevList].slice(0, 30);

    await sql`
      INSERT INTO progress_snapshots (profile_id, stars, stars_epoch, star_redemptions, updated_at)
      VALUES ('dengdeng', ${nextStars}, ${nextEpoch}, ${JSON.stringify(nextList)}::jsonb, NOW())
      ON CONFLICT (profile_id) DO UPDATE SET
        stars = ${nextStars},
        stars_epoch = ${nextEpoch},
        star_redemptions = ${JSON.stringify(nextList)}::jsonb,
        updated_at = NOW()
    `;

    metric('parent_dashboard.stars_redeem', 1, { action });
    return jsonResponse({
      ok: true,
      stars: nextStars,
      starsEpoch: nextEpoch,
      deducted: deductAmount,
      starRedemptions: nextList,
    });
  } catch (err) {
    console.error('[api/parent POST] failed:', err);
    return jsonResponse({ ok: false, error: 'Failed to update stars' }, 500);
  }
}

export async function PATCH(request: Request): Promise<Response> {
  const pin = authorizeParent(request);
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
  const pin = authorizeParent(request);
  if (pin.required && !pin.ok) {
    return jsonResponse({ ok: false, requiresPin: true }, 401);
  }
  if (!isDbConfigured()) {
    return jsonResponse({ ok: false, configured: false }, 503);
  }

  const url = new URL(request.url);
  const clearMastered = url.searchParams.get('clearMastered') === '1';
  const eventId = Number(url.searchParams.get('eventId'));
  const id = Number(url.searchParams.get('id'));

  try {
    await ensureSchema();
    const sql = getSql();
    if (Number.isInteger(eventId) && eventId > 0) {
      await sql`DELETE FROM learning_events WHERE id = ${eventId}`;
      metric('parent_dashboard.event_delete', 1);
      return jsonResponse({ ok: true, deletedEventId: eventId });
    }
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
