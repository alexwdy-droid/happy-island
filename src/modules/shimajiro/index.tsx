import { useEffect, useMemo, useState } from 'react';
import { setAiVoiceOverride } from '../../core/aiTts';
import { beep } from '../../core/sfx';
import { speakJa, speakZh, stopAllSpeech } from '../../core/speech';
import {
  BILIBILI_VIDEOS,
  getCoverUrl,
  getEmbedUrl,
  getWatchUrl,
  parseVideoInput,
  SHIMAJIRO_CATEGORIES,
  YOUTUBE_VIDEOS,
  type ShimajiroCategory,
  type ShimajiroVideo,
  type VideoPlatform,
} from './shimajiroData';
import './shimajiro.css';

type FilterTab = 'all' | ShimajiroCategory | 'custom';

const CUSTOM_KEY = 'hi_shimajiro_custom_v2';
const SOURCE_KEY = 'hi_shimajiro_source_v1';
const TIMER_OPTIONS = [5, 10, 15, 0] as const;

function loadSavedSource(): VideoPlatform {
  try {
    const v = window.localStorage.getItem(SOURCE_KEY);
    if (v === 'bilibili' || v === 'youtube') return v;
  } catch {
    // ignore
  }
  // 默认启用中国大陆免代理直连的 B站线路
  return 'bilibili';
}

function loadCustomVideos(): ShimajiroVideo[] {
  try {
    const raw = window.localStorage.getItem(CUSTOM_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (v): v is ShimajiroVideo =>
        v &&
        typeof v.id === 'string' &&
        typeof v.videoId === 'string' &&
        typeof v.titleZh === 'string' &&
        (v.platform === 'bilibili' || v.platform === 'youtube'),
    );
  } catch {
    return [];
  }
}

function saveCustomVideos(list: ShimajiroVideo[]): void {
  try {
    window.localStorage.setItem(CUSTOM_KEY, JSON.stringify(list));
  } catch {
    // ignore
  }
}

