import { useRef, useState } from 'react';
import { ZhVoiceBar } from '../../components/ZhVoiceBar';
import { LegacyIslandHost } from '../../core/LegacyIslandHost';
import { stopAllSpeech } from '../../core/speech';
import { clearAppTimers } from '../../core/timers';
import { mount } from './controller';
import { KanaQuizPanel } from './KanaQuizPanel';
import { templateHtml } from './template';
import './kata.css';

type KataTab = 'learn' | 'quiz' | 'words' | 'trains';

export default function KataIsland() {
  const [tab, setTab] = useState<KataTab>('learn');
  const legacyWrapRef = useRef<HTMLDivElement | null>(null);

  const switchTab = (next: KataTab) => {
    if (next === tab) return;
    stopAllSpeech();
    clearAppTimers();
    setTab(next);
    if (next !== 'quiz') {
      window.requestAnimationFrame(() => {
        const btn = legacyWrapRef.current?.querySelector<HTMLButtonElement>(
          `[data-act="kata-mode"][data-mode="${next}"]`,
        );
        btn?.click();
      });
    }
  };

  return (
    <>
      <ZhVoiceBar lang="ja" />
      <div className="island-mode-bar" role="tablist" aria-label="日语入门模式切换">
        <button
          type="button"
          className={`imb-btn${tab === 'learn' ? ' active' : ''}`}
          role="tab"
          aria-selected={tab === 'learn'}
          onClick={() => switchTab('learn')}
        >
          📖 认一认
        </button>
        <button
          type="button"
          className={`imb-btn${tab === 'quiz' ? ' active' : ''}`}
          role="tab"
          aria-selected={tab === 'quiz'}
          onClick={() => switchTab('quiz')}
        >
          🎯 假名测试
        </button>
        <button
          type="button"
          className={`imb-btn${tab === 'words' ? ' active' : ''}`}
          role="tab"
          aria-selected={tab === 'words'}
          onClick={() => switchTab('words')}
        >
          💬 词语短句
        </button>
        <button
          type="button"
          className={`imb-btn${tab === 'trains' ? ' active' : ''}`}
          role="tab"
          aria-selected={tab === 'trains'}
          onClick={() => switchTab('trains')}
        >
          🚄 电车馆
        </button>
      </div>

      <div ref={legacyWrapRef} hidden={tab === 'quiz'}>
        <LegacyIslandHost id="kata" html={templateHtml} mount={mount} />
      </div>

      {tab === 'quiz' && <KanaQuizPanel />}
    </>
  );
}
