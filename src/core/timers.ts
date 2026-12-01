/** 全局可控定时器管理：切页或模块卸载时统一清理，杜绝定时器泄漏 */

const timeoutIds = new Set<number>();
const intervalIds = new Set<number>();
const resetCallbacks = new Set<() => void>();

export function scheduleTask(fn: () => void, ms: number): number {
  const id = window.setTimeout(() => {
    timeoutIds.delete(id);
    fn();
  }, ms);
  timeoutIds.add(id);
  return id;
}

export function trackInterval(fn: () => void, ms: number): number {
  const id = window.setInterval(fn, ms);
  intervalIds.add(id);
  return id;
}

export function clearTrackedInterval(id: number | null): void {
  if (id === null) return;
  window.clearInterval(id);
  intervalIds.delete(id);
}

export function onClearTimers(cb: () => void): () => void {
  resetCallbacks.add(cb);
  return () => {
    resetCallbacks.delete(cb);
  };
}

export function clearAppTimers(): void {
  timeoutIds.forEach((id) => window.clearTimeout(id));
  timeoutIds.clear();
  intervalIds.forEach((id) => window.clearInterval(id));
  intervalIds.clear();
  resetCallbacks.forEach((cb) => {
    try {
      cb();
    } catch {
      // ignore
    }
  });
}
