import { useMemo, useState } from 'react';
import { beep } from '../../core/sfx';
import { speakJa } from '../../core/speech';
import { JP_ALL_LESSONS, getLessonStage, type CourseStage } from './jpCourseData';
import { stripRuby } from './jpSrs';
import { JpLevelTree } from './JpLevelTree';
import {
  DEFAULT_ROADMAP_STAGES,
  getStageStats,
  loadRoadmapState,
  N2_TARGET_DATE,
  nextSkillStatus,
  PILLAR_MAP,
  PILLAR_META,
  saveRoadmapState,
  type JlptStage,
  type JlptStageId,
  type PillarCategory,
  type RoadmapJumpTab,
  type RoadmapStorageState,
  type SkillNode,
  type SkillStatus,
} from './jpRoadmapData';

interface JpRoadmapPanelProps {
  onJumpTab?: (tab: RoadmapJumpTab) => void;
  onJumpLesson?: (lessonId: string) => void;
  completedLessonIds?: string[];
  speechRate?: number;
}

const STATUS_META: Record<
  SkillStatus,
  { label: string; questLabel: string; icon: string; questIcon: string }
> = {
  todo: { label: '未开始', questLabel: '待挑战', icon: '⬜', questIcon: '🗼' },
  learning: { label: '练习中', questLabel: '实战中', icon: '🔵', questIcon: '🚶' },
  mastered: { label: '已肌肉记忆', questLabel: '已点亮', icon: '🟢', questIcon: '⭐' },
};

const STAGE_ORDER: Record<JlptStageId, number> = {
  N5: 1,
  N4: 2,
  N3: 3,
  N2: 4,
  N1: 5,
};

