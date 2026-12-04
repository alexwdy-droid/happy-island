import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { speakSeq, speakZh, stopAllSpeech } from '../../core/speech';
import { parseVideoInput, type VideoPlatform } from '../shimajiro/shimajiroData';
import { BABY_SONGS, startBabySong, type BabySong } from './babyAudio';
import { BABY_RHYMES, type BabyRhyme } from './babyData';

export interface BabyLullabyTrack {
  id: string;
  platform: VideoPlatform;
  videoId: string;
  cid?: number;
  coverUrl?: string;
  emoji: string;
  title: string;
  tag: string;
  duration: string;
  isCustom?: boolean;
}

const SOURCE_KEY = 'hi-baby-radio-source-v1';
const CUSTOM_KEY = 'hi-baby-radio-custom-v1';

/** 🇨🇳 国内直连 · B站高清哄睡摇篮曲、白噪音与晚安故事（全部实测核验有效 BV/CID 与封面） */
const BILI_LULLABIES: BabyLullabyTrack[] = [
  {
    id: 'br-bili-lullaby2h',
    platform: 'bilibili',
    videoId: 'BV1a4411978h',
    cid: 112549457,
    coverUrl: 'https://i1.hdslb.com/bfs/archive/4d1cfcd2886b98e02fb342124698e52fcbcb6303.jpg',
    emoji: '🌙',
    title: '宝宝柔和摇篮曲（2小时纯享）',
    tag: '安抚哄睡 · 26万播放',
    duration: '2:00:00',
  },
  {
    id: 'br-bili-ocean',
    platform: 'bilibili',
    videoId: 'BV16d4y1S74Q',
    cid: 779830837,
    coverUrl: 'https://i2.hdslb.com/bfs/archive/0dc4cac297dd81b46ce01c61e6fee880bcf99faf.jpg',
    emoji: '🌊',
    title: '海浪白噪音 + 轻柔摇篮曲',
    tag: '舒缓安睡 · 8.2万播放',
    duration: '1:05:45',
  },
  {
    id: 'br-bili-mozart',
    platform: 'bilibili',
    videoId: 'BV1zT4y1Y7r3',
    cid: 571678566,
    coverUrl: 'https://i1.hdslb.com/bfs/archive/a0f2678e69a9696c779d4708fe5c48ae2bc98d38.jpg',
    emoji: '🎹',
    title: '莫扎特经典宝宝睡前钢琴',
    tag: '古典胎教安抚 · 3.4万播放',
    duration: '2:02:58',
  },
  {
    id: 'br-bili-goodnight',
    platform: 'bilibili',
    videoId: 'BV1MgENzoEQR',
    cid: 29949431738,
    coverUrl: 'https://i2.hdslb.com/bfs/archive/a4668bff2a096ff745e278e9e1947a56a47ac74e.jpg',
    emoji: '🧸',
    title: '天黑了！宝宝要睡觉了晚安动画',
    tag: '睡前仪式绘本 · 2.8万播放',
    duration: '28:15',
  },
  {
    id: 'br-bili-brahms',
    platform: 'bilibili',
    videoId: 'BV1HfNTz9Em9',
    cid: 36539204377,
    coverUrl: 'https://i1.hdslb.com/bfs/archive/489f18302bd91981fa16ad47172342b246c7b3a0.jpg',
    emoji: '✨',
    title: '莫扎特与勃拉姆斯宁静摇篮曲',
    tag: '柔和器乐 · 60分钟',
    duration: '59:59',
  },
  {
    id: 'br-bili-story',
    platform: 'bilibili',
    videoId: 'BV1bM4m1D7Um',
    cid: 1511193067,
    coverUrl: 'https://i1.hdslb.com/bfs/archive/d27b6dd6b98d4abdaa34327f13194898bae38d55.jpg',
    emoji: '📖',
    title: '《晚安亚洲》中文配音睡前故事',
    tag: '温柔故事 + 白噪音',
    duration: '15:54',
  },
  {
    id: 'br-bili-classic',
    platform: 'bilibili',
    videoId: 'BV1Q5411w7jd',
    cid: 318469998,
    coverUrl: 'https://i1.hdslb.com/bfs/archive/ccba6463c07b491383a9aed100c025f26cdfc770.jpg',
    emoji: '⭐',
    title: '经典宝宝助眠摇篮曲超长合集',
    tag: '整夜柔和循环',
    duration: '超长助眠',
  },
  {
    id: 'br-bili-babybus',
    platform: 'bilibili',
    videoId: 'BV1pq4y1R7Q2',
    cid: 432083175,
    coverUrl: 'https://i1.hdslb.com/bfs/archive/7157c2950d2f14df17f43a9baae23d6b1b7d2495.jpg',
    emoji: '🐼',
    title: '宝宝巴士 3D 宝藏磨耳朵歌单',
    tag: '2536万播放 · 精选合集',
    duration: '超长连播',
  },
];

