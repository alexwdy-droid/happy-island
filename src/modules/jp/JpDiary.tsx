import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { speakJaParts, stopAllSpeech } from '../../core/speech';
import { splitJapaneseSentences } from './audioBlogData';

export interface DiaryCorrectionItem {
  original: string;
  revised: string;
  reason: string;
  category: string;
}

export interface DiaryCorrectionResult {
  corrected: string;
  naturalVersion: string;
  zhTranslation?: string;
  summary: string;
  corrections: DiaryCorrectionItem[];
  checkedAt: string;
  style?: 'polite' | 'casual';
}

export interface JpDiaryEntry {
  id: string;
  diaryDate: string;
  title: string;
  mood: string;
  content: string;
  correction: DiaryCorrectionResult | null;
  createdAt: string;
  updatedAt: string;
}

type SpeedOption = 0.8 | 1.0 | 1.2;
type ReadTarget = 'original' | 'corrected' | 'natural' | null;

const STORAGE_KEY = 'hi_jp_diaries_v1';
const SPEED_OPTIONS: SpeedOption[] = [0.8, 1.0, 1.2];
const MOOD_OPTIONS = [
  { id: '😊 开心', label: '😊 开心' },
  { id: '😌 平静', label: '😌 平静' },
  { id: '💼 工作', label: '💼 工作' },
  { id: '🍜 美食', label: '🍜 美食' },
  { id: '💪 充实', label: '💪 充实' },
  { id: '🌧️ 感慨', label: '🌧️ 感慨' },
];

function todayYmd(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function loadLocalDiaries(): JpDiaryEntry[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((x): x is JpDiaryEntry => Boolean(x && typeof x.id === 'string' && typeof x.content === 'string'));
  } catch {
    return [];
  }
}

function saveLocalDiaries(list: JpDiaryEntry[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  } catch {
    // ignore storage quota errors
  }
}

function sortDiaries(list: JpDiaryEntry[]): JpDiaryEntry[] {
  return [...list].sort((a, b) => {
    if (a.diaryDate !== b.diaryDate) return b.diaryDate.localeCompare(a.diaryDate);
    return b.updatedAt.localeCompare(a.updatedAt);
  });
}

function mergeDiaries(localList: JpDiaryEntry[], remoteList: JpDiaryEntry[]): JpDiaryEntry[] {
  const map = new Map<string, JpDiaryEntry>();
  for (const item of localList) map.set(item.id, item);
  for (const item of remoteList) {
    const prev = map.get(item.id);
    if (!prev || item.updatedAt >= prev.updatedAt) {
      map.set(item.id, item);
    }
  }
  return sortDiaries(Array.from(map.values()));
}

