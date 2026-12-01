import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import { App } from './App';
import { initAiTtsBridge } from './core/aiTts';
import { verifyOnlineSession } from './core/authGuard';
import { initSpeechEngine } from './core/speech';
import { initTelemetrySync } from './core/telemetry';
import './styles/base.css';
import './styles/responsive.css';

verifyOnlineSession();
initSpeechEngine();
initAiTtsBridge();
initTelemetrySync();

// 注册 PWA Service Worker：开启离线缓存并在新版本发布时自动静默更新
registerSW({ immediate: true });

const rootEl = document.getElementById('root');
if (rootEl) {
  createRoot(rootEl).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}
