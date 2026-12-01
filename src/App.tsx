import { Suspense, useCallback, useEffect, useState } from 'react';
import { Header } from './components/Header';
import { HomeScreen } from './components/HomeScreen';
import { LoadingIsland } from './components/LoadingIsland';
import { stopAllSpeech } from './core/speech';
import { clearAppTimers } from './core/timers';
import { ISLAND_BY_ID } from './modules/registry';

function parseRouteFromLocation(): string | null {
  const path = window.location.pathname.replace(/^\/+|\/+$/g, '');
  if (!path) return null;
  return ISLAND_BY_ID[path] ? path : null;
}

export function App() {
  const [activeId, setActiveId] = useState<string | null>(() => parseRouteFromLocation());

  const navigate = useCallback((nextId: string | null) => {
    stopAllSpeech();
    clearAppTimers();
    const targetPath = nextId ? `/${nextId}` : '/';
    if (window.location.pathname !== targetPath) {
      window.history.pushState({ island: nextId }, '', targetPath);
    }
    setActiveId(nextId);
    if (window.scrollY > 0) window.scrollTo(0, 0);
  }, []);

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

  const activeModule = activeId ? ISLAND_BY_ID[activeId] : null;
  const ActiveComponent = activeModule?.component ?? null;

  return (
    <div className="app">
      <Header showHome={Boolean(activeModule)} onGoHome={() => navigate(null)} />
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
