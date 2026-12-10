import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { speakJaParts, stopAllSpeech } from '../../core/speech';
import { parseRubySegments, splitJapaneseSentences, stripRubyMarkup } from './audioBlogData';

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
type PlayState = 'idle' | 'playing' | 'paused';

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
  const [zhTranslation, setZhTranslation] = useState<string>('');

  // 状态提示
  const [syncStatus, setSyncStatus] = useState<'idle' | 'syncing' | 'synced' | 'local'>('idle');
  const [saving, setSaving] = useState<boolean>(false);
  const [saveTip, setSaveTip] = useState<string>('');
  const [justSavedId, setJustSavedId] = useState<string | null>(null);
  const [translating, setTranslating] = useState<boolean>(false);
  const [translateError, setTranslateError] = useState<string>('');
  const [showZhCard, setShowZhCard] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>('');

  // 朗读状态（歌词式逐句滚动 + 平假名注音 + 暂停/继续）
  const [rate, setRate] = useState<SpeedOption>(1.0);
  const [showFurigana, setShowFurigana] = useState<boolean>(true);
  const [playState, setPlayState] = useState<PlayState>('idle');
  const [readingSentences, setReadingSentences] = useState<string[]>([]);
  const [readingRubySentences, setReadingRubySentences] = useState<string[] | null>(null);
  const [readingStep, setReadingStep] = useState<number>(0);
  const [readingTotal, setReadingTotal] = useState<number>(0);
  const sessionRef = useRef<number>(0);
  const lyricElsRef = useRef<Array<HTMLButtonElement | null>>([]);
  const justSavedTimerRef = useRef<number | null>(null);
  const furiganaCacheRef = useRef<Map<string, string>>(new Map());

  const loadEntryIntoEditor = useCallback((entry: JpDiaryEntry | null) => {
    if (!entry) {
      setActiveId(null);
      setDiaryDate(todayYmd());
      setTitle('');
      setMood(MOOD_OPTIONS[0].id);
      setContent('');
      setZhTranslation('');
      return;
    }
    setActiveId(entry.id);
    setDiaryDate(entry.diaryDate || todayYmd());
    setTitle(entry.title || '');
    setMood(entry.mood || MOOD_OPTIONS[0].id);
    setContent(entry.content || '');
    setZhTranslation(entry.correction?.zhTranslation || '');
    setTranslateError('');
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
    if (playState !== 'playing') return;
    const el = lyricElsRef.current[readingStep];
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [playState, readingStep]);

  const pauseReading = useCallback(() => {
    sessionRef.current += 1;
    stopAllSpeech();
    setPlayState((prev) => (prev === 'playing' ? 'paused' : prev));
  }, []);

  const stopReading = useCallback(() => {
    sessionRef.current += 1;
    stopAllSpeech();
    setPlayState('idle');
    setReadingSentences([]);
    setReadingRubySentences(null);
    setReadingStep(0);
    setReadingTotal(0);
  }, []);

  const startReadingFrom = useCallback(
    (text: string, speedOverride?: SpeedOption, startIdx = 0) => {
      const clean = text.trim();
      if (!clean) return;
      const sentences = splitJapaneseSentences(clean);
      if (sentences.length === 0) return;

      const clampedStart = Math.max(0, Math.min(startIdx, sentences.length - 1));
      const useRate = speedOverride ?? rate;
      sessionRef.current += 1;
      const mySession = sessionRef.current;

      lyricElsRef.current = [];
      setPlayState('playing');
      setReadingSentences(sentences);
      setReadingStep(clampedStart);
      setReadingTotal(sentences.length);

      // 如果原文里没有手写注音且包含汉字，异步拉取离线分词平假名注音（命中缓存则秒显）
      const plainText = stripRubyMarkup(clean);
      const hasManualRuby = /[\u4e00-\u9faf々ヶ]+\[[^\]]+\]/.test(clean);
      const hasKanji = /[\u4e00-\u9faf々ヶ]/.test(plainText);
      if (hasManualRuby || !hasKanji) {
        setReadingRubySentences(null);
      } else {
        const cached = furiganaCacheRef.current.get(plainText);
        if (cached) {
          const rubySents = splitJapaneseSentences(cached);
          setReadingRubySentences(rubySents.length === sentences.length ? rubySents : null);
        } else {
          setReadingRubySentences(null);
          void fetch('/api/jp-furigana', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'same-origin',
            body: JSON.stringify({ text: plainText }),
          })
            .then((r) => (r.ok ? (r.json() as Promise<{ ok?: boolean; rubyText?: string }>) : null))
            .then((data) => {
              if (!data?.ok || !data.rubyText) return;
              furiganaCacheRef.current.set(plainText, data.rubyText);
              if (sessionRef.current !== mySession) return;
              const rubySents = splitJapaneseSentences(data.rubyText);
              if (rubySents.length === sentences.length) {
                setReadingRubySentences(rubySents);
              }
            })
            .catch(() => {
              // ignore furigana fetch errors
            });
        }
      }

      const parts = sentences.slice(clampedStart).map((s) => ({ text: stripRubyMarkup(s), rate: useRate }));
      speakJaParts(parts, useRate, false, undefined, {
        gapMs: 260,
        onStep: (idx) => {
          if (sessionRef.current !== mySession) return;
          setReadingStep(clampedStart + idx);
        },
        onDone: () => {
          if (sessionRef.current !== mySession) return;
          setPlayState('idle');
          setReadingSentences([]);
          setReadingRubySentences(null);
          setReadingStep(0);
          setReadingTotal(0);
        },
      });
    },
    [rate],
  );

  const handleTogglePlayPause = useCallback(() => {
    if (playState === 'playing') {
      pauseReading();
    } else if (playState === 'paused') {
      startReadingFrom(content, undefined, readingStep);
    } else {
      startReadingFrom(content, undefined, 0);
    }
  }, [content, pauseReading, playState, readingStep, startReadingFrom]);

  const persistDiary = useCallback(
    async (overrideZh?: string): Promise<JpDiaryEntry | null> => {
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
      const trimmedZh = (overrideZh !== undefined ? overrideZh : zhTranslation).trim();
    const nextCorrection: DiaryCorrectionResult | null = trimmedZh
      ? {
          corrected: existing?.correction?.corrected ?? '',
          naturalVersion: existing?.correction?.naturalVersion ?? '',
          zhTranslation: trimmedZh,
          summary: existing?.correction?.summary ?? '',
          corrections: existing?.correction?.corrections ?? [],
          checkedAt: existing?.correction?.checkedAt ?? now,
          style: existing?.correction?.style,
        }
      : null;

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
    [activeId, content, diaries, diaryDate, mood, title, zhTranslation],
  );

  const handleTranslate = async () => {
    const trimmed = content.trim();
    if (!trimmed) {
      setTranslateError('请先输入日语日记，再点击翻译。');
      return;
    }
    setTranslating(true);
    setTranslateError('');
    try {
      const res = await fetch('/api/jp-translate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ text: trimmed }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        translation?: string;
        message?: string;
      };
      if (!res.ok || !data.ok || !data.translation) {
        setTranslateError(data.message || '自动翻译失败，请稍后重试。');
        return;
      }
      setZhTranslation(data.translation);
      setShowZhCard(true);
      await persistDiary(data.translation);
    } catch {
      setTranslateError('网络异常，无法连接翻译服务，请稍后重试。');
    } finally {
      setTranslating(false);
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
      activeEntry.content !== content.trim() ||
      (activeEntry.correction?.zhTranslation || '') !== zhTranslation.trim()
    );
  }, [activeEntry, content, diaryDate, mood, title, zhTranslation]);

  const renderLyricsBox = (fullText: string) => {
    const displayList = showFurigana && readingRubySentences ? readingRubySentences : readingSentences;
    return (
      <div className="jp-diary-lyrics-box" role="region" aria-label="逐句朗读歌词视图">
        <div className="jp-diary-lyrics-head">
          <span className="jp-diary-lyrics-tip">
            {playState === 'paused'
              ? `⏸ 已暂停（第 ${readingStep + 1} / ${readingTotal} 句 · 点击继续或点任意句跳转）`
              : `🎵 正在逐句朗读（第 ${readingStep + 1} / ${readingTotal} 句 · 点击任意句跳转）`}
          </span>
          <button
            type="button"
            className={`jp-ab-toggle-pill${showFurigana ? ' active' : ''}`}
            onClick={() => setShowFurigana((v) => !v)}
          >
            {showFurigana ? 'あ 假名注音：开' : 'あ 假名注音：关'}
          </button>
        </div>
        <div className="jp-diary-lyrics-scroll">
          {displayList.map((sentence, idx) => {
            const isActive = idx === readingStep;
            const isPast = idx < readingStep;
            const segments = showFurigana ? parseRubySegments(sentence) : [{ text: stripRubyMarkup(sentence) }];
            return (
              <button
                key={`lyric-${idx}`}
                ref={(el) => {
                  lyricElsRef.current[idx] = el;
                }}
                type="button"
                className={`jp-diary-lyric-line${isActive ? ' active' : ''}${isPast ? ' past' : ''}`}
                onClick={() => startReadingFrom(fullText, undefined, idx)}
              >
                <span className="jp-diary-lyric-idx">{idx + 1}</span>
                <span className="jp-diary-lyric-text">
                  {segments.map((seg, sIdx) =>
                    seg.reading ? (
                      <ruby key={sIdx} className="jp-diary-ruby">
                        {seg.text}
                        <rt>{seg.reading}</rt>
                      </ruby>
                    ) : (
                      <span key={sIdx}>{seg.text}</span>
                    ),
                  )}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    );
  };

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
          <h2>✍️ 日语日记（随想记录 · 中文翻译 · 朗读）</h2>
          <p className="jp-diary-sub">
            用日语记录每天的随想与中文对照，支持云端持久化保存与顶部所选读者逐句朗读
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
          {playState === 'playing'
            ? `🔊 正在朗读（第 ${readingStep + 1} / ${readingTotal} 句）`
            : playState === 'paused'
              ? `⏸ 已暂停（第 ${readingStep + 1} / ${readingTotal} 句）`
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
                      {item.correction?.zhTranslation && (
                        <span className="jp-diary-checked-badge">🇨🇳 含译文</span>
                      )}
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

          {playState !== 'idle' && readingSentences.length > 0 && renderLyricsBox(content)}

          {/* 操作栏：保存、朗读、翻译、倍速 */}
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
                onClick={handleTogglePlayPause}
              >
                {playState === 'playing'
                  ? '⏸ 暂停朗读'
                  : playState === 'paused'
                    ? '▶ 继续朗读'
                    : '🔊 朗读原文'}
              </button>
              {playState !== 'idle' && (
                <button type="button" className="jp-ab-btn" onClick={stopReading}>
                  ⏹ 结束
                </button>
              )}
              <button
                type="button"
                className="jp-ab-btn"
                disabled={translating || !content.trim()}
                onClick={() => void handleTranslate()}
              >
                {translating ? '🇨🇳 翻译中…' : zhTranslation ? '🇨🇳 重新翻译' : '🇨🇳 翻译成中文'}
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
                      if (playState === 'playing') startReadingFrom(content, sp, readingStep);
                    }}
                  >
                    {sp.toFixed(1)}x
                  </button>
                ))}
              </div>
            </div>
          </div>

          {translateError && (
            <div className="jp-ab-alert jp-ab-alert-error" role="alert">
              {translateError}
            </div>
          )}

          {zhTranslation && (
            <div className="jp-diary-version-card jp-diary-version-zh">
              <div className="jp-diary-version-head">
                <span>🇨🇳 中文翻译</span>
                <div className="jp-diary-version-btns">
                  <button
                    type="button"
                    className="jp-ab-btn"
                    onClick={() => setShowZhCard((v) => !v)}
                  >
                    {showZhCard ? '👁 隐藏' : '👁 显示译文'}
                  </button>
                  <button
                    type="button"
                    className="jp-ab-btn jp-diary-btn-danger"
                    onClick={() => {
                      setZhTranslation('');
                      void persistDiary('');
                    }}
                  >
                    ✕ 清除
                  </button>
                </div>
              </div>
              {showZhCard && <p className="jp-diary-version-text">{zhTranslation}</p>}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
