import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { next } from '@vercel/functions';

const COOKIE_NAME = 'hi_access';
const MAX_AGE_SECONDS = 60 * 60 * 24 * 30; // 30 天免重复输入
const LOGIN_PATH = '/__auth/login';
const LOGOUT_PATH = '/__auth/logout';
const STATUS_PATH = '/__auth/status';

type FamilyRole = 'son' | 'dad' | 'mom' | 'baby';
interface AccessEntry {
  role: FamilyRole;
  code: string;
}

const VALID_ROLES = new Set<string>(['son', 'dad', 'mom', 'baby']);

function getActiveEntries(): AccessEntry[] {
  const raw = process.env.ACCESS_CODES || process.env.ACCESS_PASSWORD || '';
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

function verifyTokenRole(
  token: string | undefined,
  entries: AccessEntry[],
  secret: string,
): FamilyRole | null {
  if (!token) return null;
  const parts = token.split('.');
  const nowSec = Math.floor(Date.now() / 1000);

  if (parts.length === 5 && parts[0] === 'v2') {
    const [, expStr, roleStr, codeTag, sig] = parts;
    const exp = Number(expStr);
    if (!Number.isFinite(exp) || exp <= nowSec || !VALID_ROLES.has(roleStr)) return null;
    const expectedSig = signPayload(`v2.${expStr}.${roleStr}.${codeTag}`, secret);
    if (!safeEqual(sig, expectedSig)) return null;
    const matched = entries.find(
      (e) => e.role === roleStr && safeEqual(hashCodeTag(e.code), codeTag),
    );
    return matched ? matched.role : null;
  }

  // 兼容旧版 v1 Cookie（儿子现有 iPad 无需重新登录）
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

function createToken(entry: AccessEntry, secret: string): string {
  const exp = Math.floor(Date.now() / 1000) + MAX_AGE_SECONDS;
  const codeTag = hashCodeTag(entry.code);
  const payload = `v2.${exp}.${entry.role}.${codeTag}`;
  const sig = signPayload(payload, secret);
  return `${payload}.${sig}`;
}

function sanitizeNextPath(raw: string | null | undefined): string {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//')) return '/';
  if (raw.startsWith('/__auth/')) return '/';
  return raw;
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildCookieHeader(value: string, maxAge: number, isHttps: boolean): string {
  const attrs = [
    `${COOKIE_NAME}=${encodeURIComponent(value)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${maxAge}`,
  ];
  if (isHttps) attrs.push('Secure');
  return attrs.join('; ');
}

function isBrowserHtmlRequest(request: Request, pathname: string): boolean {
  if (
    pathname.startsWith('/api/') ||
    pathname.startsWith('/assets/') ||
    pathname.startsWith('/data/') ||
    pathname.startsWith('/audio/') ||
    pathname.startsWith('/images/') ||
    pathname === '/sw.js' ||
    pathname.startsWith('/workbox-')
  ) {
    return false;
  }
  const accept = request.headers.get('accept') || '';
  return accept.includes('text/html') || accept === '' || accept.includes('*/*');
}

function renderLockPage(options: {
  nextPath: string;
  error?: string;
  notConfigured?: boolean;
}): Response {
  const { nextPath, error, notConfigured } = options;
  const html = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=5, viewport-fit=cover" />
  <meta name="robots" content="noindex, nofollow" />
  <meta name="theme-color" content="#fbfbfd" />
  <link rel="icon" type="image/svg+xml" href="/icons/icon.svg" />
  <link rel="apple-touch-icon" href="/icons/icon-192.png" />
  <title>快乐学习岛 · 通行验证</title>
  <style>
    *{box-sizing:border-box}
    body{
      margin:0;min-height:100vh;min-height:100dvh;
      display:flex;align-items:center;justify-content:center;padding:20px;
      font-family:'Noto Sans SC','PingFang SC','Microsoft YaHei',system-ui,sans-serif;
      color:#2b2d42;
      background:
        radial-gradient(circle at 10% 8%, #fff2cf 0, rgba(255,242,207,0) 42%),
        radial-gradient(circle at 92% 4%, #d9f1ff 0, rgba(217,241,255,0) 44%),
        radial-gradient(circle at 50% 100%, #ffe3f2 0, rgba(255,227,242,0) 48%),
        #fbfbfd;
    }
    .card{
      width:min(390px, 100%);background:#fff;border-radius:28px;padding:30px 24px 26px;
      box-shadow:0 16px 46px rgba(45,52,84,.12);text-align:center;
    }
    .badge{
      width:74px;height:74px;margin:0 auto 14px;border-radius:22px;
      background:linear-gradient(135deg,#FFE9CB,#FFB3CE);
      display:flex;align-items:center;justify-content:center;font-size:38px;
      box-shadow:0 8px 20px rgba(255,154,107,.28);
    }
    h1{margin:0;font-size:22px;font-weight:800;letter-spacing:.4px}
    .sub{margin:8px 0 22px;font-size:13.5px;color:#767c8f;line-height:1.6}
    form{display:flex;flex-direction:column;gap:12px}
    input[type="password"]{
      width:100%;padding:14px 16px;border-radius:16px;border:2px solid #e7ebf3;
      font-size:16px;font-family:inherit;outline:none;text-align:center;letter-spacing:2px;
      transition:border-color .18s, box-shadow .18s;background:#fafbfe;
    }
    input[type="password"]:focus{
      border-color:#ff8ea3;background:#fff;box-shadow:0 0 0 4px rgba(255,107,157,.14);
    }
    button{
      width:100%;border:none;border-radius:999px;padding:14px 20px;cursor:pointer;
      font-family:inherit;font-size:16px;font-weight:800;color:#fff;
      background:linear-gradient(135deg,#ff9a6b,#ff6b9d);
      box-shadow:0 6px 0 #dd5083, 0 10px 22px rgba(255,107,157,.28);
      transition:transform .12s, box-shadow .12s;
    }
    button:active{transform:translateY(3px);box-shadow:0 3px 0 #dd5083}
    .err{
      margin:2px 0 4px;padding:9px 12px;border-radius:12px;
      background:#fff0f3;color:#d6336c;font-size:13px;font-weight:700;
    }
    .hint{margin:16px 0 0;font-size:12px;color:#9399ad;line-height:1.6}
    .setup{
      text-align:left;background:#fff8eb;border:1px solid #ffe1a8;border-radius:16px;
      padding:14px;font-size:13px;color:#7a4f00;line-height:1.7;
    }
    code{background:#fff;padding:2px 6px;border-radius:6px;font-weight:700;color:#c2410c}
  </style>
</head>
<body>
  <main class="card">
    <div class="badge" aria-hidden="true">${notConfigured ? '🛠️' : '🔒'}</div>
    <h1>快乐学习岛</h1>
    ${
      notConfigured
        ? `<p class="sub">访问保护已启用，等待管理员配置通行口令</p>
           <div class="setup">
             请前往 Vercel 项目 <b>Settings → Environment Variables</b> 添加：<br/>
             • 变量名：<code>ACCESS_CODES</code><br/>
             • 变量值：家庭通行口令（多个口令用英文逗号隔开，如 <code>dengdeng2026,mama888</code>）<br/>
             保存后重新部署（Redeploy）即可生效。
           </div>`
        : `<p class="sub">家庭专属学习空间 · 请输入通行口令进入</p>
           <form method="POST" action="${LOGIN_PATH}">
             <input type="hidden" name="next" value="${escapeHtml(nextPath)}" />
             <input
               type="password"
               name="code"
               placeholder="请输入家庭通行口令"
               autocomplete="current-password"
               autofocus
               required
             />
             ${error ? `<div class="err" role="alert">${escapeHtml(error)}</div>` : ''}
             <button type="submit">🚪 进入快乐学习岛</button>
           </form>
           <p class="hint">✨ 同一台手机 / iPad 验证一次后将自动记住 30 天</p>`
    }
  </main>
</body>
</html>`;

  return new Response(html, {
    status: notConfigured ? 503 : 401,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store, no-cache, must-revalidate',
      'X-Robots-Tag': 'noindex, nofollow',
    },
  });
}

export default async function proxy(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const { pathname } = url;
  const isHttps = url.protocol === 'https:';

  // 1. 退出登录 / 锁定当前设备
  if (pathname === LOGOUT_PATH) {
    return new Response(null, {
      status: 303,
      headers: {
        Location: '/',
        'Set-Cookie': buildCookieHeader('', 0, isHttps),
        'Cache-Control': 'no-store',
        'X-Robots-Tag': 'noindex, nofollow',
      },
    });
  }

  const entries = getActiveEntries();

  // Fail-closed：未配置环境变量时拒绝放行，避免误公开
  if (entries.length === 0) {
    if (isBrowserHtmlRequest(request, pathname)) {
      return renderLockPage({ nextPath: '/', notConfigured: true });
    }
    return new Response('Access codes not configured', {
      status: 503,
      headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' },
    });
  }

  const secret = getSigningSecret(entries);

  // 2. 处理口令提交
  if (pathname === LOGIN_PATH && request.method === 'POST') {
    let submittedCode = '';
    let nextPath = '/';
    try {
      const form = await request.formData();
      submittedCode = String(form.get('code') ?? '').trim();
      nextPath = sanitizeNextPath(String(form.get('next') ?? '/'));
    } catch {
      return renderLockPage({ nextPath: '/', error: '请求格式异常，请重试' });
    }

    const matched = entries.find(
      (e) =>
        safeEqual(e.code, submittedCode) ||
        safeEqual(`${e.role}:${e.code}`, submittedCode),
    );
    if (!matched) {
      return renderLockPage({
        nextPath,
        error: '口令不对哦，请检查后再试一次～',
      });
    }

    const token = createToken(matched, secret);
    return new Response(null, {
      status: 303,
      headers: {
        Location: nextPath,
        'Set-Cookie': buildCookieHeader(token, MAX_AGE_SECONDS, isHttps),
        'Cache-Control': 'no-store',
        'X-Robots-Tag': 'noindex, nofollow',
      },
    });
  }

  // 3. 校验 Cookie 通行凭证与家庭角色
  const cookies = parseCookies(request.headers.get('cookie'));
  const role = verifyTokenRole(cookies[COOKIE_NAME], entries, secret);
  const authed = role !== null;

  // 供前端 PWA 启动时联网核验会话是否被撤销，并同步当前设备角色
  if (pathname === STATUS_PATH) {
    return new Response(JSON.stringify(authed ? { ok: true, role } : { ok: false }), {
      status: authed ? 200 : 401,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store, no-cache, must-revalidate',
        'X-Robots-Tag': 'noindex, nofollow',
      },
    });
  }

  if (authed) {
    return next({
      headers: {
        'X-Robots-Tag': 'noindex, nofollow',
      },
    });
  }

  // 4. 未授权拦截：页面返回美观的口令页，静态资源直接返回 401
  if (isBrowserHtmlRequest(request, pathname)) {
    const nextPath = sanitizeNextPath(`${pathname}${url.search}`);
    return renderLockPage({ nextPath });
  }

  return new Response('Unauthorized', {
    status: 401,
    headers: {
      'Cache-Control': 'no-store',
      'X-Robots-Tag': 'noindex, nofollow',
    },
  });
}
