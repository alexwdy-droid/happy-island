import { useCallback, useEffect, useMemo, useState } from 'react';
import { DictationPanel, type DictationEntry, type DictationGroup } from '../../components/DictationPanel';
import { ZhVoiceBar } from '../../components/ZhVoiceBar';
import { LegacyIslandHost } from '../../core/LegacyIslandHost';
import {
  GRADE_META,
  getCachedGradeHanzi,
  getCachedHanziIndex,
  loadGradeHanzi,
  loadHanziIndex,
  loadSavedCustomHanziText,
  parseCustomDictationTokens,
  saveCustomHanziText,
  type HanziIndexEntry,
  type HanziItem,
} from '../../core/hanziData';
import { stopAllSpeech } from '../../core/speech';
import { clearAppTimers } from '../../core/timers';
import { mount } from './controller';
import './hanzi.css';
import { templateHtml } from './template';

function mapHanziToDictation(h: HanziItem): DictationEntry {
  return {
    id: `hz-${h.g}-${h.term}-${h.c}`,
    answer: h.c,
    sub: h.py,
    meaning: h.words.join(' · '),
    hintWord: h.words[0] || h.c,
  };
}

function gradeNumberForGroup(groupId: string): number | null {
  const m = groupId.match(/^g([1-6])/);
  return m ? Number(m[1]) : null;
}

