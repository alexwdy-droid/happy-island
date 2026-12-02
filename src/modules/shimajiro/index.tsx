import { useEffect, useMemo, useState } from 'react';
import { setAiVoiceOverride } from '../../core/aiTts';
import { beep } from '../../core/sfx';
import { speakJa, speakZh, stopAllSpeech } from '../../core/speech';
import {
  extractYoutubeId,
  SHIMAJIRO_CATEGORIES,
  SHIMAJIRO_VIDEOS,
  type ShimajiroCategory,
  type ShimajiroVideo,
} from './shimajiroData';
import './shimajiro.css';

type FilterTab = 'all' | ShimajiroCategory | 'custom';

const CUSTOM_KEY = 'hi_shimajiro_custom_v1';
const TIMER_OPTIONS = [5, 10, 15, 0] as const;

function loadCustomVideos(): ShimajiroVideo[] {
  try {
    const raw = window.localStorage.getItem(CUSTOM_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (v): v is ShimajiroVideo =>
        v && typeof v.id === 'string' && typeof v.videoId === 'string' && typeof v.titleZh === 'string',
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
  const [cat, setCat] = useState<FilterTab>('all');
  const [customVideos, setCustomVideos] = useState<ShimajiroVideo[]>(() => loadCustomVideos());
  const allVideos = useMemo(() => [...SHIMAJIRO_VIDEOS, ...customVideos], [customVideos]);

  const [activeId, setActiveId] = useState<string>(SHIMAJIRO_VIDEOS[0].id);
  const [playerActive, setPlayerActive] = useState<boolean>(false);

  // 护眼定时休息闹钟（默认 10 分钟，播放开始后自动倒计时）
  const [timerMin, setTimerMin] = useState<number>(10);
  const [remainSec, setRemainSec] = useState<number>(10 * 60);
  const [restLock, setRestLock] = useState<boolean>(false);

  // 家长添加自定义 YouTube 动画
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
    if (cat === 'all') return allVideos;
    if (cat === 'custom') return customVideos;
    return allVideos.filter((v) => !v.isCustom && v.cat === cat);
  }, [allVideos, customVideos, cat]);

  const activeVideo: ShimajiroVideo =
    allVideos.find((v) => v.id === activeId) || filteredVideos[0] || SHIMAJIRO_VIDEOS[0];

  const activeIndexInFiltered = filteredVideos.findIndex((v) => v.id === activeVideo.id);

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
    const vid = extractYoutubeId(inputUrl);
    if (!vid) {
      setFormErr('请粘贴有效的 YouTube 视频链接（或 11 位视频 ID）');
      beep('no');
      return;
    }
    const title = inputTitle.trim() || '家长收藏动画';
    const newItem: ShimajiroVideo = {
      id: `sj-custom-${Date.now()}`,
      videoId: vid,
      cat: 'baby',
      emoji: '⭐',
      titleZh: title,
      titleJa: `家长自选收藏 · YouTube (${vid})`,
      ageTag: '家长收藏',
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
      setActiveId(SHIMAJIRO_VIDEOS[0].id);
      setPlayerActive(false);
    }
  };

  const embedUrl = `https://www.youtube-nocookie.com/embed/${activeVideo.videoId}?rel=0&modestbranding=1&playsinline=1&hl=ja&autoplay=1`;
  const watchUrl = `https://www.youtube.com/watch?v=${activeVideo.videoId}`;
  const thumbUrl = `https://i.ytimg.com/vi/${activeVideo.videoId}/hqdefault.jpg`;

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

      {/* 主影院面板 */}
      <div className="panel-card sj-panel">
        <div className="sj-head">
          <div>
            <h2>🐯 巧虎动画影院（しまじろう公式）</h2>
            <p>
              精选 Benesse 官方频道 0–2 岁适龄内容：慢节奏、生活习惯、拟声词与动物颜色启蒙。建议爸爸妈妈陪看并点下方小词卡一起互动！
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
              key={activeVideo.videoId}
              className="sj-iframe"
              src={embedUrl}
              title={activeVideo.titleZh}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowFullScreen
              referrerPolicy="strict-origin-when-cross-origin"
            />
          ) : (
            <button
              type="button"
              className="sj-cover-btn"
              onClick={() => setPlayerActive(true)}
              aria-label={`播放：${activeVideo.titleZh}`}
            >
              <img className="sj-cover-img" src={thumbUrl} alt={activeVideo.titleZh} />
              <div className="sj-cover-mask">
                <span className="sj-play-circle">▶</span>
                <span className="sj-cover-hint">点击播放本集巧虎动画</span>
              </div>
            </button>
          )}
        </div>

        {/* 当前播放信息 + 上一集 / 下一集 / YouTube 兜底 */}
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
                ↗ YouTube
              </a>
            </div>
          </div>

          <h3 className="sj-now-title">
            {activeVideo.emoji} {activeVideo.titleZh}
          </h3>
          <div className="sj-now-ja">{activeVideo.titleJa}</div>
          <div className="sj-now-benefit">🌱 <b>成长亮点：</b>{activeVideo.benefit}</div>

          {/* 爸爸陪看亲子互动词卡 */}
          <div className="sj-phrases-box">
            <div className="sj-phrases-title">
              💬 爸爸陪看互动词（点一下听地道日语，看动画时随口和女儿说）：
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
                ? allVideos.length
                : c.id === 'custom'
                  ? customVideos.length
                  : SHIMAJIRO_VIDEOS.filter((v) => v.cat === c.id).length;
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
            <p>还没有家长自选收藏哦～点下面「➕ 添加其他 YouTube 动画」即可把《シナぷしゅ》《小鼠波波》等也收进来！</p>
          </div>
        ) : (
          <div className="sj-grid">
            {filteredVideos.map((v) => {
              const isOn = v.id === activeVideo.id;
              return (
                <div key={v.id} className={`sj-card${isOn ? ' on' : ''}`}>
                  <button
                    type="button"
                    className="sj-card-main"
                    onClick={() => handleSelectVideo(v)}
                  >
                    <div className="sj-thumb-wrap">
                      <img
                        className="sj-thumb"
                        src={`https://i.ytimg.com/vi/${v.videoId}/mqdefault.jpg`}
                        alt={v.titleZh}
                        loading="lazy"
                      />
                      <span className="sj-thumb-badge">{isOn && playerActive ? '▶ 播放中' : v.ageTag}</span>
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

        {/* 家长自选扩展区 */}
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
              : '➕ 家长添加其他动画（可粘贴巧虎 / シナぷしゅ / 小鼠波波 YouTube 链接）'}
          </button>

          {showAddForm && (
            <div className="sj-add-form">
              <p className="sj-form-hint">
                在 YouTube 找到喜欢的官方启蒙动画（如{' '}
                <a
                  href="https://www.youtube.com/@SHIMAJIROCH"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  しまじろうチャンネル公式
                </a>
                ），复制链接粘贴到下面即可保存在本设备随时播放。
              </p>
              <input
                type="url"
                className="sj-input"
                placeholder="粘贴 YouTube 链接，例如 https://www.youtube.com/watch?v=..."
                value={inputUrl}
                onChange={(e) => {
                  setInputUrl(e.target.value);
                  setFormErr('');
                }}
              />
              <input
                type="text"
                className="sj-input"
                placeholder="给这一集起个中文标题（如：巧虎学刷牙 / シナぷしゅ）"
                value={inputTitle}
                onChange={(e) => setInputTitle(e.target.value)}
              />
              <input
                type="text"
                className="sj-input"
                placeholder="可选：陪看备注（如：饭前洗手看）"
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