export function JpDiary() {
  const [diaries, setDiaries] = useState<JpDiaryEntry[]>(() => sortDiaries(loadLocalDiaries()));
  const [activeId, setActiveId] = useState<string | null>(() => {
    const initial = sortDiaries(loadLocalDiaries());
    return initial[0]?.id ?? null;
  });

  // 编辑器表单状态
  const [diaryDate, setDiaryDate] = useState<string>(() => todayYmd());
  const [title, setTitle] = useState<string>('');
  const [mood, setMood] = useState<string>(MOOD_OPTIONS[0].id);
  const [content, setContent] = useState<string>('');
  const [correction, setCorrection] = useState<DiaryCorrectionResult | null>(null);
  const [checkStyle, setCheckStyle] = useState<'polite' | 'casual'>('polite');

  // 状态提示
  const [syncStatus, setSyncStatus] = useState<'idle' | 'syncing' | 'synced' | 'local'>('idle');
  const [saving, setSaving] = useState<boolean>(false);
  const [saveTip, setSaveTip] = useState<string>('');
  const [justSavedId, setJustSavedId] = useState<string | null>(null);
  const [checking, setChecking] = useState<boolean>(false);
  const [checkError, setCheckError] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // 朗读状态（歌词式逐句滚动）
  const [rate, setRate] = useState<SpeedOption>(1.0);
  const [readingTarget, setReadingTarget] = useState<ReadTarget>(null);
  const [readingSentences, setReadingSentences] = useState<string[]>([]);
  const [readingStep, setReadingStep] = useState<number>(0);
  const [readingTotal, setReadingTotal] = useState<number>(0);
  const sessionRef = useRef<number>(0);
  const lyricElsRef = useRef<Array<HTMLButtonElement | null>>([]);
  const justSavedTimerRef = useRef<number | null>(null);

  const loadEntryIntoEditor = useCallback((entry: JpDiaryEntry | null) => {
    if (!entry) {
      setActiveId(null);
      setDiaryDate(todayYmd());
      setTitle('');
      setMood(MOOD_OPTIONS[0].id);
      setContent('');
      setCorrection(null);
      setCheckError('');
      return;
    }
    setActiveId(entry.id);
    setDiaryDate(entry.diaryDate || todayYmd());
    setTitle(entry.title || '');
    setMood(entry.mood || MOOD_OPTIONS[0].id);
    setContent(entry.content || '');
    setCorrection(entry.correction ?? null);
    if (entry.correction?.style) {
      setCheckStyle(entry.correction.style);
    }
    setCheckError('');
  }, []);

  // 初次挂载时将第一篇载入编辑器，并从云端拉取同步
  const initializedRef = useRef(false);
  useEffect(() => {
    if (!initializedRef.current) {
      initializedRef.current = true;
      const initial = sortDiaries(loadLocalDiaries());
      if (initial[0]) {
        loadEntryIntoEditor(initial[0]);
      }
    }

    let cancelled = false;
    const fetchCloud = async () => {
      setSyncStatus('syncing');
      try {
        const res = await fetch('/api/jp-diary', { credentials: 'same-origin' });
        if (!res.ok) {
          if (!cancelled) setSyncStatus('local');
          return;
        }
        const data = (await res.json()) as { configured?: boolean; diaries?: JpDiaryEntry[] };
        if (cancelled) return;
        if (!data.configured) {
          setSyncStatus('local');
          return;
        }
        const remoteList = Array.isArray(data.diaries) ? data.diaries : [];
        setDiaries((prev) => {
          const merged = mergeDiaries(prev, remoteList);
          saveLocalDiaries(merged);
          return merged;
        });
        setSyncStatus('synced');
      } catch {
        if (!cancelled) setSyncStatus('local');
      }
    };
    void fetchCloud();

    return () => {
      cancelled = true;
      sessionRef.current += 1;
      stopAllSpeech();
      if (justSavedTimerRef.current !== null) {
        window.clearTimeout(justSavedTimerRef.current);
      }
    };
  }, [loadEntryIntoEditor]);

  // 朗读时自动将当前句子平滑滚动到可视区中央（歌词滚动效果）
  useEffect(() => {
    if (!readingTarget) return;
    const el = lyricElsRef.current[readingStep];
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [readingTarget, readingStep]);

  const stopReading = useCallback(() => {
    sessionRef.current += 1;
    stopAllSpeech();
    setReadingTarget(null);
    setReadingSentences([]);
    setReadingStep(0);
    setReadingTotal(0);
  }, []);

  const handleReadText = useCallback(
    (target: Exclude<ReadTarget, null>, text: string, speedOverride?: SpeedOption, startIdx = 0) => {
      const clean = text.trim();
      if (!clean) return;
      if (readingTarget === target && speedOverride === undefined && startIdx === 0) {
        stopReading();
        return;
      }
      const sentences = splitJapaneseSentences(clean);
      if (sentences.length === 0) return;

      const clampedStart = Math.max(0, Math.min(startIdx, sentences.length - 1));
      const useRate = speedOverride ?? rate;
      sessionRef.current += 1;
      const mySession = sessionRef.current;

      lyricElsRef.current = [];
      setReadingTarget(target);
      setReadingSentences(sentences);
      setReadingStep(clampedStart);
      setReadingTotal(sentences.length);

      const parts = sentences.slice(clampedStart).map((s) => ({ text: s, rate: useRate }));
      speakJaParts(parts, useRate, false, undefined, {
        gapMs: 260,
        onStep: (idx) => {
          if (sessionRef.current !== mySession) return;
          setReadingStep(clampedStart + idx);
        },
        onDone: () => {
          if (sessionRef.current !== mySession) return;
          setReadingTarget(null);
          setReadingSentences([]);
          setReadingStep(0);
          setReadingTotal(0);
        },
      });
    },
    [rate, readingTarget, stopReading],
  );

  const persistDiary = useCallback(
    async (overrideCorrection?: DiaryCorrectionResult | null): Promise<JpDiaryEntry | null> => {
      const trimmed = content.trim();
      if (!trimmed) {
        setSaveTip('请先写点日语随想再保存');
        return null;
      }
      setSaving(true);
      setSaveTip('');
      const now = new Date().toISOString();
      const id = activeId ?? `diary_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const existing = diaries.find((d) => d.id === id);
      const nextCorrection = overrideCorrection !== undefined ? overrideCorrection : correction;

      const entry: JpDiaryEntry = {
        id,
        diaryDate: diaryDate || todayYmd(),
        title: title.trim(),
        mood,
        content: trimmed,
        correction: nextCorrection,
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
      };

      setDiaries((prev) => {
        const next = sortDiaries([entry, ...prev.filter((d) => d.id !== id)]);
        saveLocalDiaries(next);
        return next;
      });
      setActiveId(id);
      setJustSavedId(id);
      if (justSavedTimerRef.current !== null) {
        window.clearTimeout(justSavedTimerRef.current);
      }
      justSavedTimerRef.current = window.setTimeout(() => {
        setJustSavedId((curr) => (curr === id ? null : curr));
      }, 3500);

      try {
        const res = await fetch('/api/jp-diary', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'same-origin',
          body: JSON.stringify(entry),
        });
        if (res.ok) {
          const data = (await res.json()) as { configured?: boolean; ok?: boolean; diary?: JpDiaryEntry };
          if (data.configured && data.ok && data.diary) {
            setSyncStatus('synced');
            setSaveTip('已保存到本地并同步云端');
          } else {
            setSyncStatus('local');
            setSaveTip('已保存到本地');
          }
        } else {
          setSyncStatus('local');
          setSaveTip('已保存到本地（云端暂未同步）');
        }
      } catch {
        setSyncStatus('local');
        setSaveTip('已保存到本地（离线模式）');
      } finally {
        setSaving(false);
      }
      return entry;
    },
    [activeId, content, correction, diaries, diaryDate, mood, title],
  );

  const handleCheckGrammar = async () => {
    const trimmed = content.trim();
    if (!trimmed) {
      setCheckError('请先输入一段日语日记，再点击语法纠错。');
      return;
    }
    setChecking(true);
    setCheckError('');
    try {
      const res = await fetch('/api/jp-diary-check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ text: trimmed, style: checkStyle }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        result?: DiaryCorrectionResult;
        message?: string;
      };
      if (!res.ok || !data.ok || !data.result) {
        setCheckError(data.message || '语法批改失败，请稍后重试。');
        return;
      }
      setCorrection(data.result);
      // 自动把批改结果随日记持久化保存，避免下次重复调用 API
      await persistDiary(data.result);
    } catch {
      setCheckError('网络异常，无法连接语法批改服务，请稍后重试。');
    } finally {
      setChecking(false);
    }
  };

  const handleDeleteDiary = async (id: string) => {
    stopReading();
    setDiaries((prev) => {
      const next = prev.filter((d) => d.id !== id);
      saveLocalDiaries(next);
      if (activeId === id) {
        loadEntryIntoEditor(next[0] ?? null);
      }
      return next;
    });
    try {
      await fetch(`/api/jp-diary?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
        credentials: 'same-origin',
      });
    } catch {
      // ignore
    }
  };

  const handleNewDiary = () => {
    stopReading();
    loadEntryIntoEditor(null);
    setSaveTip('');
  };

  const activeEntry = useMemo(
    () => (activeId ? diaries.find((d) => d.id === activeId) ?? null : null),
    [activeId, diaries],
  );

  const isCurrentDirty = useMemo(() => {
    if (!activeEntry) return false;
    return (
      activeEntry.diaryDate !== (diaryDate || todayYmd()) ||
      activeEntry.title !== title.trim() ||
      activeEntry.mood !== mood ||
      activeEntry.content !== content.trim()
    );
  }, [activeEntry, content, diaryDate, mood, title]);

  const renderLyricsBox = (target: Exclude<ReadTarget, null>, fullText: string) => (
    <div className="jp-diary-lyrics-box" role="region" aria-label="逐句朗读歌词视图">
      <div className="jp-diary-lyrics-tip">
        🎵 正在逐句朗读（第 {readingStep + 1} / {readingTotal} 句 · 点击任意句跳转）
      </div>
      <div className="jp-diary-lyrics-scroll">
        {readingSentences.map((sentence, idx) => {
          const isActive = idx === readingStep;
          const isPast = idx < readingStep;
          return (
            <button
              key={`${target}-${idx}`}
              ref={(el) => {
                lyricElsRef.current[idx] = el;
              }}
              type="button"
              className={`jp-diary-lyric-line${isActive ? ' active' : ''}${isPast ? ' past' : ''}`}
              onClick={() => handleReadText(target, fullText, undefined, idx)}
            >
              <span className="jp-diary-lyric-idx">{idx + 1}</span>
              <span className="jp-diary-lyric-text">{sentence}</span>
            </button>
          );
        })}
      </div>
    </div>
  );

  const filteredDiaries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return diaries;
    return diaries.filter(
      (d) =>
        d.title.toLowerCase().includes(q) ||
        d.content.toLowerCase().includes(q) ||
        d.diaryDate.includes(q) ||
        d.mood.toLowerCase().includes(q),
    );
  }, [diaries, searchQuery]);

  const syncLabel =
    syncStatus === 'synced'
      ? '☁️ 云端已同步'
      : syncStatus === 'syncing'
        ? '☁️ 同步中…'
        : '💾 本地存储';

  return (
    <div className="panel-card jp-panel jp-diary-root">
      <div className="jp-diary-header">
        <div>
          <h2>✍️ 日语日记（随想记录 · AI 语法纠错 · 朗读）</h2>
          <p className="jp-diary-sub">
            用日语记录每天的随想，自动云端持久化保存，支持 AI 逐条语法批改与顶部所选读者朗读
          </p>
        </div>
        <button type="button" className="jp-ab-btn jp-ab-btn-primary" onClick={handleNewDiary}>
          ＋ 写新日记
        </button>
      </div>

      {/* 状态栏（使用 .dt-meta-bar） */}
      <div className="dt-meta-bar jp-diary-status-bar">
        <span>
          共 {diaries.length} 篇日记 · {syncLabel}
        </span>
        <span>
          {readingTarget
            ? `🔊 正在朗读（第 ${readingStep + 1} / ${readingTotal} 句）`
            : saveTip || '朗读跟随顶部所选读者'}
        </span>
      </div>

      <div className="jp-diary-layout">
        {/* 左侧/上方：历史日记列表 */}
        <aside className="jp-diary-sidebar" aria-label="历史日记列表">
          <input
            type="search"
            className="jp-diary-search"
            placeholder="🔍 搜索日期、标题或正文…"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          {filteredDiaries.length === 0 ? (
            <p className="jp-diary-empty">
              {diaries.length === 0 ? '还没有日记，在右侧写下第一篇日语随想吧！' : '没有匹配的日记。'}
            </p>
          ) : (
            <div className="jp-diary-list">
              {filteredDiaries.map((item) => {
                const isSelected = item.id === activeId;
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`jp-diary-list-item${isSelected ? ' active' : ''}`}
                    onClick={() => {
                      stopReading();
                      loadEntryIntoEditor(item);
                      setSaveTip('');
                    }}
                  >
                    <div className="jp-diary-list-top">
                      <span className="jp-diary-list-date">{item.diaryDate}</span>
                      <span className="jp-diary-list-mood">{item.mood || '📝'}</span>
                    </div>
                    <div className="jp-diary-list-title">
                      {item.title || item.content.slice(0, 22) || '无标题日记'}
                    </div>
                    <div className="jp-diary-list-preview">
                      {item.content.slice(0, 48)}
                      {item.content.length > 48 ? '…' : ''}
                    </div>
                    <div className="jp-diary-list-badges">
                      {isSelected && isCurrentDirty ? (
                        <span className="jp-diary-unsaved-badge">● 有未保存改动</span>
                      ) : (
                        <span
                          className={`jp-diary-saved-badge${justSavedId === item.id ? ' just-saved' : ''}`}
                        >
                          ✅ 已保存
                        </span>
                      )}
                      {item.correction && <span className="jp-diary-checked-badge">✨ 已批改</span>}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </aside>

        {/* 右侧/主区：编辑器 + 朗读 + AI 语法纠错 */}
        <div className="jp-diary-main">
          <div className="jp-diary-meta-row">
            <label className="jp-diary-field">
              <span>日期</span>
              <input
                type="date"
                className="jp-diary-input"
                value={diaryDate}
                onChange={(e) => setDiaryDate(e.target.value)}
              />
            </label>
            <label className="jp-diary-field jp-diary-field-grow">
              <span>标题（可选）</span>
              <input
                type="text"
                className="jp-diary-input"
                placeholder="例：東京のカフェで考えたこと"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </label>
          </div>

          <div className="jp-diary-mood-row" role="group" aria-label="心情标签">
            {MOOD_OPTIONS.map((m) => (
              <button
                key={m.id}
                type="button"
                className={`jp-diary-mood-chip${mood === m.id ? ' active' : ''}`}
                onClick={() => setMood(m.id)}
              >
                {m.label}
              </button>
            ))}
          </div>

          <textarea
            className="jp-diary-textarea"
            rows={6}
            placeholder="今日はどんな一日でしたか？用日语随手记下你的想法吧…"
            value={content}
            onChange={(e) => setContent(e.target.value)}
          />

          {readingTarget === 'original' && readingSentences.length > 0 && renderLyricsBox('original', content)}

          {/* 操作栏：保存、朗读、倍速、AI 语法纠错 */}
          <div className="jp-diary-actions">
            <div className="jp-diary-actions-left">
              <button
                type="button"
                className="jp-ab-btn jp-ab-btn-primary"
                disabled={saving || !content.trim()}
                onClick={() => void persistDiary()}
              >
                {saving ? '💾 保存中…' : '💾 保存日记'}
              </button>
              <button
                type="button"
                className="jp-ab-btn"
                disabled={!content.trim()}
                onClick={() => handleReadText('original', content)}
              >
                {readingTarget === 'original' ? '⏹ 停止朗读' : '🔊 朗读原文'}
              </button>
              {activeId && (
                <button
                  type="button"
                  className="jp-ab-btn jp-diary-btn-danger"
                  onClick={() => {
                    if (window.confirm('确定删除这篇日语日记吗？')) {
                      void handleDeleteDiary(activeId);
                    }
                  }}
                >
                  🗑 删除
                </button>
              )}
            </div>

            <div className="jp-diary-actions-right">
              <div className="jp-ab-speed-group" role="group" aria-label="朗读语速">
                <span className="jp-ab-speed-label">语速</span>
                {SPEED_OPTIONS.map((sp) => (
                  <button
                    key={sp}
                    type="button"
                    className={`jp-ab-speed-btn${rate === sp ? ' active' : ''}`}
                    onClick={() => {
                      setRate(sp);
                      if (readingTarget === 'original') handleReadText('original', content, sp, readingStep);
                      else if (readingTarget === 'corrected' && correction)
                        handleReadText('corrected', correction.corrected, sp, readingStep);
                      else if (readingTarget === 'natural' && correction)
                        handleReadText('natural', correction.naturalVersion, sp, readingStep);
                    }}
                  >
                    {sp.toFixed(1)}x
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* AI 语法纠错触发区 */}
          <div className="jp-diary-check-bar">
            <div className="jp-diary-style-switch" role="group" aria-label="目标文体">
              <button
                type="button"
                className={`jp-diary-style-btn${checkStyle === 'polite' ? ' active' : ''}`}
                onClick={() => setCheckStyle('polite')}
              >
                敬体 (です・ます)
              </button>
              <button
                type="button"
                className={`jp-diary-style-btn${checkStyle === 'casual' ? ' active' : ''}`}
                onClick={() => setCheckStyle('casual')}
              >
                简体 (だ・である)
              </button>
            </div>
            <button
              type="button"
              className="jp-ab-btn jp-diary-btn-ai"
              disabled={checking || !content.trim()}
              onClick={() => void handleCheckGrammar()}
            >
              {checking ? '✨ AI 正在批改中…' : '✨ AI 语法纠错'}
            </button>
          </div>

          {checkError && (
            <div className="jp-ab-alert jp-ab-alert-error" role="alert">
              {checkError}
            </div>
          )}

          {/* AI 批改结果展示区 */}
          {correction && (
            <div className="jp-diary-result">
              <div className="jp-diary-result-summary">
                <strong>👩‍🏫 老师总评：</strong>
                <span>{correction.summary}</span>
              </div>

              <div className="jp-diary-version-card">
                <div className="jp-diary-version-head">
                  <span>✅ 语法修正版</span>
                  <div className="jp-diary-version-btns">
                    <button
                      type="button"
                      className="jp-ab-btn"
                      onClick={() => handleReadText('corrected', correction.corrected)}
                    >
                      {readingTarget === 'corrected' ? '⏹ 停止' : '🔊 朗读'}
                    </button>
                    <button
                      type="button"
                      className="jp-ab-btn"
                      onClick={() => setContent(correction.corrected)}
                    >
                      📋 应用到正文
                    </button>
                  </div>
                </div>
                {readingTarget === 'corrected' && readingSentences.length > 0 ? (
                  renderLyricsBox('corrected', correction.corrected)
                ) : (
                  <p className="jp-diary-version-text">{correction.corrected}</p>
                )}
              </div>

              {correction.naturalVersion && correction.naturalVersion !== correction.corrected && (
                <div className="jp-diary-version-card jp-diary-version-natural">
                  <div className="jp-diary-version-head">
                    <span>🌸 母语地道版</span>
                    <div className="jp-diary-version-btns">
                      <button
                        type="button"
                        className="jp-ab-btn"
                        onClick={() => handleReadText('natural', correction.naturalVersion)}
                      >
                        {readingTarget === 'natural' ? '⏹ 停止' : '🔊 朗读'}
                      </button>
                    </div>
                  </div>
                  {readingTarget === 'natural' && readingSentences.length > 0 ? (
                    renderLyricsBox('natural', correction.naturalVersion)
                  ) : (
                    <p className="jp-diary-version-text">{correction.naturalVersion}</p>
                  )}
                </div>
              )}

              {correction.zhTranslation && (
                <div className="jp-diary-version-card jp-diary-version-zh">
                  <div className="jp-diary-version-head">
                    <span>🇨🇳 中文解释</span>
                  </div>
                  <p className="jp-diary-version-text">{correction.zhTranslation}</p>
                </div>
              )}

              {correction.corrections.length > 0 ? (
                <div className="jp-diary-notes">
                  <h4>📝 逐条语法批注（{correction.corrections.length} 处）</h4>
                  <ul className="jp-diary-notes-list">
                    {correction.corrections.map((c, idx) => (
                      <li key={idx} className="jp-diary-note-item">
                        <span className="jp-diary-note-cat">{c.category || '语法'}</span>
                        <div className="jp-diary-note-body">
                          <div className="jp-diary-note-diff">
                            {c.original && <span className="jp-diary-diff-old">{c.original}</span>}
                            {c.original && c.revised && <span className="jp-diary-diff-arrow">→</span>}
                            {c.revised && <span className="jp-diary-diff-new">{c.revised}</span>}
                          </div>
                          {c.reason && <p className="jp-diary-note-reason">{c.reason}</p>}
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : (
                <p className="jp-diary-perfect">🎉 很棒！这篇日记没有发现明显语法错误。</p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
