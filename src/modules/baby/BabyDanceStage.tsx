import { useEffect, useMemo, useRef, useState } from 'react';
import { confetti } from '../../core/sfx';
import { parseVideoInput, type VideoPlatform } from '../shimajiro/shimajiroData';

export interface BabyDanceVideo {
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

interface FloatingFx {
  id: number;
  x: number;
  y: number;
  emoji: string;
}

const SOURCE_KEY = 'hi-baby-dance-source-v1';
const CUSTOM_KEY = 'hi-baby-dance-custom-v1';

/** 🇨🇳 国内直连 · B站高清真唱儿歌（全部经 B站公开元数据核验，无弹幕） */
const BILI_DANCE_SONGS: BabyDanceVideo[] = [
  {
    id: 'bd-bili-shark',
    platform: 'bilibili',
    videoId: 'BV1W5411H7Ra',
    cid: 268855604,
    coverUrl: 'https://i0.hdslb.com/bfs/archive/e418fc8e8c389c99452055e5c4ebe708555597b4.jpg',
    emoji: '🦈',
    title: 'Baby Shark 鲨鱼宝宝原版舞',
    tag: '英文神曲 · 67万播放',
    duration: '2:17',
  },
  {
    id: 'bd-bili-happy',
    platform: 'bilibili',
    videoId: 'BV1RG4y1v7Ce',
    cid: 795429398,
    coverUrl: 'https://i1.hdslb.com/bfs/archive/b2e83771d320ecfb9900339ef25fa21b2c269dfb.jpg',
    emoji: '👏',
    title: '幸福拍手歌（宝宝巴士）',
    tag: '中文拍手舞',
    duration: '1:29',
  },
  {
    id: 'bd-bili-tigers',
    platform: 'bilibili',
    videoId: 'BV1PJ41137HX',
    cid: 118208648,
    coverUrl: 'https://i1.hdslb.com/bfs/archive/f02c151722b4ea5c4cb68749af2499c43d67626d.jpg',
    emoji: '🐯',
    title: '两只老虎（宝宝巴士经典）',
    tag: '中文 · 132万播放',
    duration: '1:16',
  },
  {
    id: 'bd-bili-rabbit',
    platform: 'bilibili',
    videoId: 'BV1mw411X7yh',
    cid: 1241649494,
    coverUrl: 'https://i1.hdslb.com/bfs/archive/288c5ab32fcce94a48bd54599ce638878c70fe50.jpg',
    emoji: '🐰',
    title: '小兔子乖乖（宝宝巴士）',
    tag: '中文 · 23万播放',
    duration: '1:47',
  },
  {
    id: 'bd-bili-star',
    platform: 'bilibili',
    videoId: 'BV1aP411w7MA',
    cid: 879075827,
    coverUrl: 'https://i1.hdslb.com/bfs/archive/e1d903dbb434507a406143e042cb0a7b4a1de1f2.jpg',
    emoji: '⭐',
    title: '小星星（贝乐虎高清）',
    tag: '中文 · 88万播放',
    duration: '1:24',
  },
  {
    id: 'bd-bili-animaldance',
    platform: 'bilibili',
    videoId: 'BV1aN411a7QP',
    cid: 1210534116,
    coverUrl: 'https://i1.hdslb.com/bfs/archive/2533a67cfe69b666c7ccc17d2374dd75b7f30d16.jpg',
    emoji: '🐾',
    title: '亲子律动：动物模仿操',
    tag: '全身跟跳 · 48万播放',
    duration: '2:58',
  },
  {
    id: 'bd-bili-bath',
    platform: 'bilibili',
    videoId: 'BV1Qq4y1Y7Ea',
    cid: 560857827,
    coverUrl: 'https://i2.hdslb.com/bfs/archive/c074880013f274feff4a27701c001f8ab2f2b484.jpg',
    emoji: '🛁',
    title: '圈圈宝贝《洗澡歌》',
    tag: '欢乐洗澡舞 · 31万播放',
    duration: '3:36',
  },
  {
    id: 'bd-bili-shark-kid',
    platform: 'bilibili',
    videoId: 'BV1m1sEeHEPD',
    cid: 500001662992430,
    coverUrl: 'https://i2.hdslb.com/bfs/archive/19016da8dfaa5e924000e54bf8564b26011abc14.jpg',
    emoji: '💃',
    title: '鲨鱼宝宝简单律动舞蹈',
    tag: '真人带跳 · 25万播放',
    duration: '1:15',
  },
  {
    id: 'bd-bili-hello',
    platform: 'bilibili',
    videoId: 'BV1PKdFByE2P',
    cid: 38154076886,
    coverUrl: 'https://i2.hdslb.com/bfs/archive/02cf003b99dd77c5336ac2d2217f9ca4e640ae53.jpg',
    emoji: '👋',
    title: '英文启蒙：Hello Hello',
    tag: '英文打招呼 · 11万播放',
    duration: '1:12',
  },
  {
    id: 'bd-bili-happy3d',
    platform: 'bilibili',
    videoId: 'BV1ZY1gBzEKE',
    cid: 33567672279,
    coverUrl: 'https://i2.hdslb.com/bfs/archive/b66c2288c1bcd506001220bb85b3f058cfe43f47.jpg',
    emoji: '✨',
    title: '宝宝巴士 3D：幸福拍手歌',
    tag: '3D 动画版',
    duration: '1:41',
  },
];

/** 🌍 YouTube 官方高清唱跳儿歌（Pinkfong / Super Simple Songs / ChuChu TV / 巧虎官方） */
const YT_DANCE_SONGS: BabyDanceVideo[] = [
  {
    id: 'bd-yt-shark',
    platform: 'youtube',
    videoId: 'XqZsoesa55w',
    emoji: '🦈',
    title: 'Baby Shark Dance（官方原版）',
    tag: 'Pinkfong · 全球神曲',
    duration: '2:16',
  },
  {
    id: 'bd-yt-bus',
    platform: 'youtube',
    videoId: '9UasekNr8KI',
    emoji: '🚌',
    title: 'The Wheels On The Bus',
    tag: 'Super Simple Songs',
    duration: '2:28',
  },
  {
    id: 'bd-yt-happy',
    platform: 'youtube',
    videoId: 'i14agob4uYU',
    emoji: '👏',
    title: "If You're Happy And You Know It",
    tag: 'Super Simple Songs',
    duration: '拍手串烧',
  },
  {
    id: 'bd-yt-head',
    platform: 'youtube',
    videoId: 'h4eueDYPTIg',
    emoji: '🤸',
    title: 'Head, Shoulders, Knees & Toes',
    tag: 'ChuChu TV 运动舞',
    duration: '2:05',
  },
  {
    id: 'bd-yt-bath',
    platform: 'youtube',
    videoId: 'HVYXHMY7wvo',
    emoji: '🛁',
    title: 'The Bath Song 洗澡歌',
    tag: 'Super Simple Songs',
    duration: '2:25',
  },
  {
    id: 'bd-yt-finger',
    platform: 'youtube',
    videoId: '0pAZq7VHA2I',
    emoji: '👆',
    title: 'One Little Finger 小手指歌',
    tag: 'Super Simple Songs',
    duration: '手指律动',
  },
  {
    id: 'bd-yt-twinkle',
    platform: 'youtube',
    videoId: 'yCjJyiqpAuU',
    emoji: '⭐',
    title: 'Twinkle Twinkle Little Star',
    tag: 'Super Simple Songs',
    duration: '2:34',
  },
  {
    id: 'bd-yt-hello',
    platform: 'youtube',
    videoId: 'tVlcKp3bWH8',
    emoji: '👋',
    title: 'Hello! 打招呼律动歌',
    tag: 'Super Simple Songs',
    duration: '1:18',
  },
  {
    id: 'bd-yt-rain',
    platform: 'youtube',
    videoId: 'Zu6o23Pu0Do',
    emoji: '☔',
    title: 'Rain, Rain, Go Away',
    tag: 'ChuChu TV',
    duration: '2:18',
  },
  {
    id: 'bd-yt-shimajiro',
    platform: 'youtube',
    videoId: 'uOv96co4wJg',
    emoji: '🐯',
    title: '巧虎宝宝拟声词启蒙儿歌',
    tag: 'Benesse 日语官方',
    duration: '5:00',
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

function loadCustomSongs(): BabyDanceVideo[] {
  try {
    const raw = window.localStorage.getItem(CUSTOM_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr)) return [];
    return arr.filter(
      (v): v is BabyDanceVideo =>
        Boolean(v) &&
        typeof v.id === 'string' &&
        typeof v.videoId === 'string' &&
        (v.platform === 'bilibili' || v.platform === 'youtube'),
    );
  } catch {
    return [];
  }
}

function getDanceEmbedUrl(v: BabyDanceVideo): string {
  if (v.platform === 'bilibili') {
    const cidPart = v.cid ? `&cid=${v.cid}` : '';
    return `https://player.bilibili.com/player.html?bvid=${v.videoId}${cidPart}&page=1&danmaku=0&high_quality=1&autoplay=1`;
  }
  return `https://www.youtube.com/embed/${v.videoId}?rel=0&playsinline=1&autoplay=1`;
}

function getDanceCover(v: BabyDanceVideo): string | null {
  if (v.coverUrl) return v.coverUrl;
  if (v.platform === 'youtube') {
    return `https://i.ytimg.com/vi/${v.videoId}/hqdefault.jpg`;
  }
  return null;
}

function getDanceWatchUrl(v: BabyDanceVideo): string {
  return v.platform === 'bilibili'
    ? `https://www.bilibili.com/video/${v.videoId}`
    : `https://www.youtube.com/watch?v=${v.videoId}`;
}

export function BabyDanceStage() {
  const [source, setSource] = useState<VideoPlatform>(() => loadSavedSource());
  const [customSongs, setCustomSongs] = useState<BabyDanceVideo[]>(() => loadCustomSongs());
  const [activeId, setActiveId] = useState<string>('');
  const [playerActive, setPlayerActive] = useState<boolean>(false);
  const [showAdd, setShowAdd] = useState<boolean>(false);
  const [addLink, setAddLink] = useState<string>('');
  const [addTitle, setAddTitle] = useState<string>('');
  const [addErr, setAddErr] = useState<string>('');
  const [fxList, setFxList] = useState<FloatingFx[]>([]);
  const fxUidRef = useRef<number>(1);

  const songs = useMemo(() => {
    const base = source === 'bilibili' ? BILI_DANCE_SONGS : YT_DANCE_SONGS;
    const custom = customSongs.filter((c) => c.platform === source);
    return [...custom, ...base];
  }, [source, customSongs]);

  const activeSong = useMemo(
    () => songs.find((s) => s.id === activeId) || songs[0],
    [songs, activeId],
  );

  useEffect(() => {
    if (!songs.some((s) => s.id === activeId) && songs[0]) {
      setActiveId(songs[0].id);
    }
  }, [songs, activeId]);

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

  const handleSelectSong = (song: BabyDanceVideo) => {
    setActiveId(song.id);
    setPlayerActive(true);
  };

  const handleStep = (delta: number) => {
    if (!songs.length || !activeSong) return;
    const curIdx = songs.findIndex((s) => s.id === activeSong.id);
    const nextIdx = (curIdx + delta + songs.length) % songs.length;
    setActiveId(songs[nextIdx].id);
    setPlayerActive(true);
  };

  const spawnFx = (emojis: string[]) => {
    const batch: FloatingFx[] = emojis.map((emoji, idx) => ({
      id: fxUidRef.current++,
      x: 15 + ((idx * 23 + Math.random() * 18) % 72),
      y: 25 + Math.random() * 35,
      emoji,
    }));
    setFxList((prev) => [...prev.slice(-12), ...batch]);
    window.setTimeout(() => {
      const ids = new Set(batch.map((b) => b.id));
      setFxList((prev) => prev.filter((item) => !ids.has(item.id)));
    }, 950);
  };

  const handleAddCustom = () => {
    const parsed = parseVideoInput(addLink);
    if (!parsed) {
      setAddErr('请粘贴有效的 B站（BV号/链接）或 YouTube 视频链接');
      return;
    }
    const cleanTitle = addTitle.trim() || (parsed.platform === 'bilibili' ? 'B站自选儿歌' : 'YouTube 自选儿歌');
    const item: BabyDanceVideo = {
      id: `bd-custom-${Date.now()}`,
      platform: parsed.platform,
      videoId: parsed.videoId,
      emoji: '⭐',
      title: cleanTitle,
      tag: '家长收藏歌单',
      duration: '自选高清',
      isCustom: true,
    };
    const next = [item, ...customSongs].slice(0, 30);
    setCustomSongs(next);
    try {
      window.localStorage.setItem(CUSTOM_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
    setSource(parsed.platform);
    setActiveId(item.id);
    setPlayerActive(true);
    setAddLink('');
    setAddTitle('');
    setAddErr('');
    setShowAdd(false);
  };

  const handleDeleteCustom = (id: string) => {
    const next = customSongs.filter((c) => c.id !== id);
    setCustomSongs(next);
    try {
      window.localStorage.setItem(CUSTOM_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const coverUrl = activeSong ? getDanceCover(activeSong) : null;

  return (
    <div className="bd-wrap">
      {/* 线路切换 + 添加自选儿歌 */}
      <div className="bd-source-bar">
        <div className="bd-source-pills" role="group" aria-label="唱跳儿歌线路切换">
          <button
            type="button"
            className={`bd-src-btn${source === 'bilibili' ? ' on' : ''}`}
            onClick={() => handleSwitchSource('bilibili')}
          >
            🇨🇳 国内直连 · B站 ({BILI_DANCE_SONGS.length})
          </button>
          <button
            type="button"
            className={`bd-src-btn${source === 'youtube' ? ' on' : ''}`}
            onClick={() => handleSwitchSource('youtube')}
          >
            🌍 YouTube 官方 ({YT_DANCE_SONGS.length})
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
          {showAdd ? '收起 ▲' : '➕ 加女儿爱听的歌'}
        </button>
      </div>

      {/* 自定义添加儿歌 */}
      {showAdd && (
        <div className="bd-add-box">
          <div className="bd-add-row">
            <input
              type="text"
              className="bd-add-input"
              placeholder="粘贴 B站链接 / BV号 或 YouTube 链接"
              value={addLink}
              onChange={(e) => {
                setAddLink(e.target.value);
                setAddErr('');
              }}
            />
            <input
              type="text"
              className="bd-add-input sm"
              placeholder="歌名（如：小猪佩奇跳泥坑）"
              value={addTitle}
              onChange={(e) => setAddTitle(e.target.value)}
            />
            <button type="button" className="btn primary" onClick={handleAddCustom}>
              加入舞会
            </button>
          </div>
          {addErr && <div className="bd-add-err">{addErr}</div>}
        </div>
      )}

      {/* 高清真人唱跳大屏播放器 + 互动飘特效层 */}
      {activeSong && (
        <div className="bd-player-card">
          <div className="bd-video-box">
            {playerActive ? (
              <iframe
                key={`${activeSong.platform}-${activeSong.videoId}`}
                className="bd-iframe"
                src={getDanceEmbedUrl(activeSong)}
                title={activeSong.title}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen"
                allowFullScreen
                referrerPolicy={
                  activeSong.platform === 'youtube' ? 'strict-origin-when-cross-origin' : 'no-referrer'
                }
              />
            ) : (
              <button
                type="button"
                className="bd-cover-btn"
                onClick={() => setPlayerActive(true)}
                aria-label={`播放 ${activeSong.title}`}
              >
                {coverUrl ? (
                  <img
                    className="bd-cover-img"
                    src={coverUrl}
                    alt={activeSong.title}
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div className="bd-cover-fallback">{activeSong.emoji}</div>
                )}
                <div className="bd-cover-mask">
                  <span className="bd-play-circle">▶</span>
                  <span className="bd-cover-title">
                    {activeSong.emoji} {activeSong.title}
                  </span>
                  <span className="bd-cover-sub">
                    点一下放高清真唱儿歌 · 跟着一起跳舞吧！
                  </span>
                </div>
              </button>
            )}

            {fxList.map((fx) => (
              <span
                key={fx.id}
                className="bd-burst"
                style={{ left: `${fx.x}%`, top: `${fx.y}%` }}
                aria-hidden="true"
              >
                {fx.emoji}
              </span>
            ))}
          </div>

          <div className="bd-now-bar">
            <div className="bd-now-info">
              <b>
                {activeSong.emoji} {activeSong.title}
              </b>
              <span>
                {activeSong.tag} · {activeSong.duration}
              </span>
            </div>
            <div className="bd-now-btns">
              <button type="button" className="bd-nav-btn" onClick={() => handleStep(-1)}>
                ⏮ 上一首
              </button>
              <button type="button" className="bd-nav-btn primary" onClick={() => handleStep(1)}>
                下一首 ⏭
              </button>
              <a
                className="bd-ext-link"
                href={getDanceWatchUrl(activeSong)}
                target="_blank"
                rel="noopener noreferrer"
              >
                原站 ↗
              </a>
            </div>
          </div>
        </div>
      )}

      {/* 妹妹边跳边拍的 3 个氛围特效大按钮（不影响视频原声！） */}
      <div className="bd-fx-toys" role="group" aria-label="跳舞互动特效">
        <button
          type="button"
          className="bd-toy party"
          onClick={() => {
            confetti(42);
            spawnFx(['🎉', '✨', '🌸', '🎊']);
          }}
        >
          <span className="bd-toy-ico">🎉</span>
          <span className="bd-toy-lbl">放烟花</span>
        </button>
        <button
          type="button"
          className="bd-toy drum"
          onClick={() => spawnFx(['💖', '💕', '🥰', '💗'])}
        >
          <span className="bd-toy-ico">💖</span>
          <span className="bd-toy-lbl">冒爱心</span>
        </button>
        <button
          type="button"
          className="bd-toy clap"
          onClick={() => spawnFx(['⭐', '🌟', '🎵', '🎶'])}
        >
          <span className="bd-toy-ico">🌟</span>
          <span className="bd-toy-lbl">撒星星</span>
        </button>
      </div>

      {/* 高清唱跳儿歌选曲卡片墙 */}
      <div className="bd-songs-card">
        <div className="bd-songs-head">
          🎤 高清真人唱跳歌单（{source === 'bilibili' ? 'B站国内直连 · 无弹幕' : 'YouTube 官方高清'}）
        </div>
        <div className="bd-vgrid">
          {songs.map((s) => {
            const isOn = activeSong?.id === s.id;
            const thumb = getDanceCover(s);
            return (
              <div key={s.id} className={`bd-vcard${isOn ? ' on' : ''}`}>
                <button
                  type="button"
                  className="bd-vcard-btn"
                  onClick={() => handleSelectSong(s)}
                >
                  <div className="bd-vthumb">
                    {thumb ? (
                      <img src={thumb} alt={s.title} loading="lazy" referrerPolicy="no-referrer" />
                    ) : (
                      <span className="bd-vthumb-emo">{s.emoji}</span>
                    )}
                    <span className="bd-vdur">{s.duration}</span>
                    {isOn && <span className="bd-vplaying">{playerActive ? '▶ 播放中' : '当前选中'}</span>}
                  </div>
                  <div className="bd-vmeta">
                    <b>
                      {s.emoji} {s.title}
                    </b>
                    <small>{s.tag}</small>
                  </div>
                </button>
                {s.isCustom && (
                  <button
                    type="button"
                    className="bd-vdel"
                    aria-label="删除自选儿歌"
                    onClick={() => handleDeleteCustom(s.id)}
                  >
                    ✕
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
