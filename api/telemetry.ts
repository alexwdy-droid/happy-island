import { createHash } from 'node:crypto';
import { metric } from '@vercel/functions';
import { ensureSchema, getSql, isDbConfigured, isExcludedParentModule, jsonResponse } from './_lib/db.js';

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

export async function POST(request: Request): Promise<Response> {
  const startMs = Date.now();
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

    if (body.snapshot && typeof body.snapshot === 'object') {
      const snap = body.snapshot;
      const stars = typeof snap.stars === 'number' && Number.isFinite(snap.stars) ? Math.max(0, Math.round(snap.stars)) : 0;
      const bestScores = snap.bestScores && typeof snap.bestScores === 'object' ? snap.bestScores : {};
      const essayWorks = Array.isArray(snap.essayWorks) ? snap.essayWorks.slice(0, 40) : [];
      const essayFavs = Array.isArray(snap.essayFavs) ? snap.essayFavs.slice(0, 80) : [];

      await sql`
        INSERT INTO progress_snapshots (profile_id, stars, best_scores, essay_works, essay_favs, updated_at)
        VALUES (
          'dengdeng',
          ${stars},
          ${JSON.stringify(bestScores)}::jsonb,
          ${JSON.stringify(essayWorks)}::jsonb,
          ${JSON.stringify(essayFavs)}::jsonb,
          NOW()
        )
        ON CONFLICT (profile_id) DO UPDATE SET
          stars = GREATEST(progress_snapshots.stars, EXCLUDED.stars),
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

    metric('telemetry.ingest', 1, { status: 'ok' });
    metric('telemetry.duration_ms', Date.now() - startMs);
    return jsonResponse({ ok: true, configured: true, savedEvents, savedWrongs });
  } catch (err) {
    console.error('[api/telemetry] failed:', err);
    metric('telemetry.ingest', 1, { status: 'error' });
    return jsonResponse({ ok: false, error: 'Database write failed' }, 500);
  }
}
