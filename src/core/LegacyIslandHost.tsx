import { useEffect, useRef } from 'react';
import { stopAllSpeech } from './speech';
import { clearAppTimers } from './timers';

export type IslandMountFn = (root: HTMLElement) => void | (() => void);

interface LegacyIslandHostProps {
  id: string;
  html: string;
  mount: IslandMountFn;
}

/**
 * 隔离式模块宿主组件：
 * - 让现有 8 个高互动模块零回归挂载到 React 树内
 * - 卸载时自动执行模块清理函数 + 停止朗读 + 清空定时器，防止跨模块泄漏
 */
export function LegacyIslandHost({ id, html, mount }: LegacyIslandHostProps) {
  const ref = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.innerHTML = html;
    const cleanup = mount(el);
    return () => {
      try {
        if (typeof cleanup === 'function') cleanup();
      } finally {
        stopAllSpeech();
        clearAppTimers();
      }
    };
  }, [html, mount]);

  return <section ref={ref} className="screen active" id={`screen-${id}`} />;
}
