import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { Header } from './components/Header';
import { HomeScreen } from './components/HomeScreen';
import { LoadingIsland } from './components/LoadingIsland';
import { stopAllSpeech } from './core/speech';
import { isSonTrackedModule, recordEvent } from './core/telemetry';
import { clearAppTimers } from './core/timers';
import { ISLAND_BY_ID } from './modules/registry';

const ParentDashboard = lazy(() => import('./modules/parent'));

function parseRouteFromLocation(): string | null {
  const path = window.location.pathname.replace(/^\/+|\/+$/g, '');
  if (!path) return null;
  if (path === 'parent') return 'parent';
  return ISLAND_BY_ID[path] ? path : null;
}

export function App() {
  const [activeId, setActiveId] = useState<string | null>(() => parseRouteFromLocation());
  const lastVisitRef = useRef<Record<string, number>>({});

  const trackModuleVisit = useCallback((id: string) => {
    if (!isSonTrackedModule(id)) return;
    const mod = ISLAND_BY_ID[id];
    if (!mod) return;
    const now = Date.now();
    // 3 分钟内重复进出同一模块不重复记流水，保持家长时间轴清爽
    if (now - (lastVisitRef.current[id] || 0) < 3 * 60 * 1000) return;
    lastVisitRef.current[id] = now;
    recordEvent({
      module: id,
      action: 'visit',
      title: `进入「${mod.title}」练习`,
      stars: 0,
    });
  }, []);

  const navigate = useCallback(
    (nextId: string | null) => {
      stopAllSpeech();
      clearAppTimers();
      const targetPath = nextId ? `/${nextId}` : '/';
      if (window.location.pathname !== targetPath) {
        window.history.pushState({ island: nextId }, '', targetPath);
      }
      setActiveId(nextId);
      if (nextId && nextId !== 'parent') trackModuleVisit(nextId);
      if (window.scrollY > 0) window.scrollTo(0, 0);
    },
    [trackModuleVisit],
  );

  useEffect(() => {
    window.scrollTo(0, 0);
    const raf = window.requestAnimationFrame(() => {
      if (window.scrollY > 0) window.scrollTo(0, 0);
    });
    if (activeId && activeId !== 'parent') {
      trackModuleVisit(activeId);
    }
    return () => window.cancelAnimationFrame(raf);
  }, [activeId, trackModuleVisit]);

  useEffect(() => {
    const onPopState = () => {
      stopAllSpeech();
      clearAppTimers();
      setActiveId(parseRouteFromLocation());
      if (window.scrollY > 0) window.scrollTo(0, 0);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const isParent = activeId === 'parent';
  const activeModule = activeId && !isParent ? ISLAND_BY_ID[activeId] : null;
  const ActiveComponent = isParent ? ParentDashboard : activeModule?.component ?? null;

  return (
    <div className={`app${ActiveComponent ? ' has-subpage' : ''}`}>
      <Header
        showHome={Boolean(ActiveComponent)}
        longPressHome={activeId === 'baby' || activeId === 'shimajiro'}
        onGoHome={() => navigate(null)}
      />
      {ActiveComponent ? (
        <Suspense fallback={<LoadingIsland />}>
          <ActiveComponent />
        </Suspense>
      ) : (
        <HomeScreen onSelectModule={(id) => navigate(id)} />
      )}
    </div>
  );
}
