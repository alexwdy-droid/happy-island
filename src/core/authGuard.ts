import { clearStoredFamilyRole, setFamilyRole, type FamilyRole } from './profile';

/** 清理 PWA 缓存并注销 Service Worker，用于退出锁定或口令被撤销时防止读取旧缓存 */
export async function clearPwaCaches(): Promise<void> {
  clearStoredFamilyRole();
  try {
    if ('serviceWorker' in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map((r) => r.unregister()));
    }
  } catch {
    // ignore
  }
  try {
    if ('caches' in window) {
      const keys = await window.caches.keys();
      await Promise.all(keys.map((k) => window.caches.delete(k)));
    }
  } catch {
    // ignore
  }
}

/**
 * 联网启动时向服务端核验通行口令是否仍然有效，并同步当前设备的家庭角色：
 * - 若口令已被家长撤销或过期（服务端返回 401 / 503），立即清掉 PWA 本地缓存并刷新进入服务端锁屏页
 * - 若通过，同步服务端签发的 role (son / dad / mom / baby)
 */
export function verifyOnlineSession(): void {
  if (window.location.hostname === '127.0.0.1' || window.location.hostname === 'localhost') {
    return;
  }
  if (!navigator.onLine) return;

  void fetch('/__auth/status', {
    cache: 'no-store',
    credentials: 'same-origin',
  })
    .then(async (res) => {
      if (res.status === 401 || res.status === 503) {
        await clearPwaCaches();
        window.location.replace('/');
        return;
      }
      if (res.ok) {
        const json = (await res.json().catch(() => ({}))) as { ok?: boolean; role?: FamilyRole };
        if (json.ok && json.role) {
          setFamilyRole(json.role);
        }
      }
    })
    .catch(() => {
      // 网络波动或离线时保留本地缓存体验，不强制踢出
    });
}
