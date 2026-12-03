import { createHash, createHmac, timingSafeEqual } from 'node:crypto';

export type FamilyRole = 'son' | 'dad' | 'mom' | 'baby';

export interface AccessEntry {
  role: FamilyRole;
  code: string;
}

const COOKIE_NAME = 'hi_access';
const VALID_ROLES = new Set<string>(['son', 'dad', 'mom', 'baby']);

export function parseAccessEntries(rawOverride?: string): AccessEntry[] {
  const raw = rawOverride ?? (process.env.ACCESS_CODES || process.env.ACCESS_PASSWORD || '');
  const parts = raw
    .split(/[,;\n\r]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const entries: AccessEntry[] = [];
  for (const part of parts) {
    const colonIdx = part.indexOf(':');
    if (colonIdx > 0) {
      const maybeRole = part.slice(0, colonIdx).trim().toLowerCase();
      const rest = part.slice(colonIdx + 1).trim();
      if (VALID_ROLES.has(maybeRole) && rest) {
        entries.push({ role: maybeRole as FamilyRole, code: rest });
        continue;
      }
    }
    entries.push({ role: 'son', code: part });
  }
  return entries;
}

function getSigningSecret(entries: AccessEntry[]): string {
  if (process.env.ACCESS_SECRET && process.env.ACCESS_SECRET.trim().length >= 16) {
    return process.env.ACCESS_SECRET.trim();
  }
  return createHash('sha256')
    .update(`happy-island-auth-v1:${entries.map((e) => e.code).join('|')}`)
    .digest('hex');
}

function hashCodeTag(code: string): string {
  return createHash('sha256').update(`code:${code}`).digest('hex').slice(0, 12);
}

function signPayload(payload: string, secret: string): string {
  return createHmac('sha256', secret).update(payload).digest('hex');
}

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

function parseCookies(header: string | null): Record<string, string> {
  const result: Record<string, string> = {};
  if (!header) return result;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      try {
        result[key] = decodeURIComponent(val);
      } catch {
        result[key] = val;
      }
    }
  }
  return result;
}

/**
 * 服务端验签解析当前请求的家庭角色：
 * - 若未配置 ACCESS_CODES（本地调试），默认返回 'son'
 * - 兼容 v1（旧 Cookie）与 v2（带角色 Cookie），且仅在对应口令仍在白名单中时放行
 */
export function getVerifiedRequestRole(request: Request): FamilyRole | null {
  const entries = parseAccessEntries();
  if (entries.length === 0) return 'son';

  const cookies = parseCookies(request.headers.get('cookie'));
  const token = cookies[COOKIE_NAME];
  if (!token) return null;

  const secret = getSigningSecret(entries);
  const parts = token.split('.');
  const nowSec = Math.floor(Date.now() / 1000);

  if (parts.length === 5 && parts[0] === 'v2') {
    const [, expStr, roleStr, codeTag, sig] = parts;
    const exp = Number(expStr);
    if (!Number.isFinite(exp) || exp <= nowSec || !VALID_ROLES.has(roleStr)) return null;
    const expectedSig = signPayload(`v2.${expStr}.${roleStr}.${codeTag}`, secret);
    if (!safeEqual(sig, expectedSig)) return null;
    const matched = entries.find((e) => e.role === roleStr && safeEqual(hashCodeTag(e.code), codeTag));
    return matched ? matched.role : null;
  }

  if (parts.length === 4 && parts[0] === 'v1') {
    const [, expStr, codeTag, sig] = parts;
    const exp = Number(expStr);
    if (!Number.isFinite(exp) || exp <= nowSec) return null;
    const expectedSig = signPayload(`v1.${expStr}.${codeTag}`, secret);
    if (!safeEqual(sig, expectedSig)) return null;
    const matched = entries.find((e) => safeEqual(hashCodeTag(e.code), codeTag));
    return matched ? matched.role : null;
  }

  return null;
}

/** 判断当前请求是否允许写入「儿子（等等）」的学习记录、星星、错题与考试成绩 */
export function canRequestWriteSonData(request: Request): { allowed: boolean; role: FamilyRole | null } {
  const role = getVerifiedRequestRole(request);
  if (role === 'son') return { allowed: true, role };
  if (role === 'mom') {
    const actingAs = (request.headers.get('x-acting-as') || '').trim().toLowerCase();
    return { allowed: actingAs === 'son', role };
  }
  return { allowed: false, role };
}

/**
 * 判断当前请求是否允许写入「爸爸的日语馆」云端进度：
 * - 若 ACCESS_CODES 已配置 dad: 口令，仅 dad 角色允许写入（儿子/妈妈/妹妹仅只读浏览）
 * - 若尚未配置 dad: 口令（过渡期或本地调试），保持兼容放行
 */
export function canRequestWriteDadData(request: Request): { allowed: boolean; role: FamilyRole | null } {
  const entries = parseAccessEntries();
  const hasDadRole = entries.some((e) => e.role === 'dad');
  const role = getVerifiedRequestRole(request);
  if (!hasDadRole) return { allowed: true, role };
  return { allowed: role === 'dad', role };
}