export default function HanziIsland() {
  const [tab, setTab] = useState<'learn' | 'dictation'>('learn');
  const [selectedGroupId, setSelectedGroupId] = useState<string>('g2-1');
  const [gradeMap, setGradeMap] = useState<Partial<Record<number, HanziItem[]>>>(() => {
    const init: Partial<Record<number, HanziItem[]>> = {};
    for (let g = 1; g <= 6; g++) {
      const cached = getCachedGradeHanzi(g);
      if (cached) init[g] = cached;
    }
    return init;
  });
  const [indexMap, setIndexMap] = useState<Record<string, HanziIndexEntry> | null>(() =>
    getCachedHanziIndex(),
  );
  const [customText, setCustomText] = useState<string>(() => loadSavedCustomHanziText());
  const [loadingGroup, setLoadingGroup] = useState<boolean>(false);

  const ensureGradeLoaded = useCallback(async (g: number) => {
    const cached = getCachedGradeHanzi(g);
    if (cached) {
      setGradeMap((prev) => (prev[g] ? prev : { ...prev, [g]: cached }));
      return;
    }
    setLoadingGroup(true);
    try {
      const list = await loadGradeHanzi(g);
      setGradeMap((prev) => ({ ...prev, [g]: list }));
    } catch {
      // ignore
    } finally {
      setLoadingGroup(false);
    }
  }, []);

  const ensureIndexLoaded = useCallback(async () => {
    if (getCachedHanziIndex()) {
      setIndexMap(getCachedHanziIndex());
      return;
    }
    try {
      const idx = await loadHanziIndex();
      setIndexMap(idx);
    } catch {
      // ignore
    }
  }, []);

  // 切换到听写页时，默认确保二年级已加载；选中其他年级时按需拉取
  useEffect(() => {
    if (tab !== 'dictation') return;
    const g = gradeNumberForGroup(selectedGroupId);
    if (g) {
      void ensureGradeLoaded(g);
    } else if (selectedGroupId === 'custom') {
      void ensureIndexLoaded();
    }
  }, [tab, selectedGroupId, ensureGradeLoaded, ensureIndexLoaded]);

  // 监听描红页修改自定义生字单事件，保持实时同步
  useEffect(() => {
    const onCustomChange = () => {
      setCustomText(loadSavedCustomHanziText());
    };
    window.addEventListener('hi-custom-hanzi-changed', onCustomChange);
    return () => window.removeEventListener('hi-custom-hanzi-changed', onCustomChange);
  }, []);

  const customItems = useMemo(
    () => parseCustomDictationTokens(customText, indexMap),
    [customText, indexMap],
  );

  const dictationGroups = useMemo<DictationGroup[]>(() => {
    const g1 = gradeMap[1] || [];
    const g2 = gradeMap[2] || [];
    const g3 = gradeMap[3] || [];
    const g4 = gradeMap[4] || [];
    const g5 = gradeMap[5] || [];
    const g6 = gradeMap[6] || [];

    const onlyWrite = (list: HanziItem[], term?: '上' | '下') =>
      list
        .filter((h) => h.t === '1' && (!term || h.term === term))
        .map(mapHanziToDictation);

    return [
      {
        id: 'g2-1',
        label: '⭐ 二年级上·一类',
        items: onlyWrite(g2, '上'),
        countHint: GRADE_META[2].t1Up,
      },
      {
        id: 'g2-2',
        label: '⭐ 二年级下·一类',
        items: onlyWrite(g2, '下'),
        countHint: GRADE_META[2].t1Down,
      },
      {
        id: 'g1-1',
        label: '一年级上·一类',
        items: onlyWrite(g1, '上'),
        countHint: GRADE_META[1].t1Up,
      },
      {
        id: 'g1-2',
        label: '一年级下·一类',
        items: onlyWrite(g1, '下'),
        countHint: GRADE_META[1].t1Down,
      },
      {
        id: 'g3-1',
        label: '三年级上·一类',
        items: onlyWrite(g3, '上'),
        countHint: GRADE_META[3].t1Up,
      },
      {
        id: 'g3-2',
        label: '三年级下·一类',
        items: onlyWrite(g3, '下'),
        countHint: GRADE_META[3].t1Down,
      },
      {
        id: 'g4',
        label: '四年级·一类',
        items: onlyWrite(g4),
        countHint: GRADE_META[4].t1Up + GRADE_META[4].t1Down,
      },
      {
        id: 'g5',
        label: '五年级·一类',
        items: onlyWrite(g5),
        countHint: GRADE_META[5].t1Up + GRADE_META[5].t1Down,
      },
      {
        id: 'g6',
        label: '六年级·一类',
        items: onlyWrite(g6),
        countHint: GRADE_META[6].t1Up + GRADE_META[6].t1Down,
      },
      {
        id: 'custom',
        label: '✍️ 自定义字单',
        items: customItems,
      },
    ];
  }, [gradeMap, customItems]);

  const handleSelectGroup = (id: string) => {
    setSelectedGroupId(id);
    const g = gradeNumberForGroup(id);
    if (g) {
      void ensureGradeLoaded(g);
    } else if (id === 'custom') {
      void ensureIndexLoaded();
    }
  };

  const handleCustomTextChange = (val: string) => {
    setCustomText(val);
    saveCustomHanziText(val);
  };

  const switchTab = (next: 'learn' | 'dictation') => {
    if (next === tab) return;
    stopAllSpeech();
    clearAppTimers();
    setTab(next);
  };

  const customSlot =
    selectedGroupId === 'custom' ? (
      <div className="hz-dt-custom">
        <div className="hz-custom-tip">
          📋 粘贴今晚要听写的生字或词语：<strong>用空格/逗号隔开</strong>会按词语报听写（如「寻找 眼睛 肚皮」）；<strong>连续输入汉字</strong>会按单字配组词报听写（如「找哪宽眼睛」）。
        </div>
        <textarea
          className="hz-custom-input"
          rows={2}
          value={customText}
          onChange={(e) => handleCustomTextChange(e.target.value)}
          placeholder="例：寻找 眼睛 肚皮 孩子 跳舞   或   找哪宽眼睛肚皮孩跳"
        />
        <div className="hz-custom-actions">
          <button
            type="button"
            className="btn ghost sm"
            onClick={() => handleCustomTextChange('寻找 眼睛 肚皮 孩子 跳舞 变化 海洋 办法')}
          >
            ✨ 填入二年级词语示例
          </button>
          {customText && (
            <button
              type="button"
              className="btn ghost sm"
              onClick={() => handleCustomTextChange('')}
            >
              清空
            </button>
          )}
          <span className="hz-custom-count">已识别 {customItems.length} 项</span>
        </div>
      </div>
    ) : null;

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
          title="🎙️ 汉字自动报听写 · 人教版全套"
          subtitle="覆盖 1～6 年级全部 2,500 个一类会写字，支持自定义字单！AI 老师自动报词两遍，写完一键亮出田字格标准答案"
          groups={dictationGroups}
          defaultGroupId="g2-1"
          onSelectGroup={handleSelectGroup}
          loading={loadingGroup}
          customSlot={customSlot}
        />
      )}
    </>
  );
}
