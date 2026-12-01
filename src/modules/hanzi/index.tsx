import { useMemo, useState } from 'react';
import { DictationPanel, type DictationGroup } from '../../components/DictationPanel';
import { ZhVoiceBar } from '../../components/ZhVoiceBar';
import { LegacyIslandHost } from '../../core/LegacyIslandHost';
import { stopAllSpeech } from '../../core/speech';
import { clearAppTimers } from '../../core/timers';
import { HANZI, mount } from './controller';
import './hanzi.css';
import { templateHtml } from './template';

export default function HanziIsland() {
  const [tab, setTab] = useState<'learn' | 'dictation'>('learn');

  const dictationGroups = useMemo<DictationGroup[]>(() => {
    const mapEntry = (h: (typeof HANZI)[number]) => ({
      id: `hz-${h.g}-${h.c}`,
      answer: h.c,
      sub: h.py,
      meaning: h.words.join(' · '),
      hintWord: h.words[0] || h.c,
    });
    const grades = [
      { id: 'g2', label: '⭐ 二年级（推荐）', filter: (g: number) => g === 2 },
      { id: 'g1', label: '一年级', filter: (g: number) => g === 1 },
      { id: 'g3', label: '三年级', filter: (g: number) => g === 3 },
      { id: 'g456', label: '四～六年级', filter: (g: number) => g >= 4 },
      { id: 'all', label: '全部随机', filter: () => true },
    ];
    return grades.map((gr) => ({
      id: gr.id,
      label: gr.label,
      items: HANZI.filter((h) => gr.filter(h.g)).map(mapEntry),
    }));
  }, []);

  const switchTab = (next: 'learn' | 'dictation') => {
    if (next === tab) return;
    stopAllSpeech();
    clearAppTimers();
    setTab(next);
  };

  return (
    <>
      <ZhVoiceBar />
      <div className="island-mode-bar" role="tablist" aria-label="汉字模式切换">
        <button
          type="button"
          className={`imb-btn${tab === 'learn' ? ' active' : ''}`}
          role="tab"
          aria-selected={tab === 'learn'}
          onClick={() => switchTab('learn')}
        >
          ✏️ 认读与描红
        </button>
        <button
          type="button"
          className={`imb-btn${tab === 'dictation' ? ' active' : ''}`}
          role="tab"
          aria-selected={tab === 'dictation'}
          onClick={() => switchTab('dictation')}
        >
          🎙️ 自动报听写
        </button>
      </div>
      {tab === 'learn' ? (
        <LegacyIslandHost id="hanzi" html={templateHtml} mount={mount} />
      ) : (
        <DictationPanel
          mode="zh"
          moduleId="hanzi"
          title="🎙️ 汉字自动报听写"
          subtitle="AI 老师自动报词两遍 + 倒计时写本子，写完一键亮出田字格标准答案自查"
          groups={dictationGroups}
          defaultGroupId="g2"
        />
      )}
    </>
  );
}