function calcCountdown(targetDateStr: string): { days: number; weeks: number } {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const target = new Date(`${targetDateStr}T00:00:00`);
  const diffMs = target.getTime() - today.getTime();
  const days = Math.max(0, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
  const weeks = Math.max(0, Math.floor(days / 7));
  return { days, weeks };
}

export function JpRoadmapPanel({
  onJumpTab,
  onJumpLesson,
  completedLessonIds = [],
  speechRate = 0.94,
}: JpRoadmapPanelProps) {
  const [state, setState] = useState<RoadmapStorageState>(() => loadRoadmapState());
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStage, setFilterStage] = useState<JlptStageId | 'ALL'>('ALL');
  const [filterPillar, setFilterPillar] = useState<PillarCategory | 'ALL'>('ALL');
  const [collapsedPillars, setCollapsedPillars] = useState<Record<string, boolean>>({});
  const [formulaStage, setFormulaStage] = useState<CourseStage | 'ALL'>('N5N4');
  const [formulaOnlyDone, setFormulaOnlyDone] = useState(false);
  const [formulaExpanded, setFormulaExpanded] = useState(true);

  const completedSet = useMemo(() => new Set(completedLessonIds), [completedLessonIds]);
  const formulaLessons = useMemo(() => {
    return JP_ALL_LESSONS.filter((l) => {
      if (formulaStage !== 'ALL' && getLessonStage(l) !== formulaStage) return false;
      if (formulaOnlyDone && !completedSet.has(l.id)) return false;
      return true;
    });
  }, [formulaStage, formulaOnlyDone, completedSet]);

  const updateState = (updater: (prev: RoadmapStorageState) => RoadmapStorageState) => {
    setState((prev) => {
      const next = updater(prev);
      saveRoadmapState(next);
      return next;
    });
  };

  const countdown = useMemo(() => calcCountdown(N2_TARGET_DATE), []);

  const stageStatsMap = useMemo(() => {
    const out: Record<JlptStageId, ReturnType<typeof getStageStats>> = {
      N5: { total: 0, mastered: 0, learning: 0, percent: 0 },
      N4: { total: 0, mastered: 0, learning: 0, percent: 0 },
      N3: { total: 0, mastered: 0, learning: 0, percent: 0 },
      N2: { total: 0, mastered: 0, learning: 0, percent: 0 },
      N1: { total: 0, mastered: 0, learning: 0, percent: 0 },
    };
    for (const st of DEFAULT_ROADMAP_STAGES) {
      out[st.id] = getStageStats(st, state.statuses);
    }
    return out;
  }, [state.statuses]);

  // 自动推算当前坐标所处阶段：优先取第一个未 100% 通关的阶段
  const currentActiveStage: JlptStage = useMemo(() => {
    for (const st of DEFAULT_ROADMAP_STAGES) {
      const stats = stageStatsMap[st.id];
      if (stats.mastered < stats.total) return st;
    }
    return DEFAULT_ROADMAP_STAGES[DEFAULT_ROADMAP_STAGES.length - 1];
  }, [stageStatsMap]);

  // N5 → N2 总体进度（以 N2 为核心通关目标）
  const n2OverallStats = useMemo(() => {
    const targetStages = DEFAULT_ROADMAP_STAGES.filter((s) => s.id !== 'N1');
    let total = 0;
    let mastered = 0;
    let learning = 0;
    for (const st of targetStages) {
      const stat = stageStatsMap[st.id];
      total += stat.total;
      mastered += stat.mastered;
      learning += stat.learning;
    }
    const percent = total > 0 ? Math.round(((mastered + learning * 0.4) / total) * 100) : 0;
    return { total, mastered, learning, percent: Math.min(100, percent) };
  }, [stageStatsMap]);

  const allSkillsIndexed = useMemo(() => {
    const list: Array<{ stage: JlptStage; skill: SkillNode }> = [];
    for (const stage of DEFAULT_ROADMAP_STAGES) {
      for (const skill of stage.skills) {
        list.push({ stage, skill });
      }
    }
    return list;
  }, []);

  const focusItems = useMemo(() => {
    return state.focusIds
      .map((id) => allSkillsIndexed.find((item) => item.skill.id === id))
      .filter((x): x is { stage: JlptStage; skill: SkillNode } => Boolean(x));
  }, [state.focusIds, allSkillsIndexed]);

  const selectedStageObj = useMemo(
    () =>
      DEFAULT_ROADMAP_STAGES.find((s) => s.id === state.selectedStage) ?? DEFAULT_ROADMAP_STAGES[1],
    [state.selectedStage],
  );

  const handleCycleStatus = (skillId: string) => {
    const cur = state.statuses[skillId] ?? 'todo';
    const next = nextSkillStatus(cur);
    beep(next === 'mastered' ? 'ok' : 'no');
    updateState((prev) => ({
      ...prev,
      statuses: {
        ...prev.statuses,
        [skillId]: next,
      },
    }));
  };

  const handleToggleFocus = (skillId: string) => {
    updateState((prev) => {
      const exists = prev.focusIds.includes(skillId);
      const nextFocus = exists
        ? prev.focusIds.filter((id) => id !== skillId)
        : [skillId, ...prev.focusIds].slice(0, 3);
      return { ...prev, focusIds: nextFocus };
    });
  };

  const handleSelectStage = (stageId: JlptStageId) => {
    updateState((prev) => ({ ...prev, selectedStage: stageId }));
  };

  const togglePillar = (pillar: PillarCategory) => {
    setCollapsedPillars((prev) => ({ ...prev, [pillar]: !prev[pillar] }));
  };

  // 底部知识归类器筛选结果
  const classifierResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const hasFilter = q.length > 0 || filterStage !== 'ALL' || filterPillar !== 'ALL';
    if (!hasFilter) return [];
    return allSkillsIndexed.filter(({ stage, skill }) => {
      if (filterStage !== 'ALL' && stage.id !== filterStage) return false;
      if (filterPillar !== 'ALL' && skill.pillar !== filterPillar) return false;
      if (!q) return true;
      const hay = [
        stage.id,
        stage.levelName,
        skill.title,
        skill.coreConcept,
        ...(skill.examples || []),
        ...(skill.tags || []),
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [allSkillsIndexed, searchQuery, filterStage, filterPillar]);

  const curOrder = STAGE_ORDER[currentActiveStage.id];

  return (
    <div className="panel-card jp-panel jp-rm-root">
      {/* 1. 顶部：当前坐标卡片 */}
      <div className="jp-rm-hero">
        <div className="jp-rm-hero-top">
          <div>
            <div className="jp-rm-eyebrow">🧭 爸爸的日本语馆 · 学习罗盘 (JLPT N5 → N2)</div>
            <h2 className="jp-rm-title">
              当前坐标：{currentActiveStage.levelName}
            </h2>
            <p className="jp-rm-sub">{currentActiveStage.positioning}</p>
          </div>
          <div className="jp-rm-countdown" aria-label="N2 考试倒计时">
            <span className="jp-rm-cd-label">🎯 2027.12 N2 决战</span>
            <strong className="jp-rm-cd-days">{countdown.days} 天</strong>
            <span className="jp-rm-cd-weeks">约 {countdown.weeks} 周</span>
          </div>
        </div>

        <div className="jp-rm-overall">
          <div className="jp-rm-overall-head">
            <span>N5 → N2 通关总进度</span>
            <b>
              {n2OverallStats.mastered}/{n2OverallStats.total} 节点已肌肉记忆 · {n2OverallStats.percent}%
            </b>
          </div>
          <div className="jp-rm-bar-track">
            <div
              className="jp-rm-bar-fill"
              style={{ width: `${n2OverallStats.percent}%` }}
            />
          </div>
        </div>

        <div className="jp-rm-focus-box">
          <div className="jp-rm-focus-head">
            <span>📌 本周主线任务（建议聚焦 1–2 项，避免贪多）</span>
          </div>
          {focusItems.length === 0 ? (
            <div className="jp-rm-focus-empty">
              在下方技能树里点击任意知识点的「📌 设为本周主线」，即可置顶到这里。
            </div>
          ) : (
            <div className="jp-rm-focus-list">
              {focusItems.map(({ stage, skill }) => {
                const st = state.statuses[skill.id] ?? skill.status;
                const pillar = PILLAR_MAP[skill.pillar];
                return (
                  <div key={skill.id} className="jp-rm-focus-item">
                    <button
                      type="button"
                      className={`jp-rm-status-chip is-${st}`}
                      onClick={() => handleCycleStatus(skill.id)}
                      title="点击切换掌握状态"
                    >
                      {skill.pillar === 'tokyo_quest'
                        ? STATUS_META[st].questIcon
                        : STATUS_META[st].icon}{' '}
                      {stage.id}
                    </button>
                    <div
                      className="jp-rm-focus-text"
                      onClick={() => handleSelectStage(stage.id)}
                    >
                      <strong>
                        {pillar.icon} {skill.title}
                      </strong>
                      <span>{skill.coreConcept}</span>
                    </div>
                    {skill.jumpTab && onJumpTab && (
                      <button
                        type="button"
                        className="jp-rm-mini-link"
                        onClick={() => onJumpTab(skill.jumpTab!)}
                      >
                        {skill.jumpLabel || '去练习'} →
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* 1.2 JLPT N5–N1 级别作用与知识点树状图（默认收起为单个按钮） */}
      <JpLevelTree />

      {/* 1.5 句型公式速查与复盘（把主线课公式串成一张地图） */}
      <div className="jp-rm-section jp-rm-formula-sec">
        <div className="jp-rm-sec-head">
          <h3>📐 主线课句型公式速查与复盘</h3>
          <button
            type="button"
            className="jp-rm-mini-link"
            onClick={() => setFormulaExpanded((v) => !v)}
          >
            {formulaExpanded ? '收起 ▲' : '展开 ▼'}
          </button>
        </div>
        {formulaExpanded && (
          <>
            <div className="jp-rm-formula-bar">
              {(
                [
                  { id: 'N5N4', label: 'N5-N4 (1-12课)' },
                  { id: 'N3', label: 'N3 (13-24课)' },
                  { id: 'N2', label: 'N2 (25-36课)' },
                  { id: 'N1', label: 'N1 (37-48课)' },
                  { id: 'ALL', label: '全部 48 课' },
                ] as Array<{ id: CourseStage | 'ALL'; label: string }>
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  className={`jp-rm-f-chip${formulaStage === tab.id ? ' is-active' : ''}`}
                  onClick={() => setFormulaStage(tab.id)}
                >
                  {tab.label}
                </button>
              ))}
              <button
                type="button"
                className={`jp-rm-f-chip${formulaOnlyDone ? ' is-active' : ''}`}
                onClick={() => setFormulaOnlyDone((v) => !v)}
              >
                {formulaOnlyDone ? '✅ 仅看已学' : '○ 仅看已学'}（{completedLessonIds.length}）
              </button>
            </div>
            {formulaLessons.length === 0 ? (
              <div className="jp-rm-focus-empty">
                当前筛选下暂无课程，取消「仅看已学」即可查看全部句型公式。
              </div>
            ) : (
              <div className="jp-rm-formula-grid">
                {formulaLessons.map((lesson) => {
                  const isDone = completedSet.has(lesson.id);
                  const firstEx = lesson.miniExamples[0];
                  return (
                    <div
                      key={lesson.id}
                      className={`jp-rm-formula-card${isDone ? ' is-done' : ''}`}
                    >
                      <div className="jp-rm-fc-head">
                        <span className="jp-rm-fc-num">
                          {lesson.emoji} 第 {lesson.num} 课{isDone ? ' · ✅已学' : ''}
                        </span>
                        {onJumpLesson && (
                          <button
                            type="button"
                            className="jp-rm-mini-link"
                            onClick={() => onJumpLesson(lesson.id)}
                          >
                            回本课复习 →
                          </button>
                        )}
                      </div>
                      <div className="jp-rm-fc-title">{lesson.title}</div>
                      <div className="jp-rm-fc-formula">{lesson.formula}</div>
                      {firstEx && (
                        <button
                          type="button"
                          className="jp-rm-fc-ex"
                          onClick={() => speakJa(stripRuby(firstEx.jpRuby), speechRate)}
                          title="点击听例句发音"
                        >
                          <span>🔊 {stripRuby(firstEx.jpRuby)}</span>
                          <small>{firstEx.zh}</small>
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>

      {/* 2. 中部：五阶地铁线路图 */}
      <div className="jp-rm-section">
        <div className="jp-rm-sec-head">
          <h3>🚇 五阶通关地铁线路图</h3>
          <span className="jp-rm-sec-hint">点击任意站点展开该阶段技能树</span>
        </div>
        <div className="jp-rm-metro" role="tablist" aria-label="JLPT 阶段切换">
          {DEFAULT_ROADMAP_STAGES.map((stage) => {
            const stats = stageStatsMap[stage.id];
            const isCompleted = stats.total > 0 && stats.mastered === stats.total;
            const isCurrent = stage.id === currentActiveStage.id;
            const isSelected = stage.id === selectedStageObj.id;
            const stateClass = isCompleted
              ? 'is-done'
              : isCurrent
                ? 'is-current'
                : stats.learning > 0 || stats.mastered > 0
                  ? 'is-started'
                  : 'is-locked';
            return (
              <button
                key={stage.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                className={`jp-rm-node ${stateClass}${isSelected ? ' is-selected' : ''}${stage.isGoal ? ' is-goal' : ''}`}
                onClick={() => handleSelectStage(stage.id)}
              >
                <div className="jp-rm-node-dot">
                  {isCompleted ? '✓' : isCurrent ? '📍' : stage.isGoal ? '★' : stage.stageNum}
                </div>
                <div className="jp-rm-node-id">
                  {stage.id}
                  {stage.isGoal && <em className="jp-rm-goal-tag">目标</em>}
                </div>
                <div className="jp-rm-node-title">{stage.shortTitle}</div>
                <div className="jp-rm-node-pct">
                  {stats.mastered}/{stats.total} · {stats.percent}%
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 3. 下部：当前选中阶段的四大支柱技能树 Checklist */}
      <div className="jp-rm-section">
        <div className="jp-rm-stage-banner">
          <div>
            <h3>{selectedStageObj.levelName}</h3>
            <p>{selectedStageObj.positioning}</p>
          </div>
          <div className="jp-rm-stage-badge">
            {stageStatsMap[selectedStageObj.id].mastered}/
            {stageStatsMap[selectedStageObj.id].total} 已通关
          </div>
        </div>

        <div className="jp-rm-pillars">
          {PILLAR_META.map((pillar) => {
            const skills = selectedStageObj.skills.filter((s) => s.pillar === pillar.id);
            if (skills.length === 0) return null;
            const isCollapsed = Boolean(collapsedPillars[pillar.id]);
            const doneCount = skills.filter(
              (s) => (state.statuses[s.id] ?? s.status) === 'mastered',
            ).length;

            return (
              <div
                key={pillar.id}
                className={`jp-rm-pillar-card${pillar.id === 'tokyo_quest' ? ' is-quest' : ''}`}
              >
                <button
                  type="button"
                  className="jp-rm-pillar-head"
                  onClick={() => togglePillar(pillar.id)}
                  aria-expanded={!isCollapsed}
                >
                  <div className="jp-rm-pillar-title">
                    <span className="jp-rm-pillar-ico">{pillar.icon}</span>
                    <div>
                      <strong>{pillar.label}</strong>
                      <small>{pillar.subtitle}</small>
                    </div>
                  </div>
                  <div className="jp-rm-pillar-right">
                    <span className="jp-rm-pillar-count">
                      {doneCount}/{skills.length}
                    </span>
                    <span className="jp-rm-chevron">{isCollapsed ? '▸' : '▾'}</span>
                  </div>
                </button>

                {!isCollapsed && (
                  <div className="jp-rm-skill-list">
                    {skills.map((skill) => {
                      const st = state.statuses[skill.id] ?? skill.status;
                      const isQuest = skill.pillar === 'tokyo_quest';
                      const isFocused = state.focusIds.includes(skill.id);
                      return (
                        <div key={skill.id} className={`jp-rm-skill is-${st}`}>
                          <div className="jp-rm-skill-top">
                            <button
                              type="button"
                              className={`jp-rm-status-btn is-${st}`}
                              onClick={() => handleCycleStatus(skill.id)}
                              title="点击切换：未开始 → 练习中 → 已肌肉记忆"
                            >
                              <span>{isQuest ? STATUS_META[st].questIcon : STATUS_META[st].icon}</span>
                              <b>{isQuest ? STATUS_META[st].questLabel : STATUS_META[st].label}</b>
                            </button>
                            <div className="jp-rm-skill-actions">
                              <button
                                type="button"
                                className={`jp-rm-pin-btn${isFocused ? ' active' : ''}`}
                                onClick={() => handleToggleFocus(skill.id)}
                              >
                                {isFocused ? '📌 已置顶主线' : '📌 设为本周主线'}
                              </button>
                              {skill.jumpTab && onJumpTab && (
                                <button
                                  type="button"
                                  className="jp-rm-mini-link"
                                  onClick={() => onJumpTab(skill.jumpTab!)}
                                >
                                  {skill.jumpLabel || '去练习'} →
                                </button>
                              )}
                            </div>
                          </div>

                          <div className="jp-rm-skill-title">{skill.title}</div>
                          <div className="jp-rm-skill-concept">{skill.coreConcept}</div>

                          {skill.examples.length > 0 && (
                            <div className="jp-rm-examples">
                              {skill.examples.map((ex, idx) => (
                                <div key={idx} className="jp-rm-example-row">
                                  <span>{ex}</span>
                                  <button
                                    type="button"
                                    className="jp-rm-speak-btn"
                                    onClick={() => speakJa(ex, speechRate)}
                                    title="点击朗读例句"
                                    aria-label="朗读例句"
                                  >
                                    🔊
                                  </button>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* 4. 底部：防迷失知识归类器 */}
      <div className="jp-rm-section jp-rm-classifier">
        <div className="jp-rm-sec-head">
          <h3>🏷️ 防迷失知识归类器</h3>
          <span className="jp-rm-sec-hint">
            遇到陌生语法或词汇？搜一下立刻知道它属于哪一阶、现在要不要死磕
          </span>
        </div>

        <div className="jp-rm-filter-bar">
          <input
            type="search"
            className="jp-rm-search-input"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="输入语法/关键词，如：ざるを得ない、使役、驾照、敬语..."
            aria-label="搜索知识点"
          />
          <select
            className="jp-rm-select"
            value={filterStage}
            onChange={(e) => setFilterStage(e.target.value as JlptStageId | 'ALL')}
            aria-label="按阶段筛选"
          >
            <option value="ALL">全部阶段</option>
            {DEFAULT_ROADMAP_STAGES.map((st) => (
              <option key={st.id} value={st.id}>
                Stage {st.stageNum} · {st.id}
              </option>
            ))}
          </select>
          <select
            className="jp-rm-select"
            value={filterPillar}
            onChange={(e) => setFilterPillar(e.target.value as PillarCategory | 'ALL')}
            aria-label="按支柱筛选"
          >
            <option value="ALL">全部支柱</option>
            {PILLAR_META.map((p) => (
              <option key={p.id} value={p.id}>
                {p.icon} {p.label}
              </option>
            ))}
          </select>
        </div>

        {(searchQuery.trim() || filterStage !== 'ALL' || filterPillar !== 'ALL') && (
          <div className="jp-rm-results">
            {classifierResults.length === 0 ? (
              <div className="jp-rm-empty">
                没有匹配到核心里程碑节点，试试更短的关键词（如「敬语」「被动」「音读」「驾照」）。
              </div>
            ) : (
              classifierResults.map(({ stage, skill }) => {
                const pillar = PILLAR_MAP[skill.pillar];
                const stageOrder = STAGE_ORDER[stage.id];
                const advice =
                  stageOrder > curOrder
                    ? `⚡ 属于更高阶 (${stage.id})，你当前在 ${currentActiveStage.id}，先混个眼熟即可，不用死磕！`
                    : stageOrder === curOrder
                      ? `🎯 正好是你当前主攻阶段 (${stage.id})，建议加入本周主线打通！`
                      : `✅ 属于基础巩固阶段 (${stage.id})，查漏补缺很快就能拿下。`;
                return (
                  <div key={skill.id} className="jp-rm-result-card">
                    <div className="jp-rm-result-tags">
                      <span className="jp-rm-tag-stage">
                        Stage {stage.stageNum} · {stage.id}
                      </span>
                      <span className="jp-rm-tag-pillar">
                        {pillar.icon} {pillar.label}
                      </span>
                    </div>
                    <div className="jp-rm-result-title">{skill.title}</div>
                    <div className="jp-rm-result-advice">{advice}</div>
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>
    </div>
  );
}
