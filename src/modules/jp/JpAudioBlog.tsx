import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AUDIO_BLOG_ARTICLES,
  parseRubySegments,
  splitJapaneseSentences,
  stripRubyMarkup,
  type BlogArticle,
} from './audioBlogData';

type PlayState = 'idle' | 'playing' | 'paused';
type SpeedOption = 0.8 | 1.0 | 1.2;

const SPEED_OPTIONS: SpeedOption[] = [0.8, 1.0, 1.2];

function hasSpeechSynthesis(): boolean {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof window.SpeechSynthesisUtterance !== 'undefined'
  );
}

export function JpAudioBlog() {
  const [selectedId, setSelectedId] = useState<string>(AUDIO_BLOG_ARTICLES[0].id);
  const [sourceMode, setSourceMode] = useState<'preset' | 'custom'>('preset');
  const [pasteOpen, setPasteOpen] = useState<boolean>(false);
  const [pasteDraft, setPasteDraft] = useState<string>('');
  const [customText, setCustomText] = useState<string>('');

  const [playState, setPlayState] = useState<PlayState>('idle');
  const [activeIdx, setActiveIdx] = useState<number>(0);
  const [rate, setRate] = useState<SpeedOption>(1.0);
  const [showFurigana, setShowFurigana] = useState<boolean>(true);
  const [blindMode, setBlindMode] = useState<boolean>(false);
  const [showZh, setShowZh] = useState<boolean>(false);

  const [ttsSupported] = useState<boolean>(() => hasSpeechSynthesis());
  const [jaVoice, setJaVoice] = useState<SpeechSynthesisVoice | null>(null);
  const [voiceStatus, setVoiceStatus] = useState<'loading' | 'ready' | 'missing'>('loading');

  const rateRef = useRef<SpeedOption>(rate);
  const jaVoiceRef = useRef<SpeechSynthesisVoice | null>(jaVoice);
  const sessionIdRef = useRef<number>(0);
  const sentencesRef = useRef<string[]>([]);
  const sentenceElsRef = useRef<Array<HTMLButtonElement | null>>([]);

  useEffect(() => {
    rateRef.current = rate;
  }, [rate]);

  useEffect(() => {
    jaVoiceRef.current = jaVoice;
  }, [jaVoice]);

  // 检测浏览器可用的日语语音
  useEffect(() => {
    if (!ttsSupported) {
      setVoiceStatus('missing');
      return;
    }

    const synth = window.speechSynthesis;
    const detectVoices = () => {
      try {
        const voices = synth.getVoices();
        if (!voices || voices.length === 0) return;
        const jaVoices = voices.filter((v) =>
          v.lang.toLowerCase().replace('_', '-').startsWith('ja'),
        );
        if (jaVoices.length > 0) {
          // 优先选择 ja-JP 默认或本地/高质量语音
          const preferred =
            jaVoices.find((v) => v.default) ||
            jaVoices.find((v) => v.lang.toLowerCase() === 'ja-jp') ||
            jaVoices[0];
          setJaVoice(preferred);
          setVoiceStatus('ready');
        } else {
          setJaVoice(null);
          setVoiceStatus('missing');
        }
      } catch {
        setVoiceStatus('missing');
      }
    };

    detectVoices();
    synth.addEventListener?.('voiceschanged', detectVoices);
    // 某些浏览器 voiceschanged 不会立即触发，兜底延迟检查一次
    const timer = window.setTimeout(detectVoices, 600);

    return () => {
      window.clearTimeout(timer);
      synth.removeEventListener?.('voiceschanged', detectVoices);
    };
  }, [ttsSupported]);

  // 组件卸载时务必取消朗读，防止切走后后台继续念
  useEffect(() => {
    return () => {
      sessionIdRef.current += 1;
      if (hasSpeechSynthesis()) {
        try {
          window.speechSynthesis.cancel();
        } catch {
          // ignore
        }
      }
    };
  }, []);

  const currentArticle: BlogArticle = useMemo(
    () => AUDIO_BLOG_ARTICLES.find((a) => a.id === selectedId) ?? AUDIO_BLOG_ARTICLES[0],
    [selectedId],
  );

  const activeText = sourceMode === 'custom' ? customText : currentArticle.jaRuby;
  const sentences = useMemo(() => splitJapaneseSentences(activeText), [activeText]);

  useEffect(() => {
    sentencesRef.current = sentences;
    sentenceElsRef.current = sentenceElsRef.current.slice(0, sentences.length);
  }, [sentences]);

  // 播放时自动将当前高亮句滚动到可视区
  useEffect(() => {
    if (playState !== 'playing') return;
    const el = sentenceElsRef.current[activeIdx];
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [activeIdx, playState]);

  const stopPlayback = useCallback((resetIndex = false) => {
    sessionIdRef.current += 1;
    if (hasSpeechSynthesis()) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
    setPlayState('idle');
    if (resetIndex) {
      setActiveIdx(0);
    }
  }, []);

  const speakFromIndex = useCallback(
    (startIndex: number, listOverride?: string[]) => {
      if (!ttsSupported) return;
      const list = listOverride ?? sentencesRef.current;
      if (!list.length) return;

      const clamped = Math.max(0, Math.min(startIndex, list.length - 1));
      sessionIdRef.current += 1;
      const mySession = sessionIdRef.current;

      const synth = window.speechSynthesis;
      try {
        synth.cancel();
      } catch {
        // ignore
      }

      const speakSentence = (idx: number) => {
        if (sessionIdRef.current !== mySession) return;
        const currentList = listOverride ?? sentencesRef.current;
        if (idx >= currentList.length) {
          setPlayState('idle');
          setActiveIdx(0);
          return;
        }

        setActiveIdx(idx);
        setPlayState('playing');

        const utter = new SpeechSynthesisUtterance(stripRubyMarkup(currentList[idx]));
        utter.lang = 'ja-JP';
        utter.rate = rateRef.current;
        if (jaVoiceRef.current) {
          utter.voice = jaVoiceRef.current;
        }

        utter.onend = () => {
          if (sessionIdRef.current !== mySession) return;
          speakSentence(idx + 1);
        };

        utter.onerror = (ev) => {
          if (sessionIdRef.current !== mySession) return;
          // interrupted / canceled 是主动切句或停止导致，忽略即可
          if (ev.error === 'interrupted' || ev.error === 'canceled') return;
          setPlayState('idle');
        };

        try {
          synth.speak(utter);
        } catch {
          setPlayState('idle');
        }
      };

      speakSentence(clamped);
    },
    [ttsSupported],
  );

  const handlePlayPause = () => {
    if (!ttsSupported || sentences.length === 0) return;
    if (playState === 'playing') {
      // 按句朗读模式下，暂停采用取消当前句并保留索引，在 iOS/桌面端均最稳定
      sessionIdRef.current += 1;
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
      setPlayState('paused');
    } else {
      speakFromIndex(activeIdx);
    }
  };

  const handlePrev = () => {
    if (sentences.length === 0) return;
    const nextIdx = Math.max(0, activeIdx - 1);
    setActiveIdx(nextIdx);
    if (playState === 'playing') {
      speakFromIndex(nextIdx);
    }
  };

  const handleNext = () => {
    if (sentences.length === 0) return;
    const nextIdx = Math.min(sentences.length - 1, activeIdx + 1);
    setActiveIdx(nextIdx);
    if (playState === 'playing') {
      speakFromIndex(nextIdx);
    }
  };

  const handleSelectArticle = (articleId: string) => {
    stopPlayback(true);
    setSourceMode('preset');
    setSelectedId(articleId);
  };

  const handleStartCustomText = () => {
    const trimmed = pasteDraft.trim();
    if (!trimmed) return;
    const parsed = splitJapaneseSentences(trimmed);
    if (parsed.length === 0) return;

    stopPlayback(true);
    setCustomText(trimmed);
    setSourceMode('custom');
    setPasteOpen(false);
    // 立即按切分后的句子开始朗读
    speakFromIndex(0, parsed);
  };

  const progressText =
    sentences.length > 0 ? `第 ${activeIdx + 1} / ${sentences.length} 句` : '暂无句子';

  return (
    <div className="panel-card jp-panel jp-ab-root">
      <div className="jp-ab-header">
        <div>
          <h2>🎧 听读博客（Audio Blog · 磨耳阅读）</h2>
          <p className="jp-ab-sub">
            按句队列朗读 · 逐句高亮跟随 · 支持盲听训练与任意日文粘贴即读
          </p>
        </div>
        <button
          type="button"
          className={`jp-ab-paste-toggle${pasteOpen ? ' active' : ''}`}
          onClick={() => setPasteOpen((v) => !v)}
        >
          {pasteOpen ? '收起粘贴框' : '📋 粘贴临时日文'}
        </button>
      </div>

      {/* 浏览器语音能力提示 */}
      {!ttsSupported && (
        <div className="jp-ab-alert jp-ab-alert-error" role="alert">
          当前浏览器不支持原生语音合成（SpeechSynthesis），无法朗读。建议使用最新版 Safari、Chrome 或 Edge 打开。
        </div>
      )}
      {ttsSupported && voiceStatus === 'missing' && (
        <div className="jp-ab-alert jp-ab-alert-warn" role="status">
          未检测到系统日语语音（ja-JP），将尝试使用默认引擎朗读。如无声音，请在系统「语音/辅助功能」中下载日语语音包。
        </div>
      )}

      {/* 粘贴临时日文折叠面板 */}
      {pasteOpen && (
        <div className="jp-ab-paste-box">
          <label className="jp-ab-paste-label" htmlFor="jp-ab-paste-input">
            粘贴任意日文短文（新闻、日记、NHK Easy、教材段落等），自动按句切分并朗读：
          </label>
          <textarea
            id="jp-ab-paste-input"
            className="jp-ab-textarea"
            rows={4}
            placeholder="例：今日はいい天気ですね。午後は公園を散歩しようと思います。"
            value={pasteDraft}
            onChange={(e) => setPasteDraft(e.target.value)}
          />
          <div className="jp-ab-paste-actions">
            <button
              type="button"
              className="jp-ab-btn jp-ab-btn-primary"
              disabled={!pasteDraft.trim() || !ttsSupported}
              onClick={handleStartCustomText}
            >
              ▶️ 开始朗读
            </button>
            {pasteDraft && (
              <button
                type="button"
                className="jp-ab-btn"
                onClick={() => setPasteDraft('')}
              >
                清空
              </button>
            )}
            {sourceMode === 'custom' && (
              <button
                type="button"
                className="jp-ab-btn"
                onClick={() => {
                  stopPlayback(true);
                  setSourceMode('preset');
                  setPasteOpen(false);
                }}
              >
                返回预置文章
              </button>
            )}
          </div>
        </div>
      )}

      {/* 6 篇预置文章切换栏 */}
      <div className="jp-ab-articles" role="tablist" aria-label="预置听读文章">
        {AUDIO_BLOG_ARTICLES.map((art) => {
          const isCurrent = sourceMode === 'preset' && selectedId === art.id;
          return (
            <button
              key={art.id}
              type="button"
              role="tab"
              aria-selected={isCurrent}
              className={`jp-ab-art-chip${isCurrent ? ' active' : ''}`}
              onClick={() => handleSelectArticle(art.id)}
            >
              <span className="jp-ab-art-meta">
                <span className={`jp-ab-level jp-ab-level-${art.level.toLowerCase()}`}>
                  {art.level}
                </span>
                <span className="jp-ab-tag">{art.tag}</span>
              </span>
              <span className="jp-ab-art-title">{art.title}</span>
            </button>
          );
        })}
      </div>

      {/* 播放控制与开关栏 */}
      <div className="jp-ab-controls">
        <div className="jp-ab-transport">
          <button
            type="button"
            className="jp-ab-btn"
            disabled={sentences.length === 0 || activeIdx <= 0}
            onClick={handlePrev}
            aria-label="上一句"
          >
            ⏮ 上一句
          </button>
          <button
            type="button"
            className="jp-ab-btn jp-ab-btn-primary"
            disabled={!ttsSupported || sentences.length === 0}
            onClick={handlePlayPause}
          >
            {playState === 'playing'
              ? '⏸ 暂停'
              : playState === 'paused'
                ? '▶️ 继续'
                : '▶️ 播放'}
          </button>
          <button
            type="button"
            className="jp-ab-btn"
            disabled={playState === 'idle' && activeIdx === 0}
            onClick={() => stopPlayback(true)}
            aria-label="停止"
          >
            ⏹ 停止
          </button>
          <button
            type="button"
            className="jp-ab-btn"
            disabled={sentences.length === 0 || activeIdx >= sentences.length - 1}
            onClick={handleNext}
            aria-label="下一句"
          >
            下一句 ⏭
          </button>
        </div>

        <div className="jp-ab-toolbar-right">
          <div className="jp-ab-speed-group" role="group" aria-label="语速调节">
            <span className="jp-ab-speed-label">语速</span>
            {SPEED_OPTIONS.map((sp) => (
              <button
                key={sp}
                type="button"
                className={`jp-ab-speed-btn${rate === sp ? ' active' : ''}`}
                onClick={() => setRate(sp)}
              >
                {sp.toFixed(1)}x
              </button>
            ))}
          </div>

          <div className="jp-ab-toggles">
            <button
              type="button"
              className={`jp-ab-toggle-pill${showFurigana ? ' active' : ''}`}
              aria-pressed={showFurigana}
              onClick={() => setShowFurigana((v) => !v)}
            >
              {showFurigana ? 'あ 隐藏假名' : 'あ 显示假名'}
            </button>
            <button
              type="button"
              className={`jp-ab-toggle-pill${blindMode ? ' active' : ''}`}
              aria-pressed={blindMode}
              onClick={() => setBlindMode((v) => !v)}
            >
              {blindMode ? '🙈 盲听中（点此看日文）' : '👁️ 盲听模式（隐藏日文）'}
            </button>
            {sourceMode === 'preset' && (
              <button
                type="button"
                className={`jp-ab-toggle-pill${showZh ? ' active' : ''}`}
                aria-pressed={showZh}
                onClick={() => setShowZh((v) => !v)}
              >
                {showZh ? '🇨🇳 隐藏中文与词汇' : '🇨🇳 显示中文与词汇'}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* 中文译文与重点词汇卡（紧贴控制栏下方，点击立即可见） */}
      {sourceMode === 'preset' && showZh && (
        <div className="jp-ab-study-card">
          <div className="jp-ab-study-head">
            <h3>📖 中文大意与重点词汇</h3>
            <button
              type="button"
              className="jp-ab-study-close"
              onClick={() => setShowZh(false)}
            >
              收起 ✕
            </button>
          </div>
          <div className="jp-ab-zh-block">
            <p>{currentArticle.zh}</p>
          </div>
          {currentArticle.keyPoints.length > 0 && (
            <div className="jp-ab-kp-block">
              <h4>✨ 重点词汇与表达</h4>
              <div className="jp-ab-kp-grid">
                {currentArticle.keyPoints.map((kp) => (
                  <div key={kp.term} className="jp-ab-kp-item">
                    <div className="jp-ab-kp-term">{kp.term}</div>
                    <div className="jp-ab-kp-reading">{kp.reading}</div>
                    <div className="jp-ab-kp-meaning">{kp.meaning}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* 当前文章标题与进度状态栏 */}
      <div className="dt-meta-bar jp-ab-status-bar">
        <span className="jp-ab-now-title">
          {sourceMode === 'custom' ? '📋 临时粘贴日文' : currentArticle.title}
        </span>
        <span className="jp-ab-progress">
          {progressText} · {playState === 'playing' ? '朗读中' : playState === 'paused' ? '已暂停' : '就绪'}
        </span>
      </div>

      {/* 逐句高亮阅读区 */}
      <div className="jp-ab-reader" aria-live="polite">
        {sentences.length === 0 ? (
          <p className="jp-ab-empty">暂无可朗读的日文内容。</p>
        ) : (
          sentences.map((sent, idx) => {
            const isActive = idx === activeIdx;
            const isPlayingThis = isActive && playState === 'playing';
            return (
              <button
                key={`${sourceMode}-${selectedId}-${idx}`}
                ref={(el) => {
                  sentenceElsRef.current[idx] = el;
                }}
                type="button"
                className={`jp-ab-sentence${isActive ? ' active' : ''}${
                  isPlayingThis ? ' playing' : ''
                }${blindMode ? ' blind' : ''}`}
                onClick={() => speakFromIndex(idx)}
              >
                <span className="jp-ab-sent-idx">{idx + 1}</span>
                <span className="jp-ab-sent-text">
                  {blindMode ? (
                    isPlayingThis
                      ? '🎧 正在朗读本句…（点击可重听，关闭盲听查看原文）'
                      : `🎧 第 ${idx + 1} 句（盲听占位 · 点击从本句播放）`
                  ) : showFurigana ? (
                    parseRubySegments(sent).map((seg, sIdx) =>
                      seg.reading ? (
                        <ruby key={sIdx}>
                          {seg.text}
                          <rt>{seg.reading}</rt>
                        </ruby>
                      ) : (
                        <span key={sIdx}>{seg.text}</span>
                      ),
                    )
                  ) : (
                    stripRubyMarkup(sent)
                  )}
                </span>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}
