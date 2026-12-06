import { createHash } from 'node:crypto';
import { metric } from '@vercel/functions';
import { canRequestWriteSonData, getVerifiedRequestRole } from './_lib/auth.js';
import {
  ensureSchema,
  getSql,
  isDbConfigured,
  isExcludedParentModule,
  jsonResponse,
  type DadMission,
} from './_lib/db.js';

interface IncomingEvent {
  module?: string;
  action?: string;
  title?: string;
  score?: number | null;
  total?: number | null;
  stars?: number;
  detail?: string;
  createdAt?: string;
}

interface IncomingWrong {
  module?: string;
  category?: string;
  question?: string;
  correctAnswer?: string;
  userAnswer?: string;
}

interface IncomingSnapshot {
  stars?: number;
  bestScores?: Record<string, number>;
  essayWorks?: unknown[];
  essayFavs?: unknown[];
}

interface TelemetryBody {
  events?: IncomingEvent[];
  wrongs?: IncomingWrong[];
  snapshot?: IncomingSnapshot;
  /** 本次上报携带的新增星星增量（防家长清零后被旧设备缓存复活，同时支持多设备累加） */
  starsDelta?: number;
  /** 儿子在首页点击完成爸爸布置的每日任务时上报任务 ID */
  completeMissionId?: string;
}

function clampStr(v: unknown, max: number): string {
  return String(v ?? '').trim().slice(0, max);
}

function makeWrongKey(module: string, question: string, correctAnswer: string): string {
  return createHash('sha256')
    .update(`${module}|${question}|${correctAnswer}`)
    .digest('hex')
    .slice(0, 24);
}

/** 轻量读取云端最新星星余额、版本号与爸爸布置的今日小任务 */
export async function GET(request: Request): Promise<Response> {
  const role = getVerifiedRequestRole(request);
  if (!isDbConfigured()) {
    return jsonResponse({ ok: true, configured: false, role });
  }
  try {
    await ensureSchema();
    const sql = getSql();
    const rows = await sql`
      SELECT stars, stars_epoch, dad_mission
      FROM progress_snapshots
      WHERE profile_id = 'dengdeng'
      LIMIT 1
    `;
    const row = rows[0];
    const dadMission =
      row?.dad_mission && typeof row.dad_mission === 'object'
        ? (row.dad_mission as DadMission)
        : null;
    return jsonResponse({
      ok: true,
      configured: true,
      role,
      stars: Number(row?.stars || 0),
      starsEpoch: Number(row?.stars_epoch || 0),
      dadMission,
    });
  } catch (err) {
    console.error('[api/telemetry GET] failed:', err);
    return jsonResponse({ ok: false, error: 'Failed to read star balance' }, 500);
  }
}