/** 🌍 YouTube 官方高清哄睡摇篮曲、宫崎骏八音盒与白噪音（全部实测 200 OK） */
const YT_LULLABIES: BabyLullabyTrack[] = [
  {
    id: 'br-yt-sweetdreams',
    platform: 'youtube',
    videoId: 'OKbpLQp509Y',
    emoji: '🌙',
    title: 'Sweet Dreams 晚安摇篮曲',
    tag: 'Super Simple Songs 官方',
    duration: '温柔晚安',
  },
  {
    id: 'br-yt-pinkfong90',
    platform: 'youtube',
    videoId: 'sCUGV_qX0j4',
    emoji: '🦈',
    title: 'Pinkfong 90分钟哄睡摇篮曲',
    tag: 'Pinkfong 官方助眠',
    duration: '90分钟',
  },
  {
    id: 'br-yt-ghibli-box',
    platform: 'youtube',
    videoId: 'sS3ETEWOWFo',
    emoji: '🎼',
    title: '宫崎骏经典八音盒 1小时合集',
    tag: 'Studio Ghibli 八音盒',
    duration: '1:00:00',
  },
  {
    id: 'br-yt-ghibli-piano',
    platform: 'youtube',
    videoId: 'oQUA3tQS0To',
    emoji: '🎹',
    title: '宫崎骏夏夜深度助眠钢琴曲',
    tag: '无插播广告 · 柔和钢琴',
    duration: '深眠钢琴',
  },
  {
    id: 'br-yt-brahms',
    platform: 'youtube',
    videoId: '6h-Uvppr7e0',
    emoji: '⭐',
    title: '勃拉姆斯摇篮曲八音盒（1小时）',
    tag: "Brahms' Lullaby",
    duration: '1:00:00',
  },
  {
    id: 'br-yt-mozart',
    platform: 'youtube',
    videoId: 'Z7lIvBnc0mo',
    emoji: '🎻',
    title: '莫扎特宝宝放松钢琴摇篮曲',
    tag: 'Mozart Baby Lullaby',
    duration: '古典助眠',
  },
  {
    id: 'br-yt-pinkfong-bed',
    platform: 'youtube',
    videoId: 'gMF26jjM1OI',
    emoji: '🧸',
    title: '鲨鱼宝宝睡前晚安儿歌串烧',
    tag: 'Pinkfong Bedtime',
    duration: '睡前故事歌',
  },
  {
    id: 'br-yt-rain',
    platform: 'youtube',
    videoId: '9VQzR1R_CZM',
    emoji: '🌧️',
    title: '轻柔窗外雨声 · 宝宝白噪音',
    tag: '安抚止哭白噪音',
    duration: '纯白噪音',
  },
];

function loadSavedSource(): VideoPlatform {
  try {
    const v = window.localStorage.getItem(SOURCE_KEY);
    if (v === 'bilibili' || v === 'youtube') return v;
  } catch {
    // ignore
  }
  return 'bilibili';
}

function loadCustomTracks(): BabyLullabyTrack[] {
  try {
    const raw = window.localStorage.getItem(CUSTOM_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr)) return [];
    return arr.filter(
      (v): v is BabyLullabyTrack =>
        Boolean(v) &&
        typeof v.id === 'string' &&
        typeof v.videoId === 'string' &&
        (v.platform === 'bilibili' || v.platform === 'youtube'),
    );
  } catch {
    return [];
  }
}