function formatMMSS(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

export default function ShimajiroCinemaIsland() {
  const [source, setSource] = useState<VideoPlatform>(() => loadSavedSource());
  const [cat, setCat] = useState<FilterTab>('all');
  const [customVideos, setCustomVideos] = useState<ShimajiroVideo[]>(() => loadCustomVideos());

  const builtInVideos = useMemo(
    () => (source === 'bilibili' ? BILIBILI_VIDEOS : YOUTUBE_VIDEOS),
    [source],
  );
  const allCurrentVideos = useMemo(
    () => [...builtInVideos, ...customVideos],
    [builtInVideos, customVideos],
  );

  const [activeId, setActiveId] = useState<string>(
    () => (loadSavedSource() === 'bilibili' ? BILIBILI_VIDEOS[0].id : YOUTUBE_VIDEOS[0].id),
  );
  const [playerActive, setPlayerActive] = useState<boolean>(false);

  // 护眼定时休息闹钟（默认 10 分钟，播放开始后自动倒计时）
  const [timerMin, setTimerMin] = useState<number>(10);
  const [remainSec, setRemainSec] = useState<number>(10 * 60);
  const [restLock, setRestLock] = useState<boolean>(false);

  // 家长添加自定义 B站 / YouTube 动画
  const [showAddForm, setShowAddForm] = useState<boolean>(false);
  const [inputUrl, setInputUrl] = useState<string>('');
  const [inputTitle, setInputTitle] = useState<string>('');
  const [inputBenefit, setInputBenefit] = useState<string>('');
  const [formErr, setFormErr] = useState<string>('');

  // 温和亲子语音（离开页面自动恢复）
  useEffect(() => {
    setAiVoiceOverride({
      voices: {
        ja: 'ja-JP-Chirp3-HD-Leda',
        zh: 'cmn-CN-Chirp3-HD-Leda',
        en: 'en-US-Chirp3-HD-Leda',
      },
    });
    return () => {
      setAiVoiceOverride(null);
      stopAllSpeech();
    };
  }, []);

  // 护眼倒计时：仅在播放器开启且未休眠时递减
  useEffect(() => {
    if (!playerActive || restLock || timerMin <= 0) return;
    const id = window.setInterval(() => {
      setRemainSec((prev) => {
        if (prev <= 1) {
          setRestLock(true);
          setPlayerActive(false);
          speakZh('巧虎要休息啦，宝贝我们看看远处休息一下眼睛吧！', 0.9);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [playerActive, restLock, timerMin]);

  const filteredVideos = useMemo(() => {
    if (cat === 'all') return allCurrentVideos;
    if (cat === 'custom') return customVideos;
    return builtInVideos.filter((v) => v.cat === cat);
  }, [allCurrentVideos, builtInVideos, customVideos, cat]);

  const activeVideo: ShimajiroVideo =
    allCurrentVideos.find((v) => v.id === activeId) ||
    filteredVideos[0] ||
    builtInVideos[0];

  const activeIndexInFiltered = filteredVideos.findIndex((v) => v.id === activeVideo.id);

  const handleSwitchSource = (next: VideoPlatform) => {
    if (next === source) return;
    stopAllSpeech();
    setSource(next);
    try {
      window.localStorage.setItem(SOURCE_KEY, next);
    } catch {
      // ignore
    }
    setCat('all');
    const first = next === 'bilibili' ? BILIBILI_VIDEOS[0] : YOUTUBE_VIDEOS[0];
    setActiveId(first.id);
    setPlayerActive(false);
    beep('ok');
  };

  const handleSelectTimer = (min: number) => {
    setTimerMin(min);
    setRemainSec(min * 60);
    setRestLock(false);
    beep('ok');
  };

  const handleSelectVideo = (v: ShimajiroVideo) => {
    stopAllSpeech();
    setActiveId(v.id);
    if (!restLock) {
      setPlayerActive(true);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleStepEpisode = (delta: number) => {
    if (filteredVideos.length === 0) return;
    const base = activeIndexInFiltered >= 0 ? activeIndexInFiltered : 0;
    const nextIdx = (base + delta + filteredVideos.length) % filteredVideos.length;
    handleSelectVideo(filteredVideos[nextIdx]);
  };

  const handleResumeAfterRest = (minutes: number) => {
    stopAllSpeech();
    setTimerMin(minutes);
    setRemainSec(minutes * 60);
    setRestLock(false);
    setPlayerActive(true);
    beep('ok');
  };

  const handleAddCustom = () => {
    const parsed = parseVideoInput(inputUrl);
    if (!parsed) {
      setFormErr('请粘贴有效的 B站链接/BV号（如 BV1...）或 YouTube 链接');
      beep('no');
      return;
    }
    const title = inputTitle.trim() || '家长收藏动画';
    const newItem: ShimajiroVideo = {
      id: `sj-custom-${Date.now()}`,
      platform: parsed.platform,
      videoId: parsed.videoId,
      cat: 'baby',
      emoji: '⭐',
      titleZh: title,
      titleSub:
        parsed.platform === 'bilibili'
          ? `家长自选收藏 · B站国内直连 (${parsed.videoId})`
          : `家长自选收藏 · YouTube (${parsed.videoId})`,
      ageTag: parsed.platform === 'bilibili' ? 'B站收藏' : 'YT收藏',
      durationHint: '自定义收藏',
      benefit:
        inputBenefit.trim() || '爸爸妈妈亲手挑的宝宝成长动画，记得陪宝贝一起看并聊一聊画面里的内容哦！',
      phrases: [
        { jp: 'みてみて', kana: 'みてみて', zh: '快看快看！' },
        { jp: 'たのしいね', kana: 'たのしいね', zh: '真好玩呀' },
        { jp: 'すごいね', kana: 'すごいね', zh: '真棒呀' },
      ],
      isCustom: true,
    };
    const next = [newItem, ...customVideos];
    setCustomVideos(next);
    saveCustomVideos(next);
    setInputUrl('');
    setInputTitle('');
    setInputBenefit('');
    setFormErr('');
    setShowAddForm(false);
    setActiveId(newItem.id);
    if (!restLock) setPlayerActive(true);
    beep('ok');
  };

  const handleDeleteCustom = (id: string) => {
    const next = customVideos.filter((v) => v.id !== id);
    setCustomVideos(next);
    saveCustomVideos(next);
    if (activeId === id) {
      setActiveId(builtInVideos[0].id);
      setPlayerActive(false);
    }
  };

  const embedUrl = getEmbedUrl(activeVideo);
  const watchUrl = getWatchUrl(activeVideo);
  const coverUrl = getCoverUrl(activeVideo);

  return (
    <div className="sj-root">
      {/* 顶部护眼定时器状态条（宽度对齐 .panel-card） */}
      <div className="sj-timer-bar">
        <div className="sj-timer-left">
          <span className="sj-timer-badge">🐯 护眼定时</span>
          <span className="sj-timer-clock">
            {timerMin > 0
              ? restLock
                ? '🌙 已到休息时间'
                : playerActive
                  ? `剩余 ${formatMMSS(remainSec)}`
                  : `已设 ${timerMin} 分钟（播放后开始计时）`
              : '未开启定时'}
          </span>
        </div>
        <div className="sj-timer-pills" role="group" aria-label="护眼时长设置">
          {TIMER_OPTIONS.map((m) => (
            <button
              key={m}
              type="button"
              className={`sj-tm-btn${timerMin === m ? ' on' : ''}`}
              onClick={() => handleSelectTimer(m)}
            >
              {m === 0 ? '不限' : `${m}分`}
            </button>
          ))}
        </div>
      </div>

      {/* 播放线路切换条：默认国内 B站免代理直连 */}
      <div className="sj-source-bar" role="group" aria-label="播放线路选择">
        <button
          type="button"
          className={`sj-src-btn${source === 'bilibili' ? ' on' : ''}`}
          onClick={() => handleSwitchSource('bilibili')}
        >
          🇨🇳 国内直连 · B站精选（默认 · {BILIBILI_VIDEOS.length}集）
        </button>
        <button
          type="button"
          className={`sj-src-btn${source === 'youtube' ? ' on' : ''}`}
          onClick={() => handleSwitchSource('youtube')}
        >
          🇯🇵 海外/日本 · YouTube 官方日版（{YOUTUBE_VIDEOS.length}集）
        </button>
      </div>

      {/* 主影院面板 */}
      <div className="panel-card sj-panel">
        <div className="sj-head">
          <div>
            <h2>
              🐯 巧虎动画影院（
              {source === 'bilibili' ? '国内直连 · 巧虎早教' : 'しまじろう官方日版'}）
            </h2>
            <p>
              {source === 'bilibili'
                ? '专为国内宝宝直连优化（免代理、已默认关闭弹幕）：精选 17–22 月龄巧虎合集、1–5 分钟护眼好习惯短片与开口认知启蒙。'
                : '精选 Benesse 官方 YouTube 频道 0–2 岁适龄日版内容（日本及海外网络可流畅直连）。'}
            </p>
          </div>
          <span className="sj-lock-tip">🔒 顶部 🏠 长按 2 秒返回</span>
        </div>

        {/* 视频播放器舞台 */}
        <div className="sj-player-shell">
          {restLock ? (
            <div className="sj-rest-overlay">
              <div className="sj-rest-moon">🌙</div>
              <h3>巧虎要睡觉啦，宝贝休息一下眼睛吧！</h3>
              <p>
                看动画已经满 {timerMin} 分钟啦～一起看看窗外远处、喝口水，或者去「🍼 宝宝启蒙屋」听护眼语音电台吧。
              </p>
              <div className="sj-rest-btns">
                <button
                  type="button"
                  className="btn primary sm"
                  onClick={() => handleResumeAfterRest(5)}
                >
                  再看 5 分钟
                </button>
                <button
                  type="button"
                  className="btn ghost sm"
                  onClick={() => handleResumeAfterRest(10)}
                >
                  重新定时 10 分钟
                </button>
              </div>
            </div>
          ) : playerActive ? (
            <iframe
              key={`${activeVideo.platform}-${activeVideo.videoId}`}
              className="sj-iframe"
              src={embedUrl}
              title={activeVideo.titleZh}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen"
              allowFullScreen
              referrerPolicy={
                activeVideo.platform === 'youtube' ? 'strict-origin-when-cross-origin' : 'no-referrer'
              }
            />
          ) : (
            <button
              type="button"
              className="sj-cover-btn"
              onClick={() => setPlayerActive(true)}
              aria-label={`播放：${activeVideo.titleZh}`}
            >
              {coverUrl ? (
                <img
                  className="sj-cover-img"
                  src={coverUrl}
                  alt={activeVideo.titleZh}
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div className="sj-cover-fallback">{activeVideo.emoji}</div>
              )}
              <div className="sj-cover-mask">
                <span className="sj-play-circle">▶</span>
                <span className="sj-cover-hint">
                  点击加载播放器（{activeVideo.platform === 'bilibili' ? 'B站国内直连 · 无弹幕' : 'YouTube 官方'}）
                </span>
              </div>
            </button>
          )}
        </div>

        {/* 当前播放信息 + 上一集 / 下一集 / 原站兜底 */}
        <div className="sj-now-card">
          <div className="sj-now-top">
            <div className="sj-now-meta">
              <span className="sj-age-tag">{activeVideo.ageTag}</span>
              <span className="sj-dur-tag">⏱ {activeVideo.durationHint}</span>
            </div>
            <div className="sj-now-ops">
              <button
                type="button"
                className="sj-op-btn"
                onClick={() => handleStepEpisode(-1)}
              >
                ◀ 上一集
              </button>
              <button
                type="button"
                className="sj-op-btn"
                onClick={() => handleStepEpisode(1)}
              >
                下一集 ▶
              </button>
              <a
                className="sj-op-btn link"
                href={watchUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                ↗ {activeVideo.platform === 'bilibili' ? '去 B站打开' : 'YouTube'}
              </a>
            </div>
          </div>

          <h3 className="sj-now-title">
            {activeVideo.emoji} {activeVideo.titleZh}
          </h3>
          <div className="sj-now-ja">{activeVideo.titleSub}</div>
          <div className="sj-now-benefit">
            🌱 <b>成长亮点：</b>
            {activeVideo.benefit}
          </div>

          {/* 爸爸陪看亲子互动词卡 */}
          <div className="sj-phrases-box">
            <div className="sj-phrases-title">
              💬 陪看亲子双语小词卡（点一下听温柔日语发音，边看边和宝贝互动）：
            </div>
            <div className="sj-phrases-row">
              {activeVideo.phrases.map((p, idx) => (
                <button
                  key={idx}
                  type="button"
                  className="sj-phrase-pill"
                  onClick={() => speakJa(p.jp, 0.86)}
                >
                  <span className="sj-pp-jp">🔊 {p.jp}</span>
                  {p.kana !== p.jp && <span className="sj-pp-kana">{p.kana}</span>}
                  <span className="sj-pp-zh">{p.zh}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* 分类切换 */}
        <div className="sj-cats" role="tablist" aria-label="动画主题分类">
          {SHIMAJIRO_CATEGORIES.map((c) => {
            const count =
              c.id === 'all'
                ? allCurrentVideos.length
                : c.id === 'custom'
                  ? customVideos.length
                  : builtInVideos.filter((v) => v.cat === c.id).length;
            return (
              <button
                key={c.id}
                type="button"
                role="tab"
                aria-selected={cat === c.id}
                className={`sj-cat-btn${cat === c.id ? ' on' : ''}`}
                onClick={() => setCat(c.id)}
              >
                {c.emoji} {c.label}
                <span className="sj-cat-cnt">{count}</span>
              </button>
            );
          })}
        </div>

        {/* 剧集网格 */}
        {filteredVideos.length === 0 ? (
          <div className="sj-empty">
            <p>
              还没有家长自选收藏哦～点下面「➕ 家长添加其他动画」，粘贴任意 <b>B站链接/BV号</b> 或{' '}
              <b>YouTube 链接</b> 就能收进影院！
            </p>
          </div>
        ) : (
          <div className="sj-grid">
            {filteredVideos.map((v) => {
              const isOn = v.id === activeVideo.id;
              const thumb = getCoverUrl(v);
              return (
                <div key={v.id} className={`sj-card${isOn ? ' on' : ''}`}>
                  <button
                    type="button"
                    className="sj-card-main"
                    onClick={() => handleSelectVideo(v)}
                  >
                    <div className="sj-thumb-wrap">
                      {thumb ? (
                        <img
                          className="sj-thumb"
                          src={thumb}
                          alt={v.titleZh}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <div className="sj-thumb-fallback">{v.emoji}</div>
                      )}
                      <span className="sj-thumb-badge">
                        {isOn && playerActive ? '▶ 播放中' : v.ageTag}
                      </span>
                    </div>
                    <div className="sj-card-body">
                      <div className="sj-card-title">
                        {v.emoji} {v.titleZh}
                      </div>
                      <div className="sj-card-sub">{v.durationHint}</div>
                    </div>
                  </button>
                  {v.isCustom && (
                    <button
                      type="button"
                      className="sj-card-del"
                      title="删除这条收藏"
                      onClick={() => handleDeleteCustom(v.id)}
                    >
                      ✕
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* 家长自选扩展区（支持 B站 BV号/链接 + YouTube 链接） */}
        <div className="sj-parent-drawer">
          <button
            type="button"
            className="sj-drawer-toggle"
            onClick={() => {
              setShowAddForm((v) => !v);
              setFormErr('');
            }}
          >
            {showAddForm
              ? '▲ 收起家长收藏工具'
              : '➕ 家长添加其他动画（支持粘贴 B站链接 / BV号 或 YouTube 链接）'}
          </button>

          {showAddForm && (
            <div className="sj-add-form">
              <p className="sj-form-hint">
                在 <b>B站（bilibili.com）</b> 刷到喜欢的巧虎 / 小鸡彩虹 / 儿歌动画，直接复制链接或{' '}
                <code>BV</code> 号粘贴即可国内直连播放（也兼容海外 YouTube 链接）。
              </p>
              <input
                type="text"
                className="sj-input"
                placeholder="粘贴 B站链接 / BV号（如 BV1nL411k7Z9）或 YouTube 链接"
                value={inputUrl}
                onChange={(e) => {
                  setInputUrl(e.target.value);
                  setFormErr('');
                }}
              />
              <input
                type="text"
                className="sj-input"
                placeholder="给这一集起个中文标题（如：巧虎 18月龄合集 / 小鸡彩虹）"
                value={inputTitle}
                onChange={(e) => setInputTitle(e.target.value)}
              />
              <input
                type="text"
                className="sj-input"
                placeholder="可选：陪看备注（如：晚饭后刷牙前看）"
                value={inputBenefit}
                onChange={(e) => setInputBenefit(e.target.value)}
              />
              {formErr && <div className="sj-form-err">⚠️ {formErr}</div>}
              <button type="button" className="btn primary sm" onClick={handleAddCustom}>
                ⭐ 添加到巧虎影院并播放
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