export async function POST(request: Request): Promise<Response> {
  const startMs = Date.now();
  const gate = canRequestWriteSonData(request);
  if (!gate.allowed) {
    if ((gate.role === 'dad' || gate.role === 'mom') && isDbConfigured()) {
      let familySaved = 0;
      try {
        const body = (await request.json()) as TelemetryBody;
        const events = Array.isArray(body?.events) ? body.events.slice(0, 30) : [];
        if (events.length > 0) {
          await ensureSchema();
          const sql = getSql();
          for (const ev of events) {
            const mod = clampStr(ev.module, 32);
            const action = clampStr(ev.action, 40);
            const title = clampStr(ev.title, 140);
            if (!mod || !action || !title) continue;
            const ts = ev.createdAt && !Number.isNaN(Date.parse(ev.createdAt)) ? ev.createdAt : new Date().toISOString();
            await sql`
              INSERT INTO family_activity_logs (role, created_at, module, action, title)
              VALUES (${gate.role}, ${ts}::timestamptz, ${mod}, ${action}, ${title})
            `;
            familySaved += 1;
          }
        }
      } catch {
        // ignore malformed body or non-critical family log failure
      }
      metric('telemetry.family_log', 1, { role: gate.role });
      return jsonResponse({
        ok: true,
        configured: true,
        ignored: true,
        role: gate.role,
        familySaved,
      });
    }
    metric('telemetry.skipped', 1, { reason: `role_${gate.role || 'unknown'}` });
    return jsonResponse({
      ok: true,
      configured: isDbConfigured(),
      ignored: true,
      role: gate.role,
    });
  }
  if (!isDbConfigured()) {
    metric('telemetry.skipped', 1, { reason: 'unconfigured' });
    return jsonResponse({ ok: true, configured: false });
  }

  let body: TelemetryBody;
  try {
    body = (await request.json()) as TelemetryBody;
  } catch {
    return jsonResponse({ ok: false, error: 'Invalid JSON body' }, 400);
  }

  try {
    await ensureSchema();
    const sql = getSql();

    const events = Array.isArray(body.events) ? body.events.slice(0, 30) : [];
    const wrongs = Array.isArray(body.wrongs) ? body.wrongs.slice(0, 30) : [];

    let savedEvents = 0;
    let savedWrongs = 0;

    for (const ev of events) {
      const mod = clampStr(ev.module, 32);
      const action = clampStr(ev.action, 40);
      const title = clampStr(ev.title, 140);
      if (!mod || !action || !title || isExcludedParentModule(mod)) continue;
      const score = typeof ev.score === 'number' && Number.isFinite(ev.score) ? Math.round(ev.score) : null;
      const total = typeof ev.total === 'number' && Number.isFinite(ev.total) ? Math.round(ev.total) : null;
      const stars = typeof ev.stars === 'number' && Number.isFinite(ev.stars) ? Math.max(0, Math.round(ev.stars)) : 0;
      const detail = clampStr(ev.detail, 300);
      const ts = ev.createdAt && !Number.isNaN(Date.parse(ev.createdAt)) ? ev.createdAt : new Date().toISOString();

      await sql`
        INSERT INTO learning_events (created_at, module, action, title, score, total, stars, detail)
        VALUES (${ts}::timestamptz, ${mod}, ${action}, ${title}, ${score}, ${total}, ${stars}, ${detail})
      `;
      savedEvents += 1;
    }

    for (const w of wrongs) {
      const mod = clampStr(w.module, 32);
      const question = clampStr(w.question, 220);
      const correctAnswer = clampStr(w.correctAnswer, 140);
      if (!mod || !question || !correctAnswer || isExcludedParentModule(mod)) continue;
      const category = clampStr(w.category, 60);
      const userAnswer = clampStr(w.userAnswer, 140);
      const key = makeWrongKey(mod, question, correctAnswer);

      await sql`
        INSERT INTO wrong_items (
          item_key, module, category, question, correct_answer, last_user_answer, wrong_count, mastered, last_wrong_at
        )
        VALUES (
          ${key}, ${mod}, ${category}, ${question}, ${correctAnswer}, ${userAnswer}, 1, FALSE, NOW()
        )
        ON CONFLICT (item_key) DO UPDATE SET
          wrong_count = wrong_items.wrong_count + 1,
          last_user_answer = EXCLUDED.last_user_answer,
          category = CASE WHEN EXCLUDED.category <> '' THEN EXCLUDED.category ELSE wrong_items.category END,
          mastered = FALSE,
          last_wrong_at = NOW()
      `;
      savedWrongs += 1;
    }

    const hasDeltaField = typeof body.starsDelta === 'number' && Number.isFinite(body.starsDelta);
    const starsDelta = hasDeltaField
      ? Math.min(500, Math.max(0, Math.round(body.starsDelta as number)))
      : 0;

    if ((body.snapshot && typeof body.snapshot === 'object') || starsDelta > 0) {
      const snap = body.snapshot && typeof body.snapshot === 'object' ? body.snapshot : {};
      const snapStars =
        typeof snap.stars === 'number' && Number.isFinite(snap.stars)
          ? Math.max(0, Math.round(snap.stars))
          : 0;
      const bestScores = snap.bestScores && typeof snap.bestScores === 'object' ? snap.bestScores : {};
      const essayWorks = Array.isArray(snap.essayWorks) ? snap.essayWorks.slice(0, 40) : [];
      const essayFavs = Array.isArray(snap.essayFavs) ? snap.essayFavs.slice(0, 80) : [];
      const initialStars = Math.max(snapStars, starsDelta);

      await sql`
        INSERT INTO progress_snapshots (profile_id, stars, best_scores, essay_works, essay_favs, updated_at)
        VALUES (
          'dengdeng',
          ${initialStars},
          ${JSON.stringify(bestScores)}::jsonb,
          ${JSON.stringify(essayWorks)}::jsonb,
          ${JSON.stringify(essayFavs)}::jsonb,
          NOW()
        )
        ON CONFLICT (profile_id) DO UPDATE SET
          stars = CASE
            WHEN ${starsDelta} > 0 THEN progress_snapshots.stars + ${starsDelta}
            WHEN ${hasDeltaField} THEN progress_snapshots.stars
            WHEN progress_snapshots.stars_epoch > 0 THEN progress_snapshots.stars
            ELSE GREATEST(progress_snapshots.stars, ${snapStars})
          END,
          best_scores = progress_snapshots.best_scores || EXCLUDED.best_scores,
          essay_works = CASE
            WHEN jsonb_array_length(EXCLUDED.essay_works) > 0 THEN EXCLUDED.essay_works
            ELSE progress_snapshots.essay_works
          END,
          essay_favs = CASE
            WHEN jsonb_array_length(EXCLUDED.essay_favs) > 0 THEN EXCLUDED.essay_favs
            ELSE progress_snapshots.essay_favs
          END,
          updated_at = NOW()
      `;
    }

    if (typeof body.completeMissionId === 'string' && body.completeMissionId.trim()) {
      const targetId = body.completeMissionId.trim();
      const mRows = await sql`
        SELECT dad_mission FROM progress_snapshots WHERE profile_id = 'dengdeng' LIMIT 1
      `;
      const curM =
        mRows[0]?.dad_mission && typeof mRows[0].dad_mission === 'object'
          ? (mRows[0].dad_mission as DadMission)
          : null;
      if (curM && curM.id === targetId && !curM.completedAt) {
        const updatedMission: DadMission = {
          ...curM,
          completedAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        await sql`
          UPDATE progress_snapshots
          SET dad_mission = ${JSON.stringify(updatedMission)}::jsonb, updated_at = NOW()
          WHERE profile_id = 'dengdeng'
        `;
      }
    }

    const latestSnapRows = await sql`
      SELECT stars, stars_epoch, dad_mission
      FROM progress_snapshots
      WHERE profile_id = 'dengdeng'
      LIMIT 1
    `;
    const latestStars = Number(latestSnapRows[0]?.stars || 0);
    const latestEpoch = Number(latestSnapRows[0]?.stars_epoch || 0);
    const latestMission =
      latestSnapRows[0]?.dad_mission && typeof latestSnapRows[0].dad_mission === 'object'
        ? (latestSnapRows[0].dad_mission as DadMission)
        : null;

    metric('telemetry.ingest', 1, { status: 'ok' });
    metric('telemetry.duration_ms', Date.now() - startMs);
    return jsonResponse({
      ok: true,
      configured: true,
      savedEvents,
      savedWrongs,
      stars: latestStars,
      starsEpoch: latestEpoch,
      dadMission: latestMission,
    });
  } catch (err) {
    console.error('[api/telemetry] failed:', err);
    metric('telemetry.ingest', 1, { status: 'error' });
    return jsonResponse({ ok: false, error: 'Database write failed' }, 500);
  }
}