function getEmbedUrl(t: BabyLullabyTrack): string {
  if (t.platform === 'bilibili') {
    const cidPart = t.cid ? `&cid=${t.cid}` : '';
    return `https://player.bilibili.com/player.html?bvid=${t.videoId}${cidPart}&page=1&danmaku=0&high_quality=1&autoplay=1`;
  }
  return `https://www.youtube.com/embed/${t.videoId}?rel=0&playsinline=1&autoplay=1`;
}

function getCoverUrl(t: BabyLullabyTrack): string | null {
  if (t.coverUrl) return t.coverUrl;
  if (t.platform === 'youtube') {
    return `https://i.ytimg.com/vi/${t.videoId}/hqdefault.jpg`;
  }
  return null;
}

function getWatchUrl(t: BabyLullabyTrack): string {
  return t.platform === 'bilibili'
    ? `https://www.bilibili.com/video/${t.videoId}`
    : `https://www.youtube.com/watch?v=${t.videoId}`;
}

function formatMMSS(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

export function BabyLullabyRadio() {
  const [source, setSource] = useState<VideoPlatform>(() => loadSavedSource());
  const [customTracks, setCustomTracks] = useState<BabyLullabyTrack[]>(() => loadCustomTracks());
  const [activeId, setActiveId] = useState<string>('');
  const [playerActive, setPlayerActive] = useState<boolean>(false);
  const [showAdd, setShowAdd] = useState<boolean>(false);
  const [addLink, setAddLink] = useState<string>('');
  const [addTitle, setAddTitle] = useState<string>('');
  const [addErr, setAddErr] = useState<string>('');

  // 定时停止 + 柔光星空护眼暗屏锁
  const [timerMin, setTimerMin] = useState<number>(15);
  const [remainSec, setRemainSec] = useState<number>(0);
  const [dimLock, setDimLock] = useState<boolean>(false);
  const [unlockProgress, setUnlockProgress] = useState<number>(0);

  // 离线兜底童谣 & 八音盒
  const [offlineOpen, setOfflineOpen] = useState<boolean>(false);
  const [offlineActiveId, setOfflineActiveId] = useState<string | null>(null);
  const [offlineLabel, setOfflineLabel] = useState<string>('');

  const songStopRef = useRef<(() => void) | null>(null);
  const speakTimersRef = useRef<number[]>([]);
  const speakGenRef = useRef<number>(0);
  const unlockRafRef = useRef<number | null>(null);
  const unlockStartRef = useRef<number>(0);

  const tracks = useMemo(() => {
    const base = source === 'bilibili' ? BILI_LULLABIES : YT_LULLABIES;
    const custom = customTracks.filter((c) => c.platform === source);
    return [...custom, ...base];
  }, [source, customTracks]);

  const activeTrack = useMemo(
    () => tracks.find((t) => t.id === activeId) || tracks[0],
    [tracks, activeId],
  );

  useEffect(() => {
    if (!tracks.some((t) => t.id === activeId) && tracks[0]) {
      setActiveId(tracks[0].id);
    }
  }, [tracks, activeId]);

  const stopOffline = useCallback(() => {
    speakGenRef.current += 1;
    speakTimersRef.current.forEach((id) => window.clearTimeout(id));
    speakTimersRef.current = [];
    if (songStopRef.current) {
      songStopRef.current();
      songStopRef.current = null;
    }
    stopAllSpeech();
    setOfflineActiveId(null);
    setOfflineLabel('');
  }, []);

  const stopEverything = useCallback(() => {
    stopOffline();
    setPlayerActive(false);
    setRemainSec(0);
  }, [stopOffline]);

  useEffect(() => {
    return () => {
      stopOffline();
      if (unlockRafRef.current !== null) window.cancelAnimationFrame(unlockRafRef.current);
    };
  }, [stopOffline]);

  const isPlayingAnything = playerActive || Boolean(offlineActiveId);

  // 定时停止倒计时
  useEffect(() => {
    if (!isPlayingAnything || remainSec <= 0) return;
    const id = window.setInterval(() => {
      setRemainSec((prev) => {
        if (prev <= 1) {
          stopEverything();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [isPlayingAnything, remainSec, stopEverything]);

  const armSleepTimer = useCallback(
    (mins: number) => {
      setRemainSec(mins > 0 ? mins * 60 : 0);
    },
    [],
  );

  const handleSwitchSource = (next: VideoPlatform) => {
    if (next === source) return;
    setSource(next);
    setPlayerActive(false);
    try {
      window.localStorage.setItem(SOURCE_KEY, next);
    } catch {
      // ignore
    }
  };

  const handleSelectTrack = (t: BabyLullabyTrack) => {
    stopOffline();
    setActiveId(t.id);
    setPlayerActive(true);
    armSleepTimer(timerMin);
  };

  const handleAddCustom = () => {
    const parsed = parseVideoInput(addLink);
    if (!parsed) {
      setAddErr('请粘贴有效的 B站（BV号/链接）或 YouTube 链接');
      return;
    }
    const cleanTitle =
      addTitle.trim() || (parsed.platform === 'bilibili' ? 'B站自选摇篮曲' : 'YouTube 自选摇篮曲');
    const item: BabyLullabyTrack = {
      id: `br-custom-${Date.now()}`,
      platform: parsed.platform,
      videoId: parsed.videoId,
      emoji: '🌙',
      title: cleanTitle,
      tag: '家长睡前收藏',
      duration: '自选高清',
      isCustom: true,
    };
    const next = [item, ...customTracks].slice(0, 20);
    setCustomTracks(next);
    try {
      window.localStorage.setItem(CUSTOM_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
    stopOffline();
    setSource(parsed.platform);
    setActiveId(item.id);
    setPlayerActive(true);
    armSleepTimer(timerMin);
    setAddLink('');
    setAddTitle('');
    setAddErr('');
    setShowAdd(false);
  };

  const handleDeleteCustom = (id: string) => {
    const next = customTracks.filter((c) => c.id !== id);
    setCustomTracks(next);
    try {
      window.localStorage.setItem(CUSTOM_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  /* 离线童谣 & 八音盒兜底 */
  const handlePlayRhyme = (r: BabyRhyme) => {
    if (offlineActiveId === r.id) {
      stopOffline();
      setRemainSec(0);
      return;
    }
    setPlayerActive(false);
    stopOffline();
    setOfflineActiveId(r.id);
    setOfflineLabel(`${r.emoji} ${r.title}`);
    armSleepTimer(timerMin);
    if (r.lang === 'zh') speakZh(r.speakText, 0.86);
    else speakSeq([{ text: r.speakText, rate: 0.84 }], 0.84);
  };

  const handlePlayAllRhymes = (langPick: 'zh' | 'en') => {
    const groupId = `all-${langPick}`;
    if (offlineActiveId === groupId) {
      stopOffline();
      setRemainSec(0);
      return;
    }
    setPlayerActive(false);
    stopOffline();
    const list = BABY_RHYMES.filter((r) => r.lang === langPick);
    if (!list.length) return;
    setOfflineActiveId(groupId);
    setOfflineLabel(langPick === 'zh' ? '🇨🇳 中文童谣连播' : '🇺🇸 英文童谣连播');
    armSleepTimer(timerMin);
    const myGen = speakGenRef.current;
    let idx = 0;
    const playNext = () => {
      if (myGen !== speakGenRef.current) return;
      const item = list[idx % list.length];
      setOfflineLabel(`${item.emoji} ${item.title}`);
      if (item.lang === 'zh') speakZh(item.speakText, 0.86);
      else speakSeq([{ text: item.speakText, rate: 0.84 }], 0.84);
      const waitMs = Math.max(8500, item.speakText.length * (item.lang === 'zh' ? 320 : 120));
      idx += 1;
      const t = window.setTimeout(playNext, waitMs);
      speakTimersRef.current.push(t);
    };
    playNext();
  };

  const handlePlayOfflineLullaby = (song: BabySong) => {
    const id = `lullaby-${song.id}`;
    if (offlineActiveId === id) {
      stopOffline();
      setRemainSec(0);
      return;
    }
    setPlayerActive(false);
    stopOffline();
    setOfflineActiveId(id);
    setOfflineLabel(`🎼 ${song.title}（离线八音盒）`);
    armSleepTimer(timerMin);
    songStopRef.current = startBabySong(
      { ...song, instrument: 'musicbox' },
      { loop: true, volume: 0.18 },
    );
  };

  /* 2 秒长按解锁柔光星空暗屏 */
  const beginUnlockHold = () => {
    unlockStartRef.current = performance.now();
    const tick = (now: number) => {
      const pct = Math.min(100, ((now - unlockStartRef.current) / 2000) * 100);
      setUnlockProgress(pct);
      if (pct >= 100) {
        setDimLock(false);
        setUnlockProgress(0);
        unlockRafRef.current = null;
        return;
      }
      unlockRafRef.current = window.requestAnimationFrame(tick);
    };
    unlockRafRef.current = window.requestAnimationFrame(tick);
  };

  const cancelUnlockHold = () => {
    if (unlockRafRef.current !== null) {
      window.cancelAnimationFrame(unlockRafRef.current);
      unlockRafRef.current = null;
    }
    setUnlockProgress(0);
  };

  const coverUrl = activeTrack ? getCoverUrl(activeTrack) : null;
  const nowPlayingText = playerActive && activeTrack
    ? `${activeTrack.emoji} ${activeTrack.title}`
    : offlineActiveId
      ? offlineLabel
      : '选一首高清摇篮曲或睡前故事开始播放';

  return (
    <div className="br-wrap">
      {/* 顶部控制卡：线路切换 + 睡眠定时 + 柔光暗屏锁 */}
      <div className="panel-card br-top-card">
        <div className="br-head-row">
          <div>
            <h3>🌙 哄睡摇篮曲 & 晚安故事馆</h3>
            <p>真实高清钢琴、八音盒、雨声白噪音与睡前故事 · 定时自动停、暗屏防误触</p>
          </div>
          <button
            type="button"
            className="btn primary sm br-dim-btn"
            onClick={() => setDimLock(true)}
          >
            ✨ 星空护眼锁
          </button>
        </div>

        <div className="bd-source-bar">
          <div className="bd-source-pills" role="group" aria-label="磨耳朵线路切换">
            <button
              type="button"
              className={`bd-src-btn${source === 'bilibili' ? ' on' : ''}`}
              onClick={() => handleSwitchSource('bilibili')}
            >
              🇨🇳 国内直连 · B站 ({BILI_LULLABIES.length})
            </button>
            <button
              type="button"
              className={`bd-src-btn${source === 'youtube' ? ' on' : ''}`}
              onClick={() => handleSwitchSource('youtube')}
            >
              🌍 YouTube 官方 ({YT_LULLABIES.length})
            </button>
          </div>
          <button
            type="button"
            className={`bd-add-toggle${showAdd ? ' on' : ''}`}
            onClick={() => {
              setShowAdd((v) => !v);
              setAddErr('');
            }}
          >
            {showAdd ? '收起 ▲' : '➕ 加晚安曲'}
          </button>
        </div>

        {showAdd && (
          <div className="bd-add-box">
            <div className="bd-add-row">
              <input
                type="text"
                className="bd-add-input"
                placeholder="粘贴 B站链接 / BV号 或 YouTube 摇篮曲链接"
                value={addLink}
                onChange={(e) => {
                  setAddLink(e.target.value);
                  setAddErr('');
                }}
              />
              <input
                type="text"
                className="bd-add-input sm"
                placeholder="名称（如：小兔子晚安故事）"
                value={addTitle}
                onChange={(e) => setAddTitle(e.target.value)}
              />
              <button type="button" className="btn primary" onClick={handleAddCustom}>
                加入电台
              </button>
            </div>
            {addErr && <div className="bd-add-err">{addErr}</div>}
          </div>
        )}

        <div className="br-timer-bar">
          <div className="br-timer-chips">
            <span className="bb-sec-label">⏱️ 定时停：</span>
            {[5, 10, 15, 30, 0].map((m) => (
              <button
                key={m}
                type="button"
                className={`hz-chip${timerMin === m ? ' on' : ''}`}
                onClick={() => {
                  setTimerMin(m);
                  if (isPlayingAnything) armSleepTimer(m);
                }}
              >
                {m === 0 ? '不定时' : `${m}分钟`}
              </button>
            ))}
          </div>
          {isPlayingAnything && (
            <div className="br-now-pill">
              <span className="bb-pulse-dot" />
              {remainSec > 0 ? <span>{formatMMSS(remainSec)} 后停</span> : <span>播放中</span>}
              <button type="button" className="br-stop-mini" onClick={stopEverything}>
                ⏹️ 停止
              </button>
            </div>
          )}
        </div>
      </div>

      {/* 高清音画播放器（柔和夜色边框） */}
      {activeTrack && (
        <div className="br-player-card">
          <div className="bd-video-box br-video-box">
            {playerActive ? (
              <iframe
                key={`${activeTrack.platform}-${activeTrack.videoId}`}
                className="bd-iframe"
                src={getEmbedUrl(activeTrack)}
                title={activeTrack.title}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen"
                allowFullScreen
                referrerPolicy={
                  activeTrack.platform === 'youtube' ? 'strict-origin-when-cross-origin' : 'no-referrer'
                }
              />
            ) : (
              <button
                type="button"
                className="bd-cover-btn"
                onClick={() => handleSelectTrack(activeTrack)}
                aria-label={`播放 ${activeTrack.title}`}
              >
                {coverUrl ? (
                  <img
                    className="bd-cover-img"
                    src={coverUrl}
                    alt={activeTrack.title}
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div className="bd-cover-fallback br-fallback">{activeTrack.emoji}</div>
                )}
                <div className="bd-cover-mask br-cover-mask">
                  <span className="bd-play-circle br-play-circle">▶</span>
                  <span className="bd-cover-title">
                    {activeTrack.emoji} {activeTrack.title}
                  </span>
                  <span className="bd-cover-sub">
                    点一下温柔起播 · 可开启「星空护眼锁」放枕边安心听
                  </span>
                </div>
              </button>
            )}
          </div>
          <div className="bd-now-bar br-now-bar">
            <div className="bd-now-info">
              <b>
                {activeTrack.emoji} {activeTrack.title}
              </b>
              <span>
                {activeTrack.tag} · {activeTrack.duration}
              </span>
            </div>
            <div className="bd-now-btns">
              {playerActive && (
                <button
                  type="button"
                  className="bd-nav-btn"
                  onClick={() => setDimLock(true)}
                >
                  🌙 熄屏纯听
                </button>
              )}
              <a
                className="bd-ext-link"
                href={getWatchUrl(activeTrack)}
                target="_blank"
                rel="noopener noreferrer"
              >
                原站 ↗
              </a>
            </div>
          </div>
        </div>
      )}

      {/* 高清哄睡歌单卡片墙 */}
      <div className="bd-songs-card br-songs-card">
        <div className="bd-songs-head">
          🌙 精选晚安歌单（{source === 'bilibili' ? 'B站国内直连 · 无弹幕' : 'YouTube 官方高清'}）
        </div>
        <div className="bd-vgrid">
          {tracks.map((t) => {
            const isOn = activeTrack?.id === t.id;
            const thumb = getCoverUrl(t);
            return (
              <div key={t.id} className={`bd-vcard br-vcard${isOn ? ' on' : ''}`}>
                <button
                  type="button"
                  className="bd-vcard-btn"
                  onClick={() => handleSelectTrack(t)}
                >
                  <div className="bd-vthumb">
                    {thumb ? (
                      <img src={thumb} alt={t.title} loading="lazy" referrerPolicy="no-referrer" />
                    ) : (
                      <span className="bd-vthumb-emo">{t.emoji}</span>
                    )}
                    <span className="bd-vdur">{t.duration}</span>
                    {isOn && <span className="bd-vplaying">{playerActive ? '🌙 播放中' : '已选中'}</span>}
                  </div>
                  <div className="bd-vmeta">
                    <b>
                      {t.emoji} {t.title}
                    </b>
                    <small>{t.tag}</small>
                  </div>
                </button>
                {t.isCustom && (
                  <button
                    type="button"
                    className="bd-vdel"
                    aria-label="删除收藏"
                    onClick={() => handleDeleteCustom(t.id)}
                  >
                    ✕
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* 折叠式：离线童谣 & 八音盒兜底 */}
      <div className="panel-card br-offline-card">
        <button
          type="button"
          className="br-offline-toggle"
          aria-expanded={offlineOpen}
          onClick={() => setOfflineOpen((v) => !v)}
        >
          <span>📻 离线童谣朗读 & 手机本地八音盒（无网也能播）</span>
          <span>{offlineOpen ? '收起 ▲' : '展开 ▼'}</span>
        </button>

        {offlineOpen && (
          <div className="br-offline-body">
            <div className="bb-radio-sec">
              <div className="bb-radio-sec-head">
                <b>🇨🇳 中文宝宝童谣 & 手指谣</b>
                <button
                  type="button"
                  className={`bb-mini-play${offlineActiveId === 'all-zh' ? ' on' : ''}`}
                  onClick={() => handlePlayAllRhymes('zh')}
                >
                  {offlineActiveId === 'all-zh' ? '⏹️ 停止连播' : '▶️ 全部连播'}
                </button>
              </div>
              <div className="bb-rhyme-grid">
                {BABY_RHYMES.filter((r) => r.lang === 'zh').map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    className={`bb-rhyme-card${offlineActiveId === r.id ? ' on' : ''}`}
                    onClick={() => handlePlayRhyme(r)}
                  >
                    <div className="bb-rhyme-top">
                      <span>
                        {r.emoji} <strong>{r.title}</strong>
                      </span>
                      <span className="bb-rhyme-play">{offlineActiveId === r.id ? '⏹️' : '🔊'}</span>
                    </div>
                    <div className="bb-rhyme-sub">{r.subtitle}</div>
                    <div className="bb-rhyme-lines">{r.lines.join(' ')}</div>
                  </button>
                ))}
              </div>
            </div>

            <div className="bb-radio-sec">
              <div className="bb-radio-sec-head">
                <b>🇺🇸 英文磨耳朵经典童谣</b>
                <button
                  type="button"
                  className={`bb-mini-play${offlineActiveId === 'all-en' ? ' on' : ''}`}
                  onClick={() => handlePlayAllRhymes('en')}
                >
                  {offlineActiveId === 'all-en' ? '⏹️ 停止连播' : '▶️ 全部连播'}
                </button>
              </div>
              <div className="bb-rhyme-grid">
                {BABY_RHYMES.filter((r) => r.lang === 'en').map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    className={`bb-rhyme-card en${offlineActiveId === r.id ? ' on' : ''}`}
                    onClick={() => handlePlayRhyme(r)}
                  >
                    <div className="bb-rhyme-top">
                      <span>
                        {r.emoji} <strong>{r.title}</strong>
                      </span>
                      <span className="bb-rhyme-play">{offlineActiveId === r.id ? '⏹️' : '🔊'}</span>
                    </div>
                    <div className="bb-rhyme-sub">{r.subtitle}</div>
                    <div className="bb-rhyme-lines">{r.lines[0]}</div>
                  </button>
                ))}
              </div>
            </div>

            <div className="bb-radio-sec">
              <div className="bb-radio-sec-head">
                <b>🎼 离线水晶八音盒（柔和循环）</b>
              </div>
              <div className="bb-songs-list">
                {BABY_SONGS.map((song) => {
                  const isOn = offlineActiveId === `lullaby-${song.id}`;
                  return (
                    <button
                      key={song.id}
                      type="button"
                      className={`bb-song-btn${isOn ? ' playing' : ''}`}
                      onClick={() => handlePlayOfflineLullaby(song)}
                    >
                      <span>{isOn ? '⏹️' : song.emoji}</span>
                      <span>{isOn ? `正在循环：${song.title}` : `${song.title}（八音盒）`}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ✨ 柔光星空护眼暗屏防误触锁 */}
      {dimLock && (
        <div className="bb-dim-overlay" role="dialog" aria-label="星空护眼暗屏锁">
          <div className="bb-dim-stars" aria-hidden="true">
            <span>✦</span>
            <span>✧</span>
            <span>★</span>
            <span>✦</span>
            <span>✧</span>
          </div>
          <div className="bb-dim-moon">🌙</div>
          <div className="bb-dim-title">星空护眼纯听模式</div>
          <div className="bb-dim-now">{nowPlayingText}</div>
          {remainSec > 0 && (
            <div className="bb-dim-cd">⏱️ {formatMMSS(remainSec)} 后自动停止</div>
          )}
          <button
            type="button"
            className="bb-dim-unlock"
            onPointerDown={beginUnlockHold}
            onPointerUp={cancelUnlockHold}
            onPointerLeave={cancelUnlockHold}
            onPointerCancel={cancelUnlockHold}
          >
            <span className="bb-dim-fill" style={{ width: `${unlockProgress}%` }} />
            <span className="bb-dim-unlock-txt">🔓 长按 2 秒解锁亮屏</span>
          </button>
        </div>
      )}
    </div>
  );
}
