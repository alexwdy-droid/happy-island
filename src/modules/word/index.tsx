import { useMemo, useState } from 'react';
import { DictationPanel, type DictationGroup } from '../../components/DictationPanel';
import { ZhVoiceBar } from '../../components/ZhVoiceBar';
import { LegacyIslandHost } from '../../core/LegacyIslandHost';
import { stopAllSpeech } from '../../core/speech';
import { clearAppTimers } from '../../core/timers';
import { mount, WORD_DATA } from './controller';
import { DialogueGrammarPanel } from './DialogueGrammarPanel';
import { templateHtml } from './template';
import { WordMeaningQuiz } from './WordMeaningQuiz';
import './word.css';

type WordTab = 'learn' | 'quiz' | 'dictation' | 'dialogue';

export default function WordIsland() {
  const [tab, setTab] = useState<WordTab>('learn');

  const dictationGroups = useMemo<DictationGroup[]>(() => {
    const mapEntry = (w: (typeof WORD_DATA)[number]) => ({
      id: `wd-${w.lv}-${w.w}`,
      answer: w.w,
      sub: w.e,
      meaning: w.zh,
      hintWord: w.zh,
      example: w.s,
    });
    return [
      { id: 'lv1', label: '⭐ 三年级基础（推荐）', items: WORD_DATA.filter((w) => w.lv === 1).map(mapEntry) },
      { id: 'lv2', label: '四年级生活', items: WORD_DATA.filter((w) => w.lv === 2).map(mapEntry) },
      { id: 'lv3', label: '五年级活动', items: WORD_DATA.filter((w) => w.lv === 3).map(mapEntry) },
      { id: 'lv4', label: '六年级提升', items: WORD_DATA.filter((w) => w.lv === 4).map(mapEntry) },
      { id: 'all', label: '全部随机', items: WORD_DATA.map(mapEntry) },
    ];
  }, []);

  const switchTab = (next: WordTab) => {
    if (next === tab) return;
    stopAllSpeech();
    clearAppTimers();
    setTab(next);
  };

  return (
    <>
      <ZhVoiceBar lang="en" />
      <div className="island-mode-bar" role="tablist" aria-label="英语单词模式切换">
        <button
          type="button"
          className={`imb-btn${tab === 'learn' ? ' active' : ''}`}
          role="tab"
          aria-selected={tab === 'learn'}
          onClick={() => switchTab('learn')}
        >
          📚 认词拼写
        </button>
        <button
          type="button"
          className={`imb-btn${tab === 'quiz' ? ' active' : ''}`}
          role="tab"
          aria-selected={tab === 'quiz'}
          onClick={() => switchTab('quiz')}
        >
          🎯 词义测试
        </button>
        <button
          type="button"
          className={`imb-btn${tab === 'dictation' ? ' active' : ''}`}
          role="tab"
          aria-selected={tab === 'dictation'}
          onClick={() => switchTab('dictation')}
        >
          🎙️ 报听写
        </button>
        <button
          type="button"
          className={`imb-btn${tab === 'dialogue' ? ' active' : ''}`}
          role="tab"
          aria-selected={tab === 'dialogue'}
          onClick={() => switchTab('dialogue')}
        >
          💬 对话语法
        </button>
      </div>
      {tab === 'learn' ? (
        <LegacyIslandHost id="word" html={templateHtml} mount={mount} />
      ) : tab === 'quiz' ? (
        <WordMeaningQuiz />
      ) : tab === 'dictation' ? (
        <DictationPanel
          mode="en"
          moduleId="word"
          title="🎙️ 英语单词自动报听写"
          subtitle="支持「听美式发音写单词」与「听中文默写英文」，写完一键核对打勾赢星星"
          groups={dictationGroups}
          defaultGroupId="lv1"
        />
      ) : (
        <DialogueGrammarPanel />
      )}
    </>
  );
}
