import { timingSafeEqual } from 'node:crypto';
import { neon, type NeonQueryFunction } from '@neondatabase/serverless';

let cachedSql: NeonQueryFunction<false, false> | null = null;
let schemaReadyPromise: Promise<void> | null = null;

export interface StarRedemptionEntry {
  id: string;
  redeemedAt: string;
  action: 'deduct' | 'reset';
  amount: number;
  before: number;
  after: number;
  note: string;
}

export interface DadMission {
  id: string;
  date: string;
  title: string;
  note: string;
  targetModule: string;
  rewardStars: number;
  completedAt: string | null;
  updatedAt: string;
}

/** 不纳入家长看板的模块（爸爸的日语馆、爸爸外免切替、妹妹启蒙屋与巧虎动画影院） */
export const EXCLUDED_PARENT_MODULES: string[] = ['jp', 'menkyo', 'baby', 'shimajiro'];

export function isExcludedParentModule(mod: string): boolean {
  return EXCLUDED_PARENT_MODULES.includes(mod);
}

export function getDatabaseUrl(): string | null {
  const url = (process.env.DATABASE_URL || process.env.POSTGRES_URL || '').trim();
  return url || null;
}

export function isDbConfigured(): boolean {
  return Boolean(getDatabaseUrl());
}

export function getSql(): NeonQueryFunction<false, false> {
  if (!cachedSql) {
    const url = getDatabaseUrl();
    if (!url) {
      throw new Error('DATABASE_URL is not configured');
    }
    cachedSql = neon(url);
  }
  return cachedSql;
}

/** 首次冷启动自动建表（幂等，零手动 migration 门槛） */
export async function ensureSchema(): Promise<void> {
  if (!schemaReadyPromise) {
    const sql = getSql();
    schemaReadyPromise = (async () => {
      await sql`
        CREATE TABLE IF NOT EXISTS learning_events (
          id BIGSERIAL PRIMARY KEY,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          module TEXT NOT NULL,
          action TEXT NOT NULL,
          title TEXT NOT NULL,
          score INT,
          total INT,
          stars INT NOT NULL DEFAULT 0,
          detail TEXT
        )
      `;
      await sql`
        CREATE INDEX IF NOT EXISTS idx_learning_events_created
        ON learning_events (created_at DESC)
      `;
      await sql`
        CREATE TABLE IF NOT EXISTS wrong_items (
          id BIGSERIAL PRIMARY KEY,
          item_key TEXT UNIQUE NOT NULL,
          module TEXT NOT NULL,
          category TEXT NOT NULL DEFAULT '',
          question TEXT NOT NULL,
          correct_answer TEXT NOT NULL,
          last_user_answer TEXT NOT NULL DEFAULT '',
          wrong_count INT NOT NULL DEFAULT 1,
          mastered BOOLEAN NOT NULL DEFAULT FALSE,
          last_wrong_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `;
      await sql`
        CREATE INDEX IF NOT EXISTS idx_wrong_items_module
        ON wrong_items (mastered, last_wrong_at DESC)
      `;
      await sql`
        CREATE TABLE IF NOT EXISTS progress_snapshots (
          profile_id TEXT PRIMARY KEY,
          stars INT NOT NULL DEFAULT 0,
          stars_epoch BIGINT NOT NULL DEFAULT 0,
          star_redemptions JSONB NOT NULL DEFAULT '[]'::jsonb,
          best_scores JSONB NOT NULL DEFAULT '{}'::jsonb,
          essay_works JSONB NOT NULL DEFAULT '[]'::jsonb,
          essay_favs JSONB NOT NULL DEFAULT '[]'::jsonb,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `;
      await sql`
        ALTER TABLE progress_snapshots
        ADD COLUMN IF NOT EXISTS stars_epoch BIGINT NOT NULL DEFAULT 0
      `;
      await sql`
        ALTER TABLE progress_snapshots
        ADD COLUMN IF NOT EXISTS star_redemptions JSONB NOT NULL DEFAULT '[]'::jsonb
      `;
      await sql`
        ALTER TABLE progress_snapshots
        ADD COLUMN IF NOT EXISTS dad_mission JSONB
      `;
      await sql`
        CREATE TABLE IF NOT EXISTS dad_jp_state (
          profile_id TEXT PRIMARY KEY,
          course_done JSONB NOT NULL DEFAULT '[]'::jsonb,
          vocab_progress JSONB NOT NULL DEFAULT '{}'::jsonb,
          srs_cards JSONB NOT NULL DEFAULT '[]'::jsonb,
          deleted_srs_map JSONB NOT NULL DEFAULT '{}'::jsonb,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `;
      await sql`
        CREATE TABLE IF NOT EXISTS dengdeng_exam_state (
          profile_id TEXT PRIMARY KEY,
          history JSONB NOT NULL DEFAULT '[]'::jsonb,
          wrongs JSONB NOT NULL DEFAULT '[]'::jsonb,
          deleted_wrong_map JSONB NOT NULL DEFAULT '{}'::jsonb,
          daily_state JSONB NOT NULL DEFAULT '{}'::jsonb,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `;
      await sql`
        CREATE TABLE IF NOT EXISTS dad_menkyo_state (
          profile_id TEXT PRIMARY KEY,
          stats JSONB NOT NULL DEFAULT '{}'::jsonb,
          wrongs JSONB NOT NULL DEFAULT '{}'::jsonb,
          flagged JSONB NOT NULL DEFAULT '[]'::jsonb,
          exams JSONB NOT NULL DEFAULT '[]'::jsonb,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `;
      await sql`
        CREATE TABLE IF NOT EXISTS family_activity_logs (
          id BIGSERIAL PRIMARY KEY,
          role TEXT NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          module TEXT NOT NULL,
          action TEXT NOT NULL,
          title TEXT NOT NULL
        )
      `;
      await sql`
        CREATE INDEX IF NOT EXISTS idx_family_activity_role_created
        ON family_activity_logs (role, created_at DESC)
      `;
      await sql`
        CREATE TABLE IF NOT EXISTS dad_jp_diaries (
          id TEXT PRIMARY KEY,
          diary_date TEXT NOT NULL,
          title TEXT NOT NULL DEFAULT '',
          mood TEXT NOT NULL DEFAULT '',
          content TEXT NOT NULL,
          correction JSONB,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `;
      await sql`
        CREATE INDEX IF NOT EXISTS idx_dad_jp_diaries_date
        ON dad_jp_diaries (diary_date DESC, updated_at DESC)
      `;
    })().catch((err) => {
      schemaReadyPromise = null;
      throw err;
    });
  }
  return schemaReadyPromise;
}

export function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store, no-cache, must-revalidate',
      'X-Robots-Tag': 'noindex, nofollow',
    },
  });
}

export function checkParentPin(request: Request): { required: boolean; ok: boolean } {
  const expected = (process.env.PARENT_PIN || '').trim();
  if (!expected) return { required: false, ok: true };
  const provided = (request.headers.get('x-parent-pin') || '').trim();
  if (!provided) return { required: true, ok: false };
  const a = Buffer.from(expected);
  const b = Buffer.from(provided);
  if (a.length !== b.length) return { required: true, ok: false };
  return { required: true, ok: timingSafeEqual(a, b) };
}
