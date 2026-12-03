import assert from 'node:assert/strict';
import proxy from '../proxy.ts';

async function run() {
  // 1. Fail-closed when ACCESS_CODES not set
  delete process.env.ACCESS_CODES;
  delete process.env.ACCESS_PASSWORD;
  delete process.env.ACCESS_SECRET;
  const rUnconf = await proxy(new Request('https://island.example.com/', { headers: { accept: 'text/html' } }));
  assert.equal(rUnconf.status, 503);
  assert.match(await rUnconf.text(), /ACCESS_CODES/);
  console.log('[PASS] 1. 未配置 ACCESS_CODES 时默认严格拦截 (503 Fail-Closed)');

  // Configure multiple family passcodes
  process.env.ACCESS_CODES = 'dengdeng2026, friend888';

  // 2. Unauthenticated browser HTML request -> 401 lock page
  const rGate = await proxy(new Request('https://island.example.com/hanzi', { headers: { accept: 'text/html' } }));
  assert.equal(rGate.status, 401);
  const gateHtml = await rGate.text();
  assert.match(gateHtml, /请输入家庭通行口令/);
  assert.match(gateHtml, /value="\/hanzi"/);
  assert.equal(rGate.headers.get('x-robots-tag'), 'noindex, nofollow');
  console.log('[PASS] 2. 未登录访问网页自动返回通行口令页 (401 + noindex)');

  // 3. Unauthenticated static data/audio request -> 401 Unauthorized (cannot bypass!)
  const rJson = await proxy(new Request('https://island.example.com/data/hz-stroke.json'));
  assert.equal(rJson.status, 401);
  const rAudio = await proxy(new Request('https://island.example.com/audio/phonics/iy.m4a'));
  assert.equal(rAudio.status, 401);
  const rApi = await proxy(new Request('https://island.example.com/api/parent'));
  assert.equal(rApi.status, 401);
  console.log('[PASS] 3. 未登录直连 /data、/audio 与 /api 接口被服务端直接拦截 (401)');

  // 4. Wrong passcode -> 401 + error message + no cookie
  const badForm = new URLSearchParams({ code: 'wrong123', next: '/math' });
  const rBad = await proxy(
    new Request('https://island.example.com/__auth/login', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: badForm,
    }),
  );
  assert.equal(rBad.status, 401);
  assert.equal(rBad.headers.get('set-cookie'), null);
  assert.match(await rBad.text(), /口令不对/);
  console.log('[PASS] 4. 错误口令被拒绝且不签发 Cookie');

  // 5. Correct passcode -> 303 redirect + HttpOnly Secure SameSite=Lax cookie
  const okForm = new URLSearchParams({ code: 'friend888', next: '/math' });
  const rOk = await proxy(
    new Request('https://island.example.com/__auth/login', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: okForm,
    }),
  );
  assert.equal(rOk.status, 303);
  assert.equal(rOk.headers.get('location'), '/math');
  const setCookie = rOk.headers.get('set-cookie') || '';
  assert.match(setCookie, /hi_access=/);
  assert.match(setCookie, /HttpOnly/);
  assert.match(setCookie, /Secure/);
  assert.match(setCookie, /Max-Age=2592000/);
  const cookiePair = setCookie.split(';')[0];
  console.log('[PASS] 5. 正确口令签发 30 天 HttpOnly+Secure 加密 Cookie 并跳回目标页');

  // 6. Authenticated request passes through via @vercel/functions next()
  const rAuthed = await proxy(
    new Request('https://island.example.com/math', {
      headers: { accept: 'text/html', cookie: cookiePair },
    }),
  );
  assert.equal(rAuthed.headers.get('x-middleware-next'), '1');
  console.log('[PASS] 6. 携带有效 Cookie 访问受保护页面与资源正常放行');

  // 7. Tampered cookie rejected
  const tampered = cookiePair.slice(0, -2) + (cookiePair.endsWith('00') ? 'ff' : '00');
  const rTamper = await proxy(
    new Request('https://island.example.com/math', {
      headers: { accept: 'text/html', cookie: tampered },
    }),
  );
  assert.equal(rTamper.status, 401);
  console.log('[PASS] 7. 篡改后的伪造 Cookie 被立刻拒绝 (401)');

  // 8. Instant per-code revocation (remove friend888 while keeping dengdeng2026)
  process.env.ACCESS_SECRET = 'fixed-secret-for-revocation-test-123456';
  const okForm2 = new URLSearchParams({ code: 'friend888', next: '/' });
  const rFriend = await proxy(
    new Request('https://island.example.com/__auth/login', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: okForm2,
    }),
  );
  const friendCookie = (rFriend.headers.get('set-cookie') || '').split(';')[0];
  const rChild = await proxy(
    new Request('https://island.example.com/__auth/login', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ code: 'dengdeng2026', next: '/' }),
    }),
  );
  const childCookie = (rChild.headers.get('set-cookie') || '').split(';')[0];

  // Revoke friend888
  process.env.ACCESS_CODES = 'dengdeng2026';
  const rFriendAfter = await proxy(new Request('https://island.example.com/', { headers: { cookie: friendCookie } }));
  assert.equal(rFriendAfter.status, 401);
  const rChildAfter = await proxy(new Request('https://island.example.com/', { headers: { cookie: childCookie } }));
  assert.equal(rChildAfter.headers.get('x-middleware-next'), '1');
  console.log('[PASS] 8. 撤销单个口令后立即失效，不影响家庭其他有效口令');

  // 9. Open redirect protection
  const rOpen = await proxy(
    new Request('https://island.example.com/__auth/login', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ code: 'dengdeng2026', next: 'https://evil.com/phish' }),
    }),
  );
  assert.equal(rOpen.headers.get('location'), '/');
  console.log('[PASS] 9. 恶意跳转链接 (Open Redirect) 被安全过滤至首页 /');

  // 10. Logout clears cookie
  const rLogout = await proxy(new Request('https://island.example.com/__auth/logout'));
  assert.equal(rLogout.status, 303);
  assert.match(rLogout.headers.get('set-cookie') || '', /Max-Age=0/);
  console.log('[PASS] 10. 退出锁定接口正确清除 Cookie 并跳回验证页');

  // 11. /__auth/status returns 200 when authed and 401 when revoked/unauthed
  const rStatOk = await proxy(new Request('https://island.example.com/__auth/status', { headers: { cookie: childCookie } }));
  assert.equal(rStatOk.status, 200);
  const statBody = await rStatOk.json();
  assert.equal(statBody.ok, true);
  assert.equal(statBody.role, 'son');
  const rStatNo = await proxy(new Request('https://island.example.com/__auth/status', { headers: { cookie: friendCookie } }));
  assert.equal(rStatNo.status, 401);
  console.log('[PASS] 11. /__auth/status 状态接口准确区分有效与已撤销口令并返回角色');

  // 12. Role-tagged passcodes (dad: / mom: / son:) assign accurate roles
  process.env.ACCESS_CODES = 'son:kid111, dad:dad222, mom:mom333';
  const rDadLogin = await proxy(
    new Request('https://island.example.com/__auth/login', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ code: 'dad222', next: '/' }),
    }),
  );
  assert.equal(rDadLogin.status, 303);
  const dadCookie = (rDadLogin.headers.get('set-cookie') || '').split(';')[0];
  const rDadStat = await proxy(
    new Request('https://island.example.com/__auth/status', { headers: { cookie: dadCookie } }),
  );
  assert.equal(rDadStat.status, 200);
  assert.equal((await rDadStat.json()).role, 'dad');

  const rMomLogin = await proxy(
    new Request('https://island.example.com/__auth/login', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ code: 'mom:mom333', next: '/' }),
    }),
  );
  assert.equal(rMomLogin.status, 303);
  const momCookie = (rMomLogin.headers.get('set-cookie') || '').split(';')[0];
  const rMomStat = await proxy(
    new Request('https://island.example.com/__auth/status', { headers: { cookie: momCookie } }),
  );
  assert.equal(rMomStat.status, 200);
  assert.equal((await rMomStat.json()).role, 'mom');
  console.log('[PASS] 12. 角色前缀口令 (dad:/mom:/son:) 正确识别身份并支持纯口令或带前缀登录');
}

run().catch((err) => {
  console.error('[FAIL]', err);
  process.exit(1);
});
